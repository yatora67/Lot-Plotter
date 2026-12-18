import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { 
  Users, 
  Layers, 
  Search, 
  ExternalLink, 
  RefreshCw, 
  Loader2, 
  CheckCircle2, 
  UserPlus, 
  Edit3, 
  Shield, 
  Trash2, 
  ArrowLeft, 
  Check, 
  X, 
  Clock, 
  AlertTriangle,
  Activity,
  Filter,
  Radio,
  Download,
  Upload,
  MapPin,
  ToggleLeft,
  ToggleRight,
  Send,
  Database,
  Award,
  Plus,
  Brain,
  PauseCircle,
  PlayCircle
} from 'lucide-react';
import { db, cleanForFirestore } from '../firebase';
import { 
  collection, 
  getDocs, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  collectionGroup,
  addDoc,
  onSnapshot
} from 'firebase/firestore';
import { 
  SavedPlot, 
  AdminUserRecord, 
  AdminPlotRecord, 
  UserRole, 
  UserStatus,
  AuditLogEntry,
  SystemBroadcast,
  TiePointRecord,
  GlobalLearningRule,
  LearningRuleCandidate,
  AdaptiveLearningPolicy,
  LearningCategory
} from '../types';
import { computeLotStatistics } from '../utils/surveyMath';
import {
  subscribeAllGlobalRulesAdmin,
  subscribeLearningCandidatesAdmin,
  subscribeAdaptivePolicy,
  approveCandidateToGlobal,
  rejectCandidateGroup,
  createOrUpdateGlobalRuleAdmin,
  deleteGlobalRuleAdmin,
  updateAdaptivePolicyAdmin
} from '../utils/adaptiveLearningFirestore';

const SUPER_ADMIN_EMAIL = 'juanmiguel.cesson@gmail.com';

interface AdminPortalProps {
  currentUserEmail?: string | null;
  currentUserUid?: string | null;
  onExit: () => void;
  onLoadPlotToWorkspace: (plot: SavedPlot) => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  currentUserEmail,
  currentUserUid,
  onExit,
  onLoadPlotToWorkspace
}) => {
  // Navigation
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'cadastral_qc' | 'tie_points' | 'adaptive_rules' | 'backup'>('overview');
  const [loading, setLoading] = useState<boolean>(true);
  const [plotsLoading, setPlotsLoading] = useState<boolean>(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  
  // Platform Data
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [allPlots, setAllPlots] = useState<AdminPlotRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [tiePoints, setTiePoints] = useState<TiePointRecord[]>([]);
  const [tiePointsEnabled, setTiePointsEnabled] = useState<boolean>(false);
  const [activeBroadcast, setActiveBroadcast] = useState<SystemBroadcast | null>(null);
  const [learningCandidates, setLearningCandidates] = useState<LearningRuleCandidate[]>([]);
  const [globalRules, setGlobalRules] = useState<GlobalLearningRule[]>([]);
  const [adaptivePolicy, setAdaptivePolicy] = useState<AdaptiveLearningPolicy>({
    consensusAutoPromoteEnabled: false,
    consensusThreshold: 3
  });
  const [isAddGlobalRuleOpen, setIsAddGlobalRuleOpen] = useState(false);
  const [newRuleCategory, setNewRuleCategory] = useState<LearningCategory>('ocr_text');
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleIncorrect, setNewRuleIncorrect] = useState('');
  const [newRuleCorrected, setNewRuleCorrected] = useState('');
  const [newRuleDescription, setNewRuleDescription] = useState('');
  const [newRuleVariantId, setNewRuleVariantId] = useState('');
  const [newRuleWeight, setNewRuleWeight] = useState(7);
  const [isSavingGlobalRule, setIsSavingGlobalRule] = useState(false);
  const autoPromotingKeysRef = useRef<Set<string>>(new Set());

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [qcStatusFilter, setQcStatusFilter] = useState<'all' | 'pass' | 'warning' | 'error'>('all');
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals & Action States
  // 1. Add User
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserAdminAlias, setNewUserAdminAlias] = useState('');
  const [newUserRole, setNewUserRole] = useState<'user' | 'elder'>('user');
  const [newUserNotes, setNewUserNotes] = useState('');
  const [isSubmittingNewUser, setIsSubmittingNewUser] = useState(false);

  // 2. Edit User Details (including Admin Alias)
  const [editingUser, setEditingUser] = useState<AdminUserRecord | null>(null);
  const [editAdminAlias, setEditAdminAlias] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState<UserStatus>('active');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // 3. Role Switcher
  const [roleModalUser, setRoleModalUser] = useState<AdminUserRecord | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState<'admin' | 'elder' | 'user'>('user');
  const [isSavingRole, setIsSavingRole] = useState(false);

  // 4. Delete User
  const [deletingUser, setDeletingUser] = useState<AdminUserRecord | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  // 5. Broadcast modal
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState<'info' | 'warning' | 'urgent'>('info');
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);

  // 6. Tie Point modal
  const [isAddTiePointOpen, setIsAddTiePointOpen] = useState(false);
  const [newTpName, setNewTpName] = useState('');
  const [newTpType, setNewTpType] = useState<'BLLM' | 'MBM' | 'PRS92' | 'PBM'>('BLLM');
  const [newTpLat, setNewTpLat] = useState('');
  const [newTpLng, setNewTpLng] = useState('');
  const [newTpMun, setNewTpMun] = useState('');
  const [newTpProv, setNewTpProv] = useState('');
  const [newTpNotes, setNewTpNotes] = useState('');
  const [isSavingTp, setIsSavingTp] = useState(false);

  // 7. Backup & Restore file input
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  // Authority detection (case-insensitive Super Admin check)
  const normalizedCurrentEmail = (currentUserEmail || '').trim().toLowerCase();
  const isSuperAdmin = normalizedCurrentEmail === SUPER_ADMIN_EMAIL;
  const currentAdminUser = users.find(
    u => u.uid === currentUserUid || (normalizedCurrentEmail && u.email.trim().toLowerCase() === normalizedCurrentEmail)
  );
  const isRegularAdmin = !isSuperAdmin && currentAdminUser?.role === 'admin';

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMessage({ type, text });
    setTimeout(() => {
      setFeedbackMessage(prev => prev?.text === text ? null : prev);
    }, 4000);
  };

  // Helper to append to Audit Log
  const logAdminAction = async (action: string, details: string, targetId?: string) => {
    try {
      const entry: Omit<AuditLogEntry, 'id'> = {
        timestamp: new Date().toISOString(),
        actorEmail: currentUserEmail || 'system@lotplotter.internal',
        actorRole: isSuperAdmin ? 'superadmin' : 'admin',
        action,
        details,
        targetId: targetId || ''
      };
      await addDoc(collection(db, 'audit_logs'), cleanForFirestore(entry));
    } catch (e) {
      console.warn("Failed to write audit log entry:", e);
    }
  };

  // Isolated plot fetch for Cadastral QC & Disaster Backup (never wipes or blocks users list)
  const usersRef = useRef<AdminUserRecord[]>([]);
  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  const fetchPlotsForQcAndBackup = useCallback(async (overrideUsers?: AdminUserRecord[]) => {
    setPlotsLoading(true);
    const currentUsersList = overrideUsers || usersRef.current;
    const emailByUid: Record<string, string> = {};
    currentUsersList.forEach(u => {
      emailByUid[u.uid] = u.email;
    });

    const plotsList: AdminPlotRecord[] = [];
    try {
      const plotsGroupSnap = await getDocs(collectionGroup(db, 'savedPlots'));
      plotsGroupSnap.forEach((docSnap) => {
        const plotData = docSnap.data() as SavedPlot;
        if (plotData.deletedAt) return;
        const parentPathParts = docSnap.ref.path.split('/');
        const ownerUid = parentPathParts.length >= 2 ? parentPathParts[1] : 'unknown';
        plotsList.push({
          ...plotData,
          ownerUid,
          ownerEmail: emailByUid[ownerUid] || ownerUid
        });
      });
    } catch (err) {
      console.warn("CollectionGroup fallback executing:", err);
      for (const u of currentUsersList) {
        try {
          const userPlotsSnap = await getDocs(collection(db, 'users', u.uid, 'savedPlots'));
          userPlotsSnap.forEach((docSnap) => {
            const plotData = docSnap.data() as SavedPlot;
            if (plotData.deletedAt) return;
            plotsList.push({
              ...plotData,
              ownerUid: u.uid,
              ownerEmail: u.email || u.uid
            });
          });
        } catch (e) {
          console.warn(`Error loading plots for user ${u.uid}:`, e);
        }
      }
    } finally {
      plotsList.sort((a, b) => new Date(b.dateSaved || 0).getTime() - new Date(a.dateSaved || 0).getTime());
      setAllPlots(plotsList);
      setPlotsLoading(false);
    }
  }, []);

  // Real-time independent Firestore listeners so new users & admin changes appear immediately
  useEffect(() => {
    setLoading(true);
    setUsersError(null);

    // 1. Real-time Users Directory Listener
    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (usersSnap) => {
        const fetchedUsers: AdminUserRecord[] = [];
        usersSnap.forEach((docSnap) => {
          const data = docSnap.data();
          const email = (data.email || '').trim().toLowerCase();

          let role: UserRole = 'user';
          if (email === SUPER_ADMIN_EMAIL) {
            role = 'superadmin';
          } else if (data.role === 'admin') {
            role = 'admin';
          } else if (data.role === 'elder') {
            role = 'elder';
          } else {
            role = 'user';
          }

          fetchedUsers.push({
            uid: docSnap.id,
            email: data.email || 'No email',
            displayName: data.displayName || (data.email ? data.email.split('@')[0] : 'User'),
            adminAlias: data.adminAlias || '',
            photoURL: data.photoURL || '',
            role,
            status: (data.status as UserStatus) || 'active',
            notes: data.notes || '',
            lastLoginAt: data.lastLoginAt ? new Date(data.lastLoginAt).toLocaleString() : 'N/A',
            createdAt: data.createdAt ? new Date(data.createdAt).toLocaleDateString() : 'N/A',
            plotCount: 0
          });
        });

        setUsers(fetchedUsers);
        setUsersError(null);
        setLoading(false);
        fetchPlotsForQcAndBackup(fetchedUsers);
      },
      (err) => {
        console.error("Real-time users listener error:", err);
        setUsersError(err?.message || "Unable to synchronize user directory. Check admin permissions.");
        setLoading(false);
      }
    );

    // 2. Real-time Audit Logs Listener (isolated)
    const unsubLogs = onSnapshot(
      collection(db, 'audit_logs'),
      (logsSnap) => {
        const fetchedLogs: AuditLogEntry[] = [];
        logsSnap.forEach((docSnap) => {
          const d = docSnap.data();
          fetchedLogs.push({
            id: docSnap.id,
            timestamp: d.timestamp || '',
            actorEmail: d.actorEmail || 'unknown',
            actorRole: d.actorRole || 'admin',
            action: d.action || 'ACTION',
            targetId: d.targetId || '',
            details: d.details || ''
          });
        });
        fetchedLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setAuditLogs(fetchedLogs);
      },
      (err) => {
        console.warn("Audit logs listener warning:", err);
      }
    );

    // 3. Real-time Tie Points Listener (isolated)
    const unsubTp = onSnapshot(
      collection(db, 'tie_points'),
      (tpSnap) => {
        const fetchedTp: TiePointRecord[] = [];
        tpSnap.forEach((docSnap) => {
          const d = docSnap.data();
          fetchedTp.push({
            id: docSnap.id,
            name: d.name || 'Unnamed Monument',
            type: d.type || 'BLLM',
            lat: Number(d.lat) || 0,
            lng: Number(d.lng) || 0,
            municipality: d.municipality || '',
            province: d.province || '',
            notes: d.notes || '',
            createdBy: d.createdBy || '',
            createdAt: d.createdAt || ''
          });
        });
        setTiePoints(fetchedTp);
      },
      (err) => {
        console.warn("Tie points listener warning:", err);
      }
    );

    // 4. Real-time System Settings Listeners
    const unsubConfig = onSnapshot(
      doc(db, 'system_settings', 'config'),
      (configDoc) => {
        if (configDoc.exists()) {
          setTiePointsEnabled(Boolean(configDoc.data().tiePointsFeatureEnabled));
        }
      },
      (err) => {
        console.warn("System config listener warning:", err);
      }
    );

    const unsubBroadcast = onSnapshot(
      doc(db, 'system_settings', 'broadcast'),
      (broadcastDoc) => {
        if (broadcastDoc.exists()) {
          const bData = broadcastDoc.data();
          if (bData.active) {
            setActiveBroadcast({
              id: broadcastDoc.id,
              message: bData.message || '',
              type: bData.type || 'info',
              active: true,
              createdAt: bData.createdAt || '',
              authorEmail: bData.authorEmail || ''
            });
          } else {
            setActiveBroadcast(null);
          }
        }
      },
      (err) => {
        console.warn("System broadcast listener warning:", err);
      }
    );

    const unsubCandidates = subscribeLearningCandidatesAdmin(setLearningCandidates);
    const unsubGlobalRules = subscribeAllGlobalRulesAdmin(setGlobalRules);
    const unsubPolicy = subscribeAdaptivePolicy(setAdaptivePolicy);

    return () => {
      unsubUsers();
      unsubLogs();
      unsubTp();
      unsubConfig();
      unsubBroadcast();
      unsubCandidates();
      unsubGlobalRules();
      unsubPolicy();
    };
  }, [currentUserEmail, fetchPlotsForQcAndBackup]);

  // Group pending candidates by patternKey to calculate unique surveyor support cleanly
  const pendingCandidateGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        patternKey: string;
        representative: LearningRuleCandidate;
        items: LearningRuleCandidate[];
        distinctUsers: number;
        totalConfirmations: number;
      }
    >();
    learningCandidates
      .filter((c) => c.status === 'pending')
      .forEach((c) => {
        const key = c.patternKey || c.id;
        const existing = groups.get(key);
        if (!existing) {
          groups.set(key, {
            patternKey: key,
            representative: c,
            items: [c],
            distinctUsers: 1,
            totalConfirmations: c.supportCount || 1
          });
        } else {
          existing.items.push(c);
          existing.distinctUsers = new Set(existing.items.map((i) => i.submittedByUid)).size;
          existing.totalConfirmations += c.supportCount || 1;
        }
      });
    return Array.from(groups.values()).sort(
      (a, b) => b.distinctUsers - a.distinctUsers || b.totalConfirmations - a.totalConfirmations
    );
  }, [learningCandidates]);

  // Automatic Consensus Auto-Promote reconciliation when enabled by Admin Policy
  useEffect(() => {
    if (!adaptivePolicy.consensusAutoPromoteEnabled) return;
    const threshold = Math.max(2, adaptivePolicy.consensusThreshold || 3);
    for (const grp of pendingCandidateGroups) {
      if (grp.distinctUsers >= threshold && !autoPromotingKeysRef.current.has(grp.patternKey)) {
        autoPromotingKeysRef.current.add(grp.patternKey);
        approveCandidateToGlobal(
          grp.representative,
          grp.items,
          currentUserEmail || 'consensus@lotplotter.internal',
          'consensus_auto',
          7
        )
          .then((ruleId) =>
            logAdminAction(
              'GLOBAL_RULE_AUTO_PROMOTED',
              `Consensus auto-promoted "${grp.representative.title}" (${grp.distinctUsers} surveyors >= threshold ${threshold})`,
              ruleId
            )
          )
          .catch((err) => console.warn('Consensus auto-promote skipped:', err));
      }
    }
  }, [adaptivePolicy, pendingCandidateGroups, currentUserEmail]);

  const handleToggleConsensusPolicy = async () => {
    const nextEnabled = !adaptivePolicy.consensusAutoPromoteEnabled;
    try {
      await updateAdaptivePolicyAdmin(
        {
          consensusAutoPromoteEnabled: nextEnabled,
          consensusThreshold: adaptivePolicy.consensusThreshold || 3
        },
        currentUserEmail || 'admin@lotplotter.internal'
      );
      await logAdminAction(
        'ADAPTIVE_POLICY_UPDATED',
        `Set Consensus Auto-Promote to ${nextEnabled ? 'ENABLED' : 'ADMIN REVIEW ONLY'} (threshold ${adaptivePolicy.consensusThreshold || 3})`
      );
      showToast(
        nextEnabled
          ? `Consensus Auto-Promote enabled (threshold: ${adaptivePolicy.consensusThreshold || 3} surveyors).`
          : 'Switched to Admin Review (Accept / Reject) for global rules.'
      );
    } catch (err) {
      console.error('Policy update error:', err);
      showToast('Failed to update Adaptive Learning policy.', 'error');
    }
  };

  const handleUpdateConsensusThreshold = async (threshold: number) => {
    try {
      await updateAdaptivePolicyAdmin(
        {
          consensusAutoPromoteEnabled: adaptivePolicy.consensusAutoPromoteEnabled,
          consensusThreshold: threshold
        },
        currentUserEmail || 'admin@lotplotter.internal'
      );
      showToast(`Consensus threshold updated to ${threshold} distinct surveyors.`);
    } catch {
      showToast('Failed to update consensus threshold.', 'error');
    }
  };

  const handleAcceptCandidateGroup = async (group: {
    patternKey: string;
    representative: LearningRuleCandidate;
    items: LearningRuleCandidate[];
  }) => {
    try {
      const ruleId = await approveCandidateToGlobal(
        group.representative,
        group.items,
        currentUserEmail || 'admin@lotplotter.internal',
        'admin_approved',
        7
      );
      await logAdminAction(
        'GLOBAL_RULE_APPROVED',
        `Approved "${group.representative.title}" into global adaptive rules`,
        ruleId
      );
      showToast(`Approved "${group.representative.title}" for all users.`);
    } catch (err) {
      console.error('Approve candidate failed:', err);
      showToast('Failed to approve global rule.', 'error');
    }
  };

  const handleRejectCandidateGroup = async (group: {
    representative: LearningRuleCandidate;
    items: LearningRuleCandidate[];
  }) => {
    try {
      await rejectCandidateGroup(group.items, currentUserEmail || 'admin@lotplotter.internal');
      await logAdminAction(
        'GLOBAL_RULE_REJECTED',
        `Rejected candidate "${group.representative.title}"`,
        group.representative.id
      );
      showToast(`Rejected "${group.representative.title}".`);
    } catch (err) {
      console.error('Reject candidate failed:', err);
      showToast('Failed to reject candidate.', 'error');
    }
  };

  const handleCreateGlobalRuleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleTitle.trim() || !newRuleIncorrect.trim() || !newRuleCorrected.trim()) {
      showToast('Please enter a rule title, observed mistake, and preferred correction.', 'error');
      return;
    }
    setIsSavingGlobalRule(true);
    try {
      const ruleId = await createOrUpdateGlobalRuleAdmin({
        category: newRuleCategory,
        title: newRuleTitle.trim(),
        description: newRuleDescription.trim() || `${newRuleIncorrect.trim()} → ${newRuleCorrected.trim()}`,
        incorrectPattern: newRuleIncorrect.trim(),
        correctedPattern: newRuleCorrected.trim(),
        preferredVariantId: newRuleVariantId,
        priorityWeight: newRuleWeight,
        active: true,
        adminEmail: currentUserEmail || 'admin@lotplotter.internal'
      });
      await logAdminAction('GLOBAL_RULE_CREATED', `Created global adaptive rule "${newRuleTitle.trim()}"`, ruleId);
      showToast(`Global rule "${newRuleTitle.trim()}" is now active across all TCT scans.`);
      setIsAddGlobalRuleOpen(false);
      setNewRuleTitle('');
      setNewRuleIncorrect('');
      setNewRuleCorrected('');
      setNewRuleDescription('');
      setNewRuleVariantId('');
      setNewRuleWeight(7);
    } catch (err) {
      console.error('Create global rule error:', err);
      showToast('Failed to save global adaptive rule.', 'error');
    } finally {
      setIsSavingGlobalRule(false);
    }
  };

  const handleToggleGlobalRuleActive = async (rule: GlobalLearningRule) => {
    try {
      await createOrUpdateGlobalRuleAdmin({
        id: rule.id,
        category: rule.category,
        title: rule.title,
        description: rule.description,
        incorrectPattern: rule.incorrectPattern,
        correctedPattern: rule.correctedPattern,
        preferredVariantId: rule.preferredVariantId,
        priorityWeight: rule.priorityWeight,
        active: !rule.active,
        adminEmail: currentUserEmail || 'admin@lotplotter.internal'
      });
      showToast(`${rule.title} is now ${!rule.active ? 'active' : 'paused'}.`);
    } catch {
      showToast('Failed to toggle global rule.', 'error');
    }
  };

  const handleDeleteGlobalRule = async (rule: GlobalLearningRule) => {
    try {
      await deleteGlobalRuleAdmin(rule.id);
      await logAdminAction('GLOBAL_RULE_DELETED', `Deleted global adaptive rule "${rule.title}"`, rule.id);
      showToast(`Removed global rule "${rule.title}".`);
    } catch {
      showToast('Failed to delete global rule.', 'error');
    }
  };

  // 1. Create User
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      showToast("Access Denied: Only Super Admin can register users.", "error");
      return;
    }
    const emailClean = newUserEmail.trim().toLowerCase();
    if (!emailClean || !emailClean.includes('@')) {
      showToast("Please provide a valid email address.", "error");
      return;
    }

    setIsSubmittingNewUser(true);
    try {
      const customUid = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newRecord = {
        uid: customUid,
        email: emailClean,
        displayName: newUserName.trim() || emailClean.split('@')[0],
        adminAlias: newUserAdminAlias.trim(),
        role: newUserRole,
        status: 'active',
        notes: newUserNotes.trim(),
        createdAt: new Date().toISOString(),
        lastLoginAt: 'Not logged in yet'
      };

      await setDoc(doc(db, 'users', customUid), cleanForFirestore(newRecord));
      await logAdminAction('USER_CREATED', `Created user ${emailClean} with alias "${newUserAdminAlias}" and initial role '${newUserRole}'`, customUid);
      
      showToast(`User account created for ${emailClean} (${newUserRole === 'elder' ? 'Elder Simplified Mode' : 'Standard User'}).`);
      setIsAddUserOpen(false);
      setNewUserEmail('');
      setNewUserName('');
      setNewUserAdminAlias('');
      setNewUserRole('user');
      setNewUserNotes('');
    } catch (err) {
      console.error("Error creating user:", err);
      showToast("Failed to create user account.", "error");
    } finally {
      setIsSubmittingNewUser(false);
    }
  };

  // 2. Edit User Details (Admin Alias only visible in portal, keeping user's Google name intact!)
  const handleSaveUserDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setIsSavingEdit(true);
    try {
      const targetRef = doc(db, 'users', editingUser.uid);
      await updateDoc(targetRef, {
        adminAlias: editAdminAlias.trim(),
        status: editStatus,
        notes: editNotes.trim()
      });

      await logAdminAction(
        'ADMIN_ALIAS_UPDATED', 
        `Updated internal admin alias to "${editAdminAlias.trim()}" and status to "${editStatus}" for ${editingUser.email}`, 
        editingUser.uid
      );

      showToast(`Updated administrative alias & details for ${editingUser.email}. User's Google profile name was preserved.`);
      setEditingUser(null);
    } catch (err) {
      console.error("Error updating user details:", err);
      showToast("Failed to update user details.", "error");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // 3. Assign / Update User Role (Super Admin: any role; Staff Admin: toggle elder <-> user on non-admin accounts)
  const handleUpdateUserRole = async () => {
    if (!isSuperAdmin && !isRegularAdmin) {
      showToast("Only Admins can change user roles.", "error");
      return;
    }
    if (!roleModalUser) return;
    if (roleModalUser.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL) {
      showToast("Cannot modify the Super Admin account role.", "error");
      return;
    }
    if (!isSuperAdmin && (roleModalUser.role === 'admin' || selectedNewRole === 'admin')) {
      showToast("Only Super Admin can assign or modify Administrator roles.", "error");
      return;
    }

    setIsSavingRole(true);
    try {
      const targetRef = doc(db, 'users', roleModalUser.uid);
      await updateDoc(targetRef, {
        role: selectedNewRole
      });

      await logAdminAction(
        'ROLE_CHANGED', 
        `Changed role of ${roleModalUser.email} from ${roleModalUser.role} to ${selectedNewRole}`, 
        roleModalUser.uid
      );

      const roleDisplayName =
        selectedNewRole === 'admin'
          ? 'an Administrator'
          : selectedNewRole === 'elder'
            ? 'an Elder (Simplified Mode) User'
            : 'a Standard User';
      showToast(`Role updated: ${roleModalUser.email} is now ${roleDisplayName}.`);
      setRoleModalUser(null);
    } catch (err) {
      console.error("Error updating role:", err);
      showToast("Failed to update user role.", "error");
    } finally {
      setIsSavingRole(false);
    }
  };

  // 4. Delete User (Super Admin ONLY)
  const handleDeleteUser = async () => {
    if (!isSuperAdmin) {
      showToast("Only Super Admin can delete user accounts.", "error");
      return;
    }
    if (!deletingUser) return;
    if (deletingUser.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL) {
      showToast("Cannot delete Super Admin account.", "error");
      return;
    }

    setIsDeletingUser(true);
    try {
      await deleteDoc(doc(db, 'users', deletingUser.uid));
      await logAdminAction('USER_DELETED', `Deleted user account ${deletingUser.email}`, deletingUser.uid);
      showToast(`User ${deletingUser.email} has been removed.`);
      setDeletingUser(null);
    } catch (err) {
      console.error("Error deleting user:", err);
      showToast("Failed to delete user account.", "error");
    } finally {
      setIsDeletingUser(false);
    }
  };

  // 6. Global Broadcast Pop Notification
  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      showToast("Only Super Admin can issue system broadcasts.", "error");
      return;
    }
    if (!broadcastMessage.trim()) return;

    setIsSendingBroadcast(true);
    try {
      const broadcastData: SystemBroadcast = {
        id: `bc_${Date.now()}`,
        message: broadcastMessage.trim(),
        type: broadcastType,
        active: true,
        createdAt: new Date().toISOString(),
        authorEmail: currentUserEmail || 'superadmin'
      };

      await setDoc(doc(db, 'system_settings', 'broadcast'), cleanForFirestore(broadcastData));
      await logAdminAction('BROADCAST_SENT', `Sent system pop announcement: "${broadcastMessage.trim()}"`);

      showToast("Broadcast alert triggered! Users will receive a 7-second pop-up toast notification.");
      setActiveBroadcast(broadcastData);
      setIsBroadcastModalOpen(false);
      setBroadcastMessage('');
    } catch (err) {
      console.error("Error broadcasting message:", err);
      showToast("Failed to trigger system broadcast.", "error");
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const handleDismissActiveBroadcast = async () => {
    if (!isSuperAdmin) return;
    try {
      await updateDoc(doc(db, 'system_settings', 'broadcast'), { active: false });
      await logAdminAction('BROADCAST_DISMISSED', 'Deactivated active system broadcast announcement');
      setActiveBroadcast(null);
      showToast("Broadcast dismissed from user screens.");
    } catch (err) {
      console.error("Error dismissing broadcast:", err);
    }
  };

  // 7. Geodetic Tie Points & Feature Kill-Switch
  const handleToggleTiePointsFeature = async () => {
    if (!isSuperAdmin) {
      showToast("Only Super Admin can toggle surveyor feature flags.", "error");
      return;
    }
    const nextVal = !tiePointsEnabled;
    try {
      await setDoc(doc(db, 'system_settings', 'config'), { tiePointsFeatureEnabled: nextVal }, { merge: true });
      setTiePointsEnabled(nextVal);
      await logAdminAction('TIE_POINTS_TOGGLED', `Set Geodetic Tie Points public visibility to: ${nextVal ? 'ENABLED' : 'HIDDEN'}`);
      showToast(`Geodetic Tie Point Selector is now ${nextVal ? 'VISIBLE' : 'HIDDEN'} for regular surveyors.`);
    } catch (err) {
      console.error("Error updating config:", err);
      showToast("Failed to update feature setting.", "error");
    }
  };

  const handleAddCustomTiePoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const latNum = parseFloat(newTpLat);
    const lngNum = parseFloat(newTpLng);
    if (isNaN(latNum) || isNaN(lngNum)) {
      showToast("Please provide valid numerical coordinates for Latitude & Longitude.", "error");
      return;
    }

    setIsSavingTp(true);
    try {
      const tpId = `tp_${Date.now()}`;
      const newTp: TiePointRecord = {
        id: tpId,
        name: newTpName.trim(),
        type: newTpType,
        lat: latNum,
        lng: lngNum,
        municipality: newTpMun.trim() || 'Cadastral Zone',
        province: newTpProv.trim() || 'Philippines',
        notes: newTpNotes.trim(),
        createdBy: currentUserEmail || '',
        createdAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'tie_points', tpId), cleanForFirestore(newTp));
      await logAdminAction('TIE_POINT_ADDED', `Created reference monument "${newTpName.trim()}" (${newTpType}) at ${latNum}, ${lngNum}`, tpId);
      
      showToast(`Monument ${newTpName.trim()} saved to central cadastral registry.`);
      setIsAddTiePointOpen(false);
      setNewTpName('');
      setNewTpLat('');
      setNewTpLng('');
      setNewTpMun('');
      setNewTpProv('');
      setNewTpNotes('');
    } catch (err) {
      console.error("Error adding tie point:", err);
      showToast("Failed to save monument record.", "error");
    } finally {
      setIsSavingTp(false);
    }
  };

  const handleDeleteTiePoint = async (tpId: string, tpName: string) => {
    if (!isSuperAdmin) return;
    try {
      await deleteDoc(doc(db, 'tie_points', tpId));
      await logAdminAction('TIE_POINT_DELETED', `Deleted reference monument "${tpName}"`, tpId);
      showToast(`Monument ${tpName} removed.`);
    } catch (err) {
      console.error("Error deleting tie point:", err);
      showToast("Failed to delete tie point.", "error");
    }
  };

  // 8. Bulk Database Disaster Recovery Backup & Restore
  const handleDownloadFullBackup = () => {
    try {
      const backupPayload = {
        exportDate: new Date().toISOString(),
        exportedBy: currentUserEmail,
        version: "2.0-cadastral",
        users: users,
        plots: allPlots,
        tiePoints: tiePoints,
        systemSettings: {
          tiePointsFeatureEnabled: tiePointsEnabled
        }
      };

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupPayload, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `terraplot_cloud_backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      logAdminAction('BACKUP_DOWNLOADED', `Exported full database backup (${users.length} users, ${allPlots.length} plots)`);
      showToast("Cloud snapshot exported successfully!");
    } catch (err) {
      console.error("Backup export error:", err);
      showToast("Failed to generate backup JSON.", "error");
    }
  };

  const handleUploadRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed.plots && !parsed.users) {
          throw new Error("Invalid format: Missing users or plots data");
        }

        setIsRestoring(true);
        setRestoreStatus("Validating snapshot integrity...");

        let restoredPlotsCount = 0;
        let restoredUsersCount = 0;

        // Restore Users
        if (Array.isArray(parsed.users)) {
          setRestoreStatus(`Restoring ${parsed.users.length} user accounts...`);
          for (const u of parsed.users) {
            if (u.uid) {
              const uDocRef = doc(db, 'users', u.uid);
              await setDoc(uDocRef, cleanForFirestore({
                uid: u.uid,
                email: u.email,
                displayName: u.displayName || '',
                adminAlias: u.adminAlias || '',
                role: u.role || 'user',
                status: u.status || 'active',
                notes: u.notes || '',
                createdAt: u.createdAt || new Date().toISOString()
              }), { merge: true });
              restoredUsersCount++;
            }
          }
        }

        // Restore Plots to their respective owners' subcollection
        if (Array.isArray(parsed.plots)) {
          setRestoreStatus(`Restoring ${parsed.plots.length} lot boundary records...`);
          for (const p of parsed.plots) {
            const targetOwnerUid = p.ownerUid || currentUserUid;
            if (targetOwnerUid && p.id) {
              const pRef = doc(db, 'users', targetOwnerUid, 'savedPlots', p.id);
              await setDoc(pRef, cleanForFirestore({
                id: p.id,
                name: p.name,
                dateSaved: p.dateSaved || new Date().toISOString(),
                segments: p.segments || [],
                statedArea: p.statedArea || null,
                startCoordinate: p.startCoordinate || null,
                exportTitle: p.exportTitle || '',
                exportLotNo: p.exportLotNo || '',
                exportOwner: p.exportOwner || '',
                exportArea: p.exportArea || '',
                exportFileName: p.exportFileName || '',
                lineColor: p.lineColor || '#5A5A40',
                textColor: p.textColor || '#2C2C24',
                pointColor: p.pointColor || '#5A5A40'
              }), { merge: true });
              restoredPlotsCount++;
            }
          }
        }

        await logAdminAction(
          'DATABASE_RESTORED', 
          `Restored snapshot: ${restoredUsersCount} user accounts and ${restoredPlotsCount} lot plots re-attributed to owners`
        );

        showToast(`Restore complete! ${restoredPlotsCount} plots restored to their respective owner accounts.`);
        setRestoreStatus(null);
        await fetchPlotsForQcAndBackup();
      } catch (err: any) {
        console.error("Restore error:", err);
        showToast(`Restore failed: ${err.message || 'Corrupt JSON'}`, "error");
        setRestoreStatus(null);
      } finally {
        setIsRestoring(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  // Cadastral Quality Control & Mathematical Closure calculations
  const analyzedPlots = useMemo(() => {
    return allPlots.map(plot => {
      let stats = null;
      let qcStatus: 'pass' | 'warning' | 'error' = 'pass';
      let statusLabel = 'High Precision (>1:5,000)';

      if (plot.segments && plot.segments.length >= 3) {
        stats = computeLotStatistics({
          id: plot.id,
          name: plot.name,
          color: '#5A5A40',
          startPoint: { x: 0, y: 0 },
          segments: plot.segments
        });
        const precisionRatio = stats.closurePrecisionRatio || 0;
        const misclosure = stats.closureDistance || 0;

        if (precisionRatio < 2500 || misclosure > 0.20) {
          qcStatus = 'error';
          statusLabel = 'Flawed Closure (<1:2,500)';
        } else if (precisionRatio < 5000 || misclosure > 0.10) {
          qcStatus = 'warning';
          statusLabel = 'Unadjusted Warning (1:2,500–1:5,000)';
        } else {
          qcStatus = 'pass';
          statusLabel = 'DENR Compliant (>1:5,000)';
        }
      } else {
        qcStatus = 'warning';
        statusLabel = 'Incomplete Boundary (<3 courses)';
      }

      return {
        ...plot,
        qcStats: stats,
        qcStatus,
        qcLabel: statusLabel
      };
    });
  }, [allPlots]);

  // Derive per-user plot counts reactively from allPlots
  const usersWithPlotCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allPlots.forEach(p => {
      if (p.ownerUid) {
        counts[p.ownerUid] = (counts[p.ownerUid] || 0) + 1;
      }
    });
    return users.map(u => ({
      ...u,
      plotCount: counts[u.uid] || 0
    }));
  }, [users, allPlots]);

  // Filtered lists
  const filteredUsers = useMemo(() => {
    return usersWithPlotCounts.filter(u => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        u.email.toLowerCase().includes(q) ||
        (u.displayName && u.displayName.toLowerCase().includes(q)) ||
        (u.adminAlias && u.adminAlias.toLowerCase().includes(q)) ||
        u.uid.toLowerCase().includes(q);

      const matchesRole = 
        roleFilter === 'all' ||
        (roleFilter === 'admin' && (u.role === 'admin' || u.role === 'superadmin')) ||
        (roleFilter === 'elder' && u.role === 'elder') ||
        (roleFilter === 'user' && u.role === 'user');

      return matchesSearch && matchesRole;
    });
  }, [usersWithPlotCounts, searchQuery, roleFilter]);

  const filteredQcPlots = useMemo(() => {
    return analyzedPlots.filter(p => {
      const matchesStatus = qcStatusFilter === 'all' || p.qcStatus === qcStatusFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        p.name.toLowerCase().includes(q) ||
        (p.ownerEmail && p.ownerEmail.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [analyzedPlots, qcStatusFilter, searchQuery]);

  const stats = useMemo(() => {
    const totalUsers = usersWithPlotCounts.length;
    const adminCount = usersWithPlotCounts.filter(u => u.role === 'admin' || u.role === 'superadmin').length;
    const elderCount = usersWithPlotCounts.filter(u => u.role === 'elder').length;
    const standardUserCount = usersWithPlotCounts.filter(u => u.role === 'user').length;
    const totalPlots = allPlots.length;
    const highPrecisionPlots = analyzedPlots.filter(p => p.qcStatus === 'pass').length;
    const closureErrors = analyzedPlots.filter(p => p.qcStatus === 'error').length;
    return { totalUsers, adminCount, elderCount, standardUserCount, totalPlots, highPrecisionPlots, closureErrors };
  }, [usersWithPlotCounts, allPlots, analyzedPlots]);

  return (
    <div className="flex h-screen w-full bg-[#FAF9F5] text-[#2C2C24] font-sans antialiased overflow-hidden">
      {/* Toast Feedback */}
      {feedbackMessage && (
        <div 
          className={`fixed top-5 right-6 z-50 px-4 py-2.5 rounded-xl border text-xs font-bold shadow-xl flex items-center gap-2 animate-fadeIn ${
            feedbackMessage.type === 'success' 
              ? 'bg-[#2C2C24] text-white border-[#5A5A40]' 
              : 'bg-rose-900 text-white border-rose-700'
          }`}
        >
          {feedbackMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
          )}
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* 260px Left Sidebar */}
      <aside className="w-64 bg-[#EBEBE3] border-r border-[#D6D6CF] flex flex-col justify-between shrink-0 select-none">
        <div>
          {/* Brand header */}
          <div className="p-5 border-b border-[#D6D6CF] bg-white/50">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#5A5A40] text-white flex items-center justify-center font-black">
                <Shield className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-[#2C2C24] block leading-tight">
                  TerraPlot Control
                </span>
                <span className="text-[10px] font-bold text-[#7A7A6F] tracking-wide uppercase">
                  Central Governance Suite
                </span>
              </div>
            </div>

            {/* Current user role card */}
            <div className="mt-3.5 p-2.5 bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <span className="text-[11px] font-black text-[#2C2C24] truncate block">
                  {currentUserEmail || 'Admin User'}
                </span>
                <span className="text-[9px] font-mono uppercase tracking-wider text-[#7A7A6F] block">
                  {isSuperAdmin ? 'Super Administrator' : isRegularAdmin ? 'Staff Administrator' : 'Surveyor'}
                </span>
              </div>
              <span className={`px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider rounded border ${
                isSuperAdmin 
                  ? 'bg-amber-100 text-amber-900 border-amber-300' 
                  : 'bg-emerald-100 text-emerald-900 border-emerald-300'
              }`}>
                {isSuperAdmin ? 'SUPER' : 'ADMIN'}
              </span>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="p-3 space-y-1">
            <button
              onClick={() => setActiveTab('overview')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#5A5A40] text-white shadow-xs'
                  : 'text-[#5A5A40] hover:bg-[#D6D6CF]/50'
              }`}
            >
              <Activity className="w-4 h-4 shrink-0" />
              <span>System & Audit Trail</span>
            </button>

            <button
              onClick={() => setActiveTab('users')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-[#5A5A40] text-white shadow-xs'
                  : 'text-[#5A5A40] hover:bg-[#D6D6CF]/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 shrink-0" />
                <span>User Accounts</span>
              </div>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                activeTab === 'users' ? 'bg-[#4E4E37] text-white' : 'bg-[#FAF9F5] text-[#7A7A6F]'
              }`}>
                {users.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('cadastral_qc')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'cadastral_qc'
                  ? 'bg-[#5A5A40] text-white shadow-xs'
                  : 'text-[#5A5A40] hover:bg-[#D6D6CF]/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Award className="w-4 h-4 shrink-0" />
                <span>Cadastral QC & Closure</span>
              </div>
              {stats.closureErrors > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-600 text-white font-bold">
                  {stats.closureErrors}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('tie_points')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'tie_points'
                  ? 'bg-[#5A5A40] text-white shadow-xs'
                  : 'text-[#5A5A40] hover:bg-[#D6D6CF]/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>Geodetic Tie Points</span>
              </div>
              <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-extrabold ${
                tiePointsEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-[#FAF9F5] text-[#7A7A6F]'
              }`}>
                {tiePointsEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('adaptive_rules')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'adaptive_rules'
                  ? 'bg-[#5A5A40] text-white shadow-xs'
                  : 'text-[#5A5A40] hover:bg-[#D6D6CF]/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Brain className="w-4 h-4 shrink-0" />
                <span>Adaptive Rules</span>
              </div>
              {pendingCandidateGroups.length > 0 ? (
                <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded bg-violet-600 text-white font-bold">
                  {pendingCandidateGroups.length}
                </span>
              ) : (
                <span className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded ${
                  activeTab === 'adaptive_rules' ? 'bg-[#4E4E37] text-white' : 'bg-[#FAF9F5] text-[#7A7A6F]'
                }`}>
                  {globalRules.filter(g => g.active).length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('backup')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'backup'
                  ? 'bg-[#5A5A40] text-white shadow-xs'
                  : 'text-[#5A5A40] hover:bg-[#D6D6CF]/50'
              }`}
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>Disaster Backup & Restore</span>
            </button>
          </nav>
        </div>

        {/* Sidebar Bottom: Return to Plotter */}
        <div className="p-4 border-t border-[#D6D6CF] bg-white/40 space-y-2">
          {/* Active Broadcast indicator */}
          {activeBroadcast && (
            <div className="p-2 bg-amber-50 border border-amber-300 rounded-xl text-[10px] text-amber-900 space-y-1">
              <div className="flex items-center justify-between font-black uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <Radio className="w-3 h-3 text-amber-600 animate-pulse" /> Live Pop Alert
                </span>
                {isSuperAdmin && (
                  <button onClick={handleDismissActiveBroadcast} className="text-amber-700 hover:text-amber-950 font-bold">
                    ✕ Clear
                  </button>
                )}
              </div>
              <p className="line-clamp-2 text-[10px] text-amber-800 italic">
                "{activeBroadcast.message}"
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onExit}
            className="w-full py-2.5 px-3 bg-[#FAF9F5] hover:bg-white text-[#2C2C24] border border-[#D6D6CF] rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs hover:border-[#5A5A40]"
            title="Return to interactive lot plotting workspace"
          >
            <ArrowLeft className="w-4 h-4 text-[#5A5A40]" />
            <span>Exit to Lot Plotter</span>
          </button>
        </div>
      </aside>

      {/* Main Viewport */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#FAF9F5]">
        {/* Top Navbar */}
        <header className="h-14 bg-white border-b border-[#D6D6CF] px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-black uppercase tracking-widest text-[#2C2C24]">
              {activeTab === 'overview' && 'System Overview & Immutable Audit Trail'}
              {activeTab === 'users' && 'User Accounts & Admin Monikers'}
              {activeTab === 'cadastral_qc' && 'Cadastral Quality Control & Mathematical Closure Scoring'}
              {activeTab === 'tie_points' && 'Custom Geodetic Tie Point Registry & Kill-Switch'}
              {activeTab === 'adaptive_rules' && 'Adaptive Learning Rules & Global Curation'}
              {activeTab === 'backup' && 'Disaster Recovery Bulk Backup & Historic Re-attribution'}
            </h1>
            {isSuperAdmin && (
              <span className="hidden sm:inline-block px-2 py-0.5 bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-black uppercase tracking-wider rounded">
                Super Admin
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Super Admin Pop Broadcast Trigger */}
            {isSuperAdmin && (
              <button
                onClick={() => setIsBroadcastModalOpen(true)}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                title="Send a 7-second pop-up alert to all active users"
              >
                <Radio className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send Pop Alert</span>
              </button>
            )}

            <button
              onClick={() => fetchPlotsForQcAndBackup()}
              disabled={loading || plotsLoading}
              className="p-2 bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              title="Refresh Plots & QC Data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || plotsLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync Data</span>
            </button>

            <button
              onClick={onExit}
              className="hidden md:flex px-3 py-1.5 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Canvas</span>
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 min-h-0">
          {usersError && (
            <div className="max-w-6xl mx-auto mb-4 p-4 bg-rose-50 border border-rose-300 rounded-2xl text-xs text-rose-900 flex items-center gap-3">
              <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
              <div>
                <span className="font-black uppercase tracking-wider block">Directory Sync Warning</span>
                <span>{usersError}</span>
              </div>
            </div>
          )}

          {loading ? (
            <div className="h-full flex flex-col items-center justify-center text-[#7A7A6F]">
              <Loader2 className="w-8 h-8 animate-spin text-[#5A5A40] mb-3" />
              <p className="text-xs font-bold uppercase tracking-wider">Synchronizing Admin Directory with Cloud Firestore...</p>
            </div>
          ) : (
            <>
              {/* TAB 1: SYSTEM OVERVIEW & AUDIT TRAIL */}
              {activeTab === 'overview' && (
                <div className="space-y-6 max-w-6xl mx-auto">
                  {/* KPI Stat Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#D6D6CF] p-4 rounded-2xl shadow-2xs">
                      <div className="flex items-center justify-between text-[#7A7A6F] mb-2">
                        <span className="text-[10px] font-black uppercase tracking-wider">Total Accounts</span>
                        <Users className="w-4 h-4 text-[#5A5A40]" />
                      </div>
                      <div className="text-2xl font-black text-[#2C2C24] font-mono tabular-nums">
                        {stats.totalUsers}
                      </div>
                      <span className="text-[10px] text-[#7A7A6F] block mt-1">
                        {stats.adminCount} administrators · {stats.totalUsers - stats.adminCount} surveyors
                      </span>
                    </div>

                    <div className="bg-white border border-[#D6D6CF] p-4 rounded-2xl shadow-2xs">
                      <div className="flex items-center justify-between text-[#7A7A6F] mb-2">
                        <span className="text-[10px] font-black uppercase tracking-wider">Saved Lot Plots</span>
                        <Layers className="w-4 h-4 text-[#5A5A40]" />
                      </div>
                      <div className="text-2xl font-black text-[#2C2C24] font-mono tabular-nums">
                        {stats.totalPlots}
                      </div>
                      <span className="text-[10px] text-[#7A7A6F] block mt-1">
                        Cloud boundary records stored
                      </span>
                    </div>

                    <div className="bg-white border border-[#D6D6CF] p-4 rounded-2xl shadow-2xs">
                      <div className="flex items-center justify-between text-[#7A7A6F] mb-2">
                        <span className="text-[10px] font-black uppercase tracking-wider">DENR Closed Plots</span>
                        <Award className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="text-2xl font-black text-emerald-700 font-mono tabular-nums">
                        {stats.highPrecisionPlots}
                      </div>
                      <span className="text-[10px] text-[#7A7A6F] block mt-1">
                        Closure precision &gt; 1:5,000
                      </span>
                    </div>

                    <div className="bg-white border border-[#D6D6CF] p-4 rounded-2xl shadow-2xs">
                      <div className="flex items-center justify-between text-[#7A7A6F] mb-2">
                        <span className="text-[10px] font-black uppercase tracking-wider">Closure Warnings</span>
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                      </div>
                      <div className="text-2xl font-black text-rose-700 font-mono tabular-nums">
                        {stats.closureErrors}
                      </div>
                      <span className="text-[10px] text-[#7A7A6F] block mt-1">
                        Flagged for surveyor review
                      </span>
                    </div>
                  </div>

                  {/* Audit Trail Log */}
                  <div className="bg-white border border-[#D6D6CF] rounded-2xl p-5 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-3">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#5A5A40]" />
                        <h2 className="text-xs font-black uppercase tracking-wider text-[#2C2C24]">
                          Immutable Administrative Audit Trail
                        </h2>
                      </div>
                      <span className="text-[10px] font-mono text-[#7A7A6F]">
                        {auditLogs.length} events logged
                      </span>
                    </div>

                    {auditLogs.length === 0 ? (
                      <div className="py-8 text-center text-[#7A7A6F] text-xs">
                        No administrative actions recorded yet. All sensitive operations will be logged here.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#EBEBE3] max-h-96 overflow-y-auto pr-1">
                        {auditLogs.map((log) => (
                          <div key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] font-black px-1.5 py-0.2 rounded bg-[#FAF9F5] border border-[#D6D6CF] text-[#5A5A40]">
                                  {log.action}
                                </span>
                                <span className="font-bold text-[#2C2C24]">
                                  {log.details}
                                </span>
                              </div>
                              <span className="text-[11px] text-[#7A7A6F] block">
                                Performed by: <strong className="text-[#5A5A40]">{log.actorEmail}</strong> ({log.actorRole})
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-[#7A7A6F] whitespace-nowrap">
                              {new Date(log.timestamp).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: USER ACCOUNTS (CRUD & ADMIN ALIAS) */}
              {activeTab === 'users' && (
                <div className="space-y-4 max-w-6xl mx-auto">
                  {/* Action & Filter Bar */}
                  <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#D6D6CF] shadow-2xs">
                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#ADADA6]" />
                        <input
                          type="text"
                          placeholder="Search email, name or alias..."
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#2C2C24] font-bold outline-none focus:border-[#5A5A40]"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl p-1 text-xs">
                        <Filter className="w-3 h-3 text-[#7A7A6F] ml-1.5" />
                        <button
                          onClick={() => setRoleFilter('all')}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all ${
                            roleFilter === 'all' ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:text-[#2C2C24]'
                          }`}
                        >
                          All ({users.length})
                        </button>
                        <button
                          onClick={() => setRoleFilter('admin')}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                            roleFilter === 'admin' ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:text-[#2C2C24]'
                          }`}
                        >
                          Admins ({stats.adminCount})
                        </button>
                        <button
                          onClick={() => setRoleFilter('elder')}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                            roleFilter === 'elder' ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:text-[#2C2C24]'
                          }`}
                        >
                          Elder ({stats.elderCount})
                        </button>
                        <button
                          onClick={() => setRoleFilter('user')}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                            roleFilter === 'user' ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:text-[#2C2C24]'
                          }`}
                        >
                          Standard ({stats.standardUserCount})
                        </button>
                      </div>
                    </div>

                    {isSuperAdmin && (
                      <button
                        onClick={() => setIsAddUserOpen(true)}
                        className="w-full md:w-auto px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Add New User</span>
                      </button>
                    )}
                  </div>

                  {/* Users Table */}
                  <div className="bg-white border border-[#D6D6CF] rounded-2xl shadow-2xs overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#D6D6CF] bg-[#FAF9F5] text-[10px] font-black uppercase tracking-wider text-[#7A7A6F]">
                            <th className="py-3 px-4">User Identity</th>
                            <th className="py-3 px-4">Admin Internal Alias</th>
                            <th className="py-3 px-4">Role</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Plots</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBEBE3] text-xs">
                          {filteredUsers.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-[#7A7A6F]">
                                <Users className="w-8 h-8 text-[#ADADA6] mx-auto mb-2" />
                                <span className="font-bold">No user accounts found matching current query.</span>
                              </td>
                            </tr>
                          ) : (
                            filteredUsers.map((user) => {
                              const isRowSuperAdmin = user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;

                              return (
                                <tr key={user.uid} className="hover:bg-[#FAF9F5]/70 transition-colors">
                                  {/* User Details */}
                                  <td className="py-3 px-4">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-lg bg-[#5A5A40] text-white font-black text-xs flex items-center justify-center shrink-0">
                                        {user.displayName?.[0] || user.email[0].toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="font-black text-[#2C2C24] truncate">
                                          {user.displayName}
                                        </div>
                                        <span className="text-[11px] font-mono text-[#5A5A40] block truncate">
                                          {user.email}
                                        </span>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Admin Internal Alias */}
                                  <td className="py-3 px-4">
                                    {user.adminAlias ? (
                                      <span className="font-bold text-[#5A5A40] bg-[#FAF9F5] border border-[#D6D6CF] px-2 py-0.5 rounded text-[11px]">
                                        {user.adminAlias}
                                      </span>
                                    ) : (
                                      <span className="text-[#ADADA6] italic text-[11px]">None set</span>
                                    )}
                                  </td>

                                  {/* Role */}
                                  <td className="py-3 px-4">
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded border ${
                                      user.role === 'superadmin' 
                                        ? 'bg-amber-100 text-amber-900 border-amber-300' 
                                        : user.role === 'admin' 
                                          ? 'bg-sky-100 text-sky-900 border-sky-300' 
                                          : user.role === 'elder'
                                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                            : 'bg-stone-100 text-stone-800 border-stone-200'
                                    }`}>
                                      {user.role === 'superadmin' && <Shield className="w-2.5 h-2.5 text-amber-600" />}
                                      {user.role === 'elder' ? 'elder (simple)' : user.role}
                                    </span>
                                  </td>

                                  {/* Status */}
                                  <td className="py-3 px-4">
                                    <span className={`inline-block px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded ${
                                      user.status === 'active' 
                                        ? 'bg-emerald-100 text-emerald-800' 
                                        : user.status === 'suspended'
                                          ? 'bg-rose-100 text-rose-800'
                                          : 'bg-amber-100 text-amber-800'
                                    }`}>
                                      {user.status}
                                    </span>
                                  </td>

                                  {/* Plots */}
                                  <td className="py-3 px-4 font-mono font-bold text-[#2C2C24] tabular-nums">
                                    {user.plotCount || 0}
                                  </td>

                                  {/* Actions */}
                                  <td className="py-3 px-4 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                      {/* Edit Details & Admin Alias */}
                                      <button
                                        onClick={() => {
                                          setEditingUser(user);
                                          setEditAdminAlias(user.adminAlias || '');
                                          setEditNotes(user.notes || '');
                                          setEditStatus(user.status || 'active');
                                        }}
                                        className="p-1.5 bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] rounded-lg transition-all cursor-pointer"
                                        title="Set Admin Internal Alias & Details"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>

                                      {/* Change Role: Super Admin can assign any role; Regular Admin can assign Elder/Standard on non-admin users */}
                                      {!isRowSuperAdmin && (isSuperAdmin || (isRegularAdmin && user.role !== 'admin')) && (
                                        <button
                                          onClick={() => {
                                            setRoleModalUser(user);
                                            setSelectedNewRole(
                                              user.role === 'admin'
                                                ? 'admin'
                                                : user.role === 'elder'
                                                  ? 'elder'
                                                  : 'user'
                                            );
                                          }}
                                          className="px-2 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-black rounded-lg transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap"
                                          title="Assign Role (Standard / Elder / Admin)"
                                        >
                                          <Shield className="w-3 h-3 text-amber-700" />
                                          <span>{user.role === 'elder' ? 'Role: Elder' : user.role === 'admin' ? 'Role: Admin' : 'Set Role'}</span>
                                        </button>
                                      )}

                                      {/* Delete User: SUPER ADMIN ONLY */}
                                      {isSuperAdmin && !isRowSuperAdmin && (
                                        <button
                                          onClick={() => setDeletingUser(user)}
                                          className="p-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-lg transition-all cursor-pointer"
                                          title="Delete User Account"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: CADASTRAL QC & MATHEMATICAL CLOSURE */}
              {activeTab === 'cadastral_qc' && (
                <div className="space-y-4 max-w-6xl mx-auto">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#D6D6CF] shadow-2xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-[#7A7A6F]">
                        Closure Filter:
                      </span>
                      <button
                        onClick={() => setQcStatusFilter('all')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          qcStatusFilter === 'all' ? 'bg-[#5A5A40] text-white' : 'bg-[#FAF9F5] text-[#7A7A6F]'
                        }`}
                      >
                        All Plots ({analyzedPlots.length})
                      </button>
                      <button
                        onClick={() => setQcStatusFilter('pass')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          qcStatusFilter === 'pass' ? 'bg-emerald-700 text-white' : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        Compliant &gt; 1:5,000 ({stats.highPrecisionPlots})
                      </button>
                      <button
                        onClick={() => setQcStatusFilter('error')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          qcStatusFilter === 'error' ? 'bg-rose-700 text-white' : 'bg-rose-50 text-rose-800'
                        }`}
                      >
                        Closure Flawed ({stats.closureErrors})
                      </button>
                    </div>

                    <div className="text-[11px] text-[#7A7A6F]">
                      DENR Standard: Primary precision ≥ 1:5,000
                    </div>
                  </div>

                  <div className="bg-white border border-[#D6D6CF] rounded-2xl shadow-2xs overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#D6D6CF] bg-[#FAF9F5] text-[10px] font-black uppercase tracking-wider text-[#7A7A6F]">
                            <th className="py-3 px-4">Plot & Surveyor</th>
                            <th className="py-3 px-4">Linear Precision</th>
                            <th className="py-3 px-4">Misclosure Gap</th>
                            <th className="py-3 px-4">Perimeter & Area</th>
                            <th className="py-3 px-4">DENR Rating</th>
                            <th className="py-3 px-4 text-right">Inspect</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBEBE3] text-xs">
                          {filteredQcPlots.map((plot) => (
                            <tr key={plot.id} className="hover:bg-[#FAF9F5]/70 transition-colors">
                              <td className="py-3 px-4">
                                <span className="font-black text-[#2C2C24] block">{plot.name}</span>
                                <span className="text-[10px] font-mono text-[#7A7A6F]">{plot.ownerEmail}</span>
                              </td>

                              <td className="py-3 px-4 font-mono font-bold">
                                {plot.qcStats?.closurePrecisionRatio 
                                  ? `1 : ${Math.round(plot.qcStats.closurePrecisionRatio).toLocaleString()}` 
                                  : 'N/A'}
                              </td>

                              <td className="py-3 px-4 font-mono text-[#5A5A40]">
                                {plot.qcStats?.closureDistance !== undefined
                                  ? `${plot.qcStats.closureDistance.toFixed(4)} m`
                                  : 'N/A'}
                              </td>

                              <td className="py-3 px-4 font-mono text-[11px]">
                                <div>Perim: {plot.qcStats?.perimeter?.toFixed(2) || '0'} m</div>
                                <div className="text-[#7A7A6F]">Area: {plot.qcStats?.areaSqMeters?.toFixed(2) || '0'} m²</div>
                              </td>

                              <td className="py-3 px-4">
                                <span className={`inline-block px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded border ${
                                  plot.qcStatus === 'pass'
                                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                    : plot.qcStatus === 'warning'
                                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                                      : 'bg-rose-100 text-rose-900 border-rose-300'
                                }`}>
                                  {plot.qcLabel}
                                </span>
                              </td>

                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onLoadPlotToWorkspace(plot);
                                    onExit();
                                  }}
                                  className="p-1.5 bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] rounded-lg transition-all cursor-pointer"
                                  title="Open in CAD Canvas"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: GEODETIC TIE POINTS & KILL-SWITCH */}
              {activeTab === 'tie_points' && (
                <div className="space-y-6 max-w-6xl mx-auto">
                  {/* Feature Kill Switch Card */}
                  <div className="bg-white border border-[#D6D6CF] p-5 rounded-2xl shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-amber-600" />
                        <h2 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">
                          Geodetic Tie Point Selector Visibility
                        </h2>
                      </div>
                      <p className="text-xs text-[#7A7A6F] max-w-xl">
                        Control whether regular surveyors see the BLLM/MBM reference monument selector in their map workspace. Keep it hidden until official reference data is verified.
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-black uppercase tracking-wider text-[#5A5A40]">
                        {tiePointsEnabled ? 'Publicly Visible' : 'Hidden from Users'}
                      </span>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={handleToggleTiePointsFeature}
                          className={`p-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
                            tiePointsEnabled 
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700' 
                              : 'bg-stone-300 text-stone-700 hover:bg-stone-400'
                          }`}
                        >
                          {tiePointsEnabled ? <ToggleRight className="w-6 h-6" /> : <ToggleLeft className="w-6 h-6" />}
                          <span className="text-xs font-black uppercase">{tiePointsEnabled ? 'ENABLED' : 'DISABLED'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Registered Custom Monuments */}
                  <div className="bg-white border border-[#D6D6CF] rounded-2xl p-5 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-3">
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2C24]">
                          Registered Geodetic Reference Monuments
                        </h3>
                        <span className="text-[10px] text-[#7A7A6F]">Official BLLM, MBM, and PRS92 Cadastral Anchors</span>
                      </div>

                      {isSuperAdmin && (
                        <button
                          onClick={() => setIsAddTiePointOpen(true)}
                          className="px-3 py-1.5 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Monument</span>
                        </button>
                      )}
                    </div>

                    {tiePoints.length === 0 ? (
                      <div className="py-8 text-center text-[#7A7A6F] text-xs">
                        No custom geodetic monuments added yet. Click "Add Monument" to register an official reference point.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {tiePoints.map((tp) => (
                          <div key={tp.id} className="p-3 bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-black text-xs text-[#2C2C24]">{tp.name}</span>
                                <span className="text-[9px] font-mono font-bold bg-[#EBEBE3] text-[#5A5A40] px-1.5 py-0.2 rounded">
                                  {tp.type}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#7A7A6F]">
                                Location: {tp.municipality}, {tp.province}
                              </div>
                              <div className="text-[10px] font-mono text-[#5A5A40]">
                                Lat: {tp.lat.toFixed(6)}, Lng: {tp.lng.toFixed(6)}
                              </div>
                            </div>

                            {isSuperAdmin && (
                              <button
                                onClick={() => handleDeleteTiePoint(tp.id, tp.name)}
                                className="text-rose-600 hover:text-rose-800 p-1"
                                title="Delete Monument"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 6: DISASTER RECOVERY BULK BACKUP & RESTORE */}
              {activeTab === 'backup' && (
                <div className="space-y-6 max-w-4xl mx-auto">
                  <div className="bg-white border border-[#D6D6CF] rounded-2xl p-6 shadow-2xs space-y-4">
                    <div className="flex items-center gap-3 border-b border-[#D6D6CF] pb-4">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                        <Database className="w-5 h-5 text-amber-700" />
                      </div>
                      <div>
                        <h2 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">
                          Bulk Database Disaster Recovery & Historic Re-attribution
                        </h2>
                        <span className="text-xs text-[#7A7A6F]">
                          Export or restore the complete platform database snapshot (all accounts, plots, and settings).
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                      {/* Export Snapshot */}
                      <div className="p-4 bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <span className="text-xs font-black uppercase tracking-wider text-[#2C2C24] block">
                            1. Download Full Cloud Snapshot
                          </span>
                          <p className="text-[11px] text-[#7A7A6F] leading-relaxed">
                            Generates a standardized JSON archive containing all {users.length} registered user profiles, {allPlots.length} saved lot plots (including all metes & bounds coordinates), and cadastral settings.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleDownloadFullBackup}
                          className="w-full py-2.5 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
                        >
                          <Download className="w-4 h-4" />
                          <span>Export Database JSON</span>
                        </button>
                      </div>

                      {/* Restore Snapshot */}
                      <div className="p-4 bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <span className="text-xs font-black uppercase tracking-wider text-[#2C2C24] block">
                            2. Restore Database Snapshot
                          </span>
                          <p className="text-[11px] text-[#7A7A6F] leading-relaxed">
                            Upload a previously exported backup JSON file. The system will restore all lot plots directly under each surveyor's respective account, allowing users to instantly regain their entire plotting history!
                          </p>
                        </div>

                        <div>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".json"
                            onChange={handleUploadRestoreFile}
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={isRestoring || !isSuperAdmin}
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full py-2.5 bg-white border border-[#5A5A40] text-[#5A5A40] hover:bg-[#FAF9F5] rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                          >
                            {isRestoring ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                            <span>{isRestoring ? 'Restoring Snapshot...' : 'Upload & Restore JSON'}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {restoreStatus && (
                      <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs font-bold text-amber-900 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-amber-700" />
                        <span>{restoreStatus}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 6: ADAPTIVE LEARNING RULES & GLOBAL CURATION */}
              {activeTab === 'adaptive_rules' && (
                <div className="space-y-5">
                  {/* Global Promotion Mode Policy Bar */}
                  <div className="bg-white border border-[#D6D6CF] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Brain className="w-4 h-4 text-violet-700" />
                        <h2 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">
                          Global Rule Promotion Policy
                        </h2>
                      </div>
                      <p className="text-xs text-[#7A7A6F] max-w-2xl">
                        Individual users learn automatically on their own account right away. This setting controls how anonymized TCT patterns become <strong>Global Rules</strong> shared across every user.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => { void handleToggleConsensusPolicy(); }}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                          adaptivePolicy.consensusAutoPromoteEnabled
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-[#FAF9F5] border-[#D6D6CF] text-[#2C2C24]'
                        }`}
                      >
                        {adaptivePolicy.consensusAutoPromoteEnabled ? (
                          <ToggleRight className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : (
                          <ToggleLeft className="w-4 h-4 text-[#7A7A6F] shrink-0" />
                        )}
                        <span>
                          {adaptivePolicy.consensusAutoPromoteEnabled
                            ? 'Auto-Promote Consensus: ON'
                            : 'Mode: Admin Accept / Reject'}
                        </span>
                      </button>

                      {adaptivePolicy.consensusAutoPromoteEnabled && (
                        <label className="flex items-center gap-2 text-xs font-bold text-[#5A5A40] bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-3 py-1.5">
                          <span>Threshold:</span>
                          <select
                            value={adaptivePolicy.consensusThreshold || 3}
                            onChange={(e) => { void handleUpdateConsensusThreshold(Number(e.target.value)); }}
                            className="bg-white border border-[#D6D6CF] rounded-lg px-2 py-0.5 font-mono text-xs font-bold text-[#2C2C24]"
                          >
                            {[2, 3, 4, 5, 8, 10].map((n) => (
                              <option key={n} value={n}>
                                {n} users
                              </option>
                            ))}
                          </select>
                        </label>
                      )}

                      <button
                        type="button"
                        onClick={() => setIsAddGlobalRuleOpen((prev) => !prev)}
                        className="px-3.5 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Global Rule</span>
                      </button>
                    </div>
                  </div>

                  {/* Inline Create Global Rule Panel */}
                  {isAddGlobalRuleOpen && (
                    <form
                      onSubmit={handleCreateGlobalRuleSubmit}
                      className="bg-white border border-[#5A5A40] rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-[#EBEBE3] pb-2">
                        <span className="text-xs font-black uppercase tracking-wider text-[#2C2C24]">
                          Create Global TCT / Plotting Rule
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsAddGlobalRuleOpen(false)}
                          className="text-[#7A7A6F] hover:text-[#2C2C24]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                            Category
                          </label>
                          <select
                            value={newRuleCategory}
                            onChange={(e) => setNewRuleCategory(e.target.value as LearningCategory)}
                            className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24]"
                          >
                            <option value="ocr_text">OCR &amp; Text Parsing</option>
                            <option value="bearing_quadrant">Bearing / Quadrant Flip</option>
                            <option value="tie_line">Tie-Line Detection</option>
                            <option value="unit_scale">Unit / Scale</option>
                            <option value="variant_preference">Variant Ranking</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                            Rule Title *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Mark BLLM 1 Connecting Line Hidden"
                            value={newRuleTitle}
                            onChange={(e) => setNewRuleTitle(e.target.value)}
                            className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                            Priority Weight (1–10)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={newRuleWeight}
                            onChange={(e) => setNewRuleWeight(Number(e.target.value) || 5)}
                            className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#2C2C24]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                            Common AI Mistake / Ambiguity *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Course from BLLM No. 1 to Corner 1 marked active boundary"
                            value={newRuleIncorrect}
                            onChange={(e) => setNewRuleIncorrect(e.target.value)}
                            className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-mono text-[#2C2C24]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                            Preferred AI Correction *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Set isHidden: true on BLLM monument tie-line"
                            value={newRuleCorrected}
                            onChange={(e) => setNewRuleCorrected(e.target.value)}
                            className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-mono text-[#2C2C24]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                            Boost Plot Correction Variant (Optional)
                          </label>
                          <select
                            value={newRuleVariantId}
                            onChange={(e) => setNewRuleVariantId(e.target.value)}
                            className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24]"
                          >
                            <option value="">None (AI Prompt Guidance Only)</option>
                            <option value="var-tie">Exclude Course #1 (Filter Tie-line)</option>
                            <option value="var-tie2">Exclude Courses #1 &amp; #2 (Two Tie-lines)</option>
                            <option value="var-flip">Direction Flipper (Quadrant Typos)</option>
                            <option value="var-compass">Bowditch Compass Rule Adjustment</option>
                            <option value="var-scale-area">Strict Match to TCT Stated Area</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                            Notes / Context
                          </label>
                          <input
                            type="text"
                            placeholder="Optional rationale shown in Admin table"
                            value={newRuleDescription}
                            onChange={(e) => setNewRuleDescription(e.target.value)}
                            className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs text-[#2C2C24]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EBEBE3]">
                        <button
                          type="button"
                          onClick={() => setIsAddGlobalRuleOpen(false)}
                          className="px-3.5 py-2 bg-[#EBEBE3] text-[#2C2C24] rounded-xl text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingGlobalRule}
                          className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                        >
                          {isSavingGlobalRule ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          <span>Publish Global Rule</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Pending Submissions / Consensus Queue */}
                  <div className="bg-white border border-[#D6D6CF] rounded-2xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-[#D6D6CF] bg-[#FAF9F5] flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2C24]">
                          Pending Global Candidates ({pendingCandidateGroups.length})
                        </h3>
                        <p className="text-[11px] text-[#7A7A6F]">
                          Anonymized patterns surfaced from surveyors&apos; post-scan corrections. Review to Accept globally or Reject.
                        </p>
                      </div>
                    </div>

                    {pendingCandidateGroups.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#7A7A6F]">
                        No pending global candidates right now. Repeated corrections across user sessions will appear here automatically.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#D6D6CF] bg-[#FAF9F5] text-[10px] font-black uppercase tracking-wider text-[#7A7A6F]">
                              <th className="py-2.5 px-4">Category</th>
                              <th className="py-2.5 px-4">Observed Mistake → Learned Correction</th>
                              <th className="py-2.5 px-4 text-right">Support</th>
                              <th className="py-2.5 px-4 text-right">Decision</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EBEBE3] text-xs">
                            {pendingCandidateGroups.map((grp) => (
                              <tr key={grp.patternKey} className="hover:bg-[#FAF9F5]">
                                <td className="py-3 px-4 align-top whitespace-nowrap">
                                  <span className="text-[10px] font-black uppercase tracking-wider text-violet-800">
                                    {grp.representative.category}
                                  </span>
                                </td>
                                <td className="py-3 px-4 align-top">
                                  <div className="font-bold text-[#2C2C24]">
                                    {grp.representative.title}
                                  </div>
                                  <div className="mt-1 font-mono text-[11px] space-y-0.5">
                                    <div className="text-rose-800/80">{grp.representative.incorrectPattern}</div>
                                    <div className="text-emerald-900 font-semibold">
                                      → {grp.representative.correctedPattern}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 align-top text-right font-mono tabular-nums whitespace-nowrap">
                                  <div className="font-bold text-[#2C2C24]">{grp.distinctUsers} user(s)</div>
                                  <div className="text-[10px] text-[#7A7A6F]">{grp.totalConfirmations} fixes</div>
                                </td>
                                <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => { void handleAcceptCandidateGroup(grp); }}
                                      className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>Accept</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => { void handleRejectCandidateGroup(grp); }}
                                      className="px-2.5 py-1 bg-[#FAF9F5] hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                      <span>Reject</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Active Global Rules Table */}
                  <div className="bg-white border border-[#D6D6CF] rounded-2xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-[#D6D6CF] bg-[#FAF9F5] flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2C24]">
                          Published Global Rules ({globalRules.length})
                        </h3>
                        <p className="text-[11px] text-[#7A7A6F]">
                          Injected as few-shot correction context and Doctor ranking weights across all accounts.
                        </p>
                      </div>
                    </div>

                    {globalRules.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#7A7A6F]">
                        No global rules published yet. Accept a pending candidate above or click &quot;Add Global Rule&quot;.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#D6D6CF] bg-[#FAF9F5] text-[10px] font-black uppercase tracking-wider text-[#7A7A6F]">
                              <th className="py-2.5 px-4">Status / Source</th>
                              <th className="py-2.5 px-4">Rule Definition</th>
                              <th className="py-2.5 px-4 text-right">Weight</th>
                              <th className="py-2.5 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EBEBE3] text-xs">
                            {globalRules.map((rule) => (
                              <tr key={rule.id} className={!rule.active ? 'opacity-55 bg-[#FAF9F5]/60' : 'hover:bg-[#FAF9F5]'}>
                                <td className="py-3 px-4 align-top whitespace-nowrap">
                                  <div className="font-bold text-[#2C2C24]">
                                    {rule.active ? 'Active' : 'Paused'}
                                  </div>
                                  <div className="text-[10px] text-[#7A7A6F] uppercase tracking-wide">
                                    {rule.source.replace('_', ' ')}
                                  </div>
                                </td>
                                <td className="py-3 px-4 align-top">
                                  <div className="font-bold text-[#2C2C24]">{rule.title}</div>
                                  <div className="mt-1 font-mono text-[11px] space-y-0.5">
                                    <div className="text-[#7A7A6F]">{rule.incorrectPattern}</div>
                                    <div className="text-emerald-900 font-semibold">→ {rule.correctedPattern}</div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-bold text-[#5A5A40] whitespace-nowrap">
                                  W{rule.priorityWeight}
                                </td>
                                <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => { void handleToggleGlobalRuleActive(rule); }}
                                      className="p-1.5 text-[#5A5A40] hover:bg-[#EBEBE3] rounded-lg cursor-pointer"
                                      title={rule.active ? 'Pause global rule' : 'Enable global rule'}
                                    >
                                      {rule.active ? (
                                        <PauseCircle className="w-4 h-4" />
                                      ) : (
                                        <PlayCircle className="w-4 h-4 text-emerald-700" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => { void handleDeleteGlobalRule(rule); }}
                                      className="p-1.5 text-[#7A7A6F] hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                      title="Delete global rule"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* MODAL 1: ADD USER (SUPER ADMIN ONLY) */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/50 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#5A5A40] text-white flex items-center justify-center font-bold">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">Add User Account</h3>
                  <span className="text-[10px] text-[#7A7A6F]">Default initial role: 'user'</span>
                </div>
              </div>
              <button onClick={() => setIsAddUserOpen(false)} className="text-[#7A7A6F] hover:text-[#2C2C24]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  User Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. surveyor@firm.com"
                  value={newUserEmail}
                  onChange={e => setNewUserEmail(e.target.value)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Full Name / Surveyor Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Engr. Mark Santos"
                  value={newUserName}
                  onChange={e => setNewUserName(e.target.value)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Admin Internal Moniker / Alias (Seen only by Admin)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lead Cadastral Surveyor - Region 4A"
                  value={newUserAdminAlias}
                  onChange={e => setNewUserAdminAlias(e.target.value)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Account Interface Role
                </label>
                <select
                  value={newUserRole}
                  onChange={e => setNewUserRole(e.target.value as 'user' | 'elder')}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                >
                  <option value="user">Standard User (Full Workspace & Maps)</option>
                  <option value="elder">Elder User (Simplified 3-Step Canvas Only)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Administrative Notes
                </label>
                <textarea
                  placeholder="Project license reference or survey division"
                  value={newUserNotes}
                  onChange={e => setNewUserNotes(e.target.value)}
                  rows={2}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-medium text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setIsAddUserOpen(false)}
                  className="px-4 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingNewUser}
                  className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {isSubmittingNewUser ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Create Account</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT USER ALIAS & STATUS */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/50 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-3">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">Edit Admin Moniker</h3>
                <span className="text-[11px] font-mono text-[#5A5A40]">{editingUser.email}</span>
              </div>
              <button onClick={() => setEditingUser(null)} className="text-[#7A7A6F] hover:text-[#2C2C24]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserDetails} className="space-y-3">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  User's Real Google Name (Read-Only)
                </label>
                <input
                  type="text"
                  disabled
                  value={editingUser.displayName || editingUser.email}
                  className="w-full bg-[#EBEBE3] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#7A7A6F] cursor-not-allowed"
                />
                <span className="text-[9px] text-[#7A7A6F] block mt-0.5">
                  Personal Google account names cannot be modified without user consent.
                </span>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Admin Internal Moniker / Firm Alias *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Senior Surveyor (Cebu South Division)"
                  value={editAdminAlias}
                  onChange={e => setEditAdminAlias(e.target.value)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                />
                <span className="text-[9px] text-[#5A5A40] block mt-0.5">
                  Visible only within the Central Governance Suite.
                </span>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Account Status
                </label>
                <select
                  value={editStatus}
                  onChange={e => setEditStatus(e.target.value as UserStatus)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending Verification</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Administrative Notes
                </label>
                <textarea
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                  rows={2}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-medium text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {isSavingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save Alias & Details</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: CHANGE ROLE (SUPER ADMIN ONLY) */}
      {roleModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/50 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 border border-amber-300 flex items-center justify-center font-bold">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">Update Access Role</h3>
                  <span className="text-[11px] font-mono text-[#5A5A40]">{roleModalUser.email}</span>
                </div>
              </div>
              <button onClick={() => setRoleModalUser(null)} className="text-[#7A7A6F] hover:text-[#2C2C24]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-[#7A7A6F]">
                Select the access level to grant for <strong>{roleModalUser.displayName || roleModalUser.email}</strong>:
              </p>

              <div className="space-y-2">
                {isSuperAdmin && (
                  <label 
                    onClick={() => setSelectedNewRole('admin')}
                    className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
                      selectedNewRole === 'admin' 
                        ? 'bg-amber-50/80 border-amber-400 text-amber-950 shadow-2xs' 
                        : 'bg-white border-[#D6D6CF] text-[#2C2C24] hover:border-[#5A5A40]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="roleSelection"
                      checked={selectedNewRole === 'admin'}
                      onChange={() => setSelectedNewRole('admin')}
                      className="mt-1 accent-[#5A5A40]"
                    />
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider block">Administrator (Staff Admin)</span>
                      <span className="text-[11px] text-[#7A7A6F] block mt-0.5">
                        Can view all platform lot plots, edit customer metadata, and assign Elder mode. Cannot add or delete users.
                      </span>
                    </div>
                  </label>
                )}

                <label 
                  onClick={() => setSelectedNewRole('elder')}
                  className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
                    selectedNewRole === 'elder' 
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-2xs' 
                      : 'bg-white border-[#D6D6CF] text-[#2C2C24] hover:border-[#5A5A40]'
                  }`}
                >
                  <input
                    type="radio"
                    name="roleSelection"
                    checked={selectedNewRole === 'elder'}
                    onChange={() => setSelectedNewRole('elder')}
                    className="mt-1 accent-emerald-700"
                  />
                  <div>
                    <span className="text-xs font-black uppercase tracking-wider block">Elder (Simplified Guided View)</span>
                    <span className="text-[11px] text-[#7A7A6F] block mt-0.5">
                      Opens directly in large-text 3-step guided Canvas mode without Google Maps or CAD jargon. User can still temporarily switch to Standard View if needed.
                    </span>
                  </div>
                </label>

                <label 
                  onClick={() => setSelectedNewRole('user')}
                  className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
                    selectedNewRole === 'user' 
                      ? 'bg-[#EBEBE3] border-[#5A5A40] text-[#2C2C24] shadow-2xs' 
                      : 'bg-white border-[#D6D6CF] text-[#2C2C24] hover:border-[#5A5A40]'
                  }`}
                >
                  <input
                    type="radio"
                    name="roleSelection"
                    checked={selectedNewRole === 'user'}
                    onChange={() => setSelectedNewRole('user')}
                    className="mt-1 accent-[#5A5A40]"
                  />
                  <div>
                    <span className="text-xs font-black uppercase tracking-wider block">Standard User</span>
                    <span className="text-[11px] text-[#7A7A6F] block mt-0.5">
                      Full engineering workspace access including Canvas, Google Maps, Plot Doctor, and DXF export.
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setRoleModalUser(null)}
                  className="px-4 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUpdateUserRole}
                  disabled={isSavingRole}
                  className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {isSavingRole ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Confirm Role Update</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: DELETE USER (SUPER ADMIN ONLY) */}
      {deletingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/50 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] border border-rose-300 rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">Delete User Account</h3>
                <span className="text-[11px] font-mono text-[#7A7A6F]">{deletingUser.email}</span>
              </div>
            </div>

            <p className="text-xs text-[#7A7A6F] leading-relaxed">
              Are you sure you want to permanently delete the account for <strong className="text-[#2C2C24]">{deletingUser.displayName || deletingUser.email}</strong>? This action cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-4 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                disabled={isDeletingUser}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                {isDeletingUser ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>Delete Account</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: SEND SYSTEM POP BROADCAST */}
      {isBroadcastModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/50 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] border border-amber-300 rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold">
                  <Radio className="w-4 h-4 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">Trigger Pop Broadcast</h3>
                  <span className="text-[10px] text-[#7A7A6F]">Auto-dismisses in 7s · Non-intrusive toast</span>
                </div>
              </div>
              <button onClick={() => setIsBroadcastModalOpen(false)} className="text-[#7A7A6F] hover:text-[#2C2C24]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendBroadcast} className="space-y-3">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Announcement Text *
                </label>
                <textarea
                  required
                  placeholder="e.g. System Notice: Central Cadastral Server will undergo maintenance tonight at 11:00 PM."
                  value={broadcastMessage}
                  onChange={e => setBroadcastMessage(e.target.value)}
                  rows={3}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-medium text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Alert Severity
                </label>
                <select
                  value={broadcastType}
                  onChange={e => setBroadcastType(e.target.value as any)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                >
                  <option value="info">Informational (Neutral)</option>
                  <option value="warning">Notice / Warning (Amber)</option>
                  <option value="urgent">Urgent / Maintenance (Rose)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setIsBroadcastModalOpen(false)}
                  className="px-4 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingBroadcast}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {isSendingBroadcast ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Broadcast Now</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 7: ADD GEODETIC TIE POINT */}
      {isAddTiePointOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/50 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#5A5A40] text-white flex items-center justify-center font-bold">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#2C2C24]">Add Geodetic Monument</h3>
                  <span className="text-[10px] text-[#7A7A6F]">Official BLLM / MBM / PRS92</span>
                </div>
              </div>
              <button onClick={() => setIsAddTiePointOpen(false)} className="text-[#7A7A6F] hover:text-[#2C2C24]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCustomTiePoint} className="space-y-3">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Monument Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BLLM No. 1, Cad 264"
                  value={newTpName}
                  onChange={e => setNewTpName(e.target.value)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                    Monument Type
                  </label>
                  <select
                    value={newTpType}
                    onChange={e => setNewTpType(e.target.value as any)}
                    className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24]"
                  >
                    <option value="BLLM">BLLM</option>
                    <option value="MBM">MBM</option>
                    <option value="PRS92">PRS92</option>
                    <option value="PBM">PBM</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                    Municipality / City
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Malolos"
                    value={newTpMun}
                    onChange={e => setNewTpMun(e.target.value)}
                    className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                    Latitude (WGS84) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 14.8433"
                    value={newTpLat}
                    onChange={e => setNewTpLat(e.target.value)}
                    className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#2C2C24]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                    Longitude (WGS84) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 120.8113"
                    value={newTpLng}
                    onChange={e => setNewTpLng(e.target.value)}
                    className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#2C2C24]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1">
                  Province
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bulacan"
                  value={newTpProv}
                  onChange={e => setNewTpProv(e.target.value)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs font-bold text-[#2C2C24]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setIsAddTiePointOpen(false)}
                  className="px-4 py-2 bg-[#EBEBE3] text-[#2C2C24] rounded-xl text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingTp}
                  className="px-4 py-2 bg-[#5A5A40] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-xs"
                >
                  {isSavingTp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save Monument</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
