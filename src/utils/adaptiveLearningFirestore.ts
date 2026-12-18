import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Timestamp
} from 'firebase/firestore';
import {
  AdaptiveLearningPolicy,
  GlobalLearningRule,
  LearningRuleCandidate,
  UserLearningPattern
} from '../types';
import { cleanForFirestore, db, handleFirestoreError, OperationType } from '../firebase';
import {
  LearnedDraftPattern,
  makePatternKey,
  sanitizePatternString
} from './adaptiveLearning';

function timestampToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeFirestoreSafeId(prefix: string, rawKey: string): string {
  const safeSlug = rawKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return `${prefix}_${safeSlug}`.slice(0, 120);
}

/**
 * Subscribe to a user's personal adaptive learning patterns in real time.
 */
export function subscribeUserLearningPatterns(
  userId: string,
  onChange: (patterns: UserLearningPattern[]) => void
): () => void {
  const path = `users/${userId}/learningPatterns`;
  return onSnapshot(
    collection(db, 'users', userId, 'learningPatterns'),
    (snap) => {
      const items: UserLearningPattern[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: d.id || docSnap.id,
          userId: d.userId || userId,
          category: d.category || 'ocr_text',
          patternKey: d.patternKey || docSnap.id,
          title: d.title || 'Learned Rule',
          description: d.description || '',
          incorrectPattern: d.incorrectPattern || '',
          correctedPattern: d.correctedPattern || '',
          preferredVariantId: d.preferredVariantId || '',
          triggerContext: d.triggerContext || {},
          confidenceCount: typeof d.confidenceCount === 'number' ? d.confidenceCount : 1,
          active: d.active !== false,
          lastAppliedAt: d.lastAppliedAt ? timestampToIso(d.lastAppliedAt) : undefined,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt)
        });
      });
      items.sort((a, b) => (b.confidenceCount - a.confidenceCount) || (new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
      onChange(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

/**
 * Subscribe to active global adaptive learning rules (for workspace users).
 */
export function subscribeActiveGlobalRules(
  onChange: (rules: GlobalLearningRule[]) => void
): () => void {
  const path = 'global_learning_rules';
  const q = query(collection(db, 'global_learning_rules'), where('active', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const items: GlobalLearningRule[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: d.id || docSnap.id,
          patternKey: d.patternKey || '',
          category: d.category || 'ocr_text',
          title: d.title || 'Global Rule',
          description: d.description || '',
          incorrectPattern: d.incorrectPattern || '',
          correctedPattern: d.correctedPattern || '',
          preferredVariantId: d.preferredVariantId || '',
          triggerContext: d.triggerContext || {},
          priorityWeight: typeof d.priorityWeight === 'number' ? d.priorityWeight : 5,
          active: d.active !== false,
          source: d.source || 'admin_approved',
          approvedByEmail: d.approvedByEmail || '',
          usageCount: typeof d.usageCount === 'number' ? d.usageCount : 0,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt)
        });
      });
      items.sort((a, b) => b.priorityWeight - a.priorityWeight);
      onChange(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

/**
 * Subscribe to ALL global learning rules (active + paused) for Admin Portal.
 */
export function subscribeAllGlobalRulesAdmin(
  onChange: (rules: GlobalLearningRule[]) => void
): () => void {
  const path = 'global_learning_rules';
  return onSnapshot(
    collection(db, 'global_learning_rules'),
    (snap) => {
      const items: GlobalLearningRule[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: d.id || docSnap.id,
          patternKey: d.patternKey || '',
          category: d.category || 'ocr_text',
          title: d.title || 'Global Rule',
          description: d.description || '',
          incorrectPattern: d.incorrectPattern || '',
          correctedPattern: d.correctedPattern || '',
          preferredVariantId: d.preferredVariantId || '',
          triggerContext: d.triggerContext || {},
          priorityWeight: typeof d.priorityWeight === 'number' ? d.priorityWeight : 5,
          active: d.active !== false,
          source: d.source || 'admin_approved',
          approvedByEmail: d.approvedByEmail || '',
          usageCount: typeof d.usageCount === 'number' ? d.usageCount : 0,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt)
        });
      });
      items.sort((a, b) => b.priorityWeight - a.priorityWeight);
      onChange(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

/**
 * Subscribe to anonymized rule candidates (Admin Portal moderation queue).
 */
export function subscribeLearningCandidatesAdmin(
  onChange: (candidates: LearningRuleCandidate[]) => void
): () => void {
  const path = 'learning_rule_candidates';
  return onSnapshot(
    collection(db, 'learning_rule_candidates'),
    (snap) => {
      const items: LearningRuleCandidate[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: d.id || docSnap.id,
          submittedByUid: d.submittedByUid || '',
          patternKey: d.patternKey || '',
          category: d.category || 'ocr_text',
          title: d.title || 'Pattern Candidate',
          description: d.description || '',
          incorrectPattern: d.incorrectPattern || '',
          correctedPattern: d.correctedPattern || '',
          preferredVariantId: d.preferredVariantId || '',
          triggerContext: d.triggerContext || {},
          supportCount: typeof d.supportCount === 'number' ? d.supportCount : 1,
          status: d.status || 'pending',
          reviewedByEmail: d.reviewedByEmail || '',
          reviewedAt: d.reviewedAt ? timestampToIso(d.reviewedAt) : undefined,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt)
        });
      });
      items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      onChange(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

/**
 * Subscribe to adaptive learning global promotion policy (`system_settings/adaptive_learning`).
 */
export function subscribeAdaptivePolicy(
  onChange: (policy: AdaptiveLearningPolicy) => void
): () => void {
  const path = 'system_settings/adaptive_learning';
  return onSnapshot(
    doc(db, 'system_settings', 'adaptive_learning'),
    (snap) => {
      if (!snap.exists()) {
        onChange({ consensusAutoPromoteEnabled: false, consensusThreshold: 3 });
        return;
      }
      const d = snap.data();
      onChange({
        consensusAutoPromoteEnabled: Boolean(d.consensusAutoPromoteEnabled),
        consensusThreshold: typeof d.consensusThreshold === 'number' && d.consensusThreshold >= 2 ? d.consensusThreshold : 3,
        updatedAt: d.updatedAt,
        updatedBy: d.updatedBy
      });
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

/**
 * Upserts a user's personal learned patterns in Firestore (or updates confidenceCount if key exists)
 * AND automatically contributes an anonymized consensus candidate when confidence reaches >= 2.
 */
export async function upsertUserLearningPatterns(
  userId: string,
  drafts: LearnedDraftPattern[],
  existingPatterns: UserLearningPattern[]
): Promise<UserLearningPattern[]> {
  const nowIso = new Date().toISOString();
  const updatedList = [...existingPatterns];

  for (const draft of drafts) {
    const patternId = makeFirestoreSafeId('ulp', draft.patternKey);
    const existing = updatedList.find((p) => p.id === patternId || p.patternKey === draft.patternKey);
    const safeCtx = cleanForFirestore({
      ...(draft.triggerContext?.sourceKind ? { sourceKind: draft.triggerContext.sourceKind } : {}),
      ...(draft.triggerContext?.unit ? { unit: draft.triggerContext.unit } : {}),
      ...(draft.triggerContext?.refineFocus ? { refineFocus: sanitizePatternString(draft.triggerContext.refineFocus, 80) } : {}),
      ...(draft.triggerContext?.cueText ? { cueText: sanitizePatternString(draft.triggerContext.cueText, 90) } : {})
    });

    const targetPath = `users/${userId}/learningPatterns/${patternId}`;
    try {
      if (existing) {
        const nextCount = Math.min(9999, (existing.confidenceCount || 1) + 1);
        await updateDoc(doc(db, 'users', userId, 'learningPatterns', existing.id), {
          title: draft.title,
          description: draft.description,
          incorrectPattern: draft.incorrectPattern,
          correctedPattern: draft.correctedPattern,
          preferredVariantId: draft.preferredVariantId || '',
          triggerContext: safeCtx,
          confidenceCount: nextCount,
          lastAppliedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        const idx = updatedList.findIndex((p) => p.id === existing.id);
        if (idx >= 0) {
          updatedList[idx] = {
            ...updatedList[idx],
            confidenceCount: nextCount,
            incorrectPattern: draft.incorrectPattern,
            correctedPattern: draft.correctedPattern,
            updatedAt: nowIso
          };
        }

        // Auto-queue anonymized candidate once the same user encounters a correction >= 2 times
        if (nextCount >= 2 && updatedList[idx]) {
          await submitAnonymizedCandidate(userId, updatedList[idx]).catch(() => {});
        }
      } else {
        await setDoc(doc(db, 'users', userId, 'learningPatterns', patternId), {
          id: patternId,
          userId,
          category: draft.category,
          patternKey: draft.patternKey,
          title: draft.title,
          description: draft.description,
          incorrectPattern: draft.incorrectPattern,
          correctedPattern: draft.correctedPattern,
          preferredVariantId: draft.preferredVariantId || '',
          triggerContext: safeCtx,
          confidenceCount: 1,
          active: true,
          lastAppliedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        const createdPattern: UserLearningPattern = {
          id: patternId,
          userId,
          category: draft.category,
          patternKey: draft.patternKey,
          title: draft.title,
          description: draft.description,
          incorrectPattern: draft.incorrectPattern,
          correctedPattern: draft.correctedPattern,
          preferredVariantId: draft.preferredVariantId || '',
          triggerContext: safeCtx,
          confidenceCount: 1,
          active: true,
          lastAppliedAt: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso
        };
        updatedList.unshift(createdPattern);
        await submitAnonymizedCandidate(userId, createdPattern).catch(() => {});
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, targetPath);
    }
  }

  return updatedList;
}

export async function toggleUserPatternActive(
  userId: string,
  pattern: UserLearningPattern,
  active: boolean
): Promise<void> {
  const path = `users/${userId}/learningPatterns/${pattern.id}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'learningPatterns', pattern.id), {
      active,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUserLearningPattern(userId: string, patternId: string): Promise<void> {
  const path = `users/${userId}/learningPatterns/${patternId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'learningPatterns', patternId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllUserLearningPatterns(userId: string): Promise<void> {
  const path = `users/${userId}/learningPatterns`;
  try {
    const snap = await getDocs(collection(db, 'users', userId, 'learningPatterns'));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Submits or updates an anonymized learning candidate owned strictly by `submittedByUid`.
 */
export async function submitAnonymizedCandidate(
  userId: string,
  pattern: Pick<
    UserLearningPattern,
    'patternKey' | 'category' | 'title' | 'description' | 'incorrectPattern' | 'correctedPattern' | 'preferredVariantId' | 'triggerContext' | 'confidenceCount'
  >
): Promise<void> {
  const candidateId = makeFirestoreSafeId(`cand_${userId.slice(0, 12)}`, pattern.patternKey);
  const path = `learning_rule_candidates/${candidateId}`;
  const safeCtx = cleanForFirestore({
    ...(pattern.triggerContext?.sourceKind ? { sourceKind: pattern.triggerContext.sourceKind } : {}),
    ...(pattern.triggerContext?.unit ? { unit: pattern.triggerContext.unit } : {}),
    ...(pattern.triggerContext?.refineFocus ? { refineFocus: sanitizePatternString(pattern.triggerContext.refineFocus, 80) } : {})
  });

  try {
    // Query user's own pending candidate docs first so update vs create respects immutable fields
    const ownSnap = await getDocs(
      query(collection(db, 'learning_rule_candidates'), where('submittedByUid', '==', userId))
    );
    const existingDoc = ownSnap.docs.find((d) => d.id === candidateId);

    if (existingDoc) {
      const existingData = existingDoc.data();
      if (existingData.status === 'pending') {
        await updateDoc(doc(db, 'learning_rule_candidates', candidateId), {
          supportCount: Math.max(1, Math.min(9999, pattern.confidenceCount || 1)),
          description: sanitizePatternString(pattern.description || '', 380),
          updatedAt: serverTimestamp()
        });
      }
    } else {
      await setDoc(doc(db, 'learning_rule_candidates', candidateId), {
        id: candidateId,
        submittedByUid: userId,
        patternKey: sanitizePatternString(pattern.patternKey, 120),
        category: pattern.category,
        title: sanitizePatternString(pattern.title, 150),
        description: sanitizePatternString(pattern.description || '', 380),
        incorrectPattern: sanitizePatternString(pattern.incorrectPattern, 180),
        correctedPattern: sanitizePatternString(pattern.correctedPattern, 180),
        preferredVariantId: sanitizePatternString(pattern.preferredVariantId || '', 64),
        triggerContext: safeCtx,
        supportCount: Math.max(1, Math.min(9999, pattern.confidenceCount || 1)),
        status: 'pending',
        reviewedByEmail: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Admin Action: Approve a candidate group/entry into `global_learning_rules` and mark matching candidates approved.
 */
export async function approveCandidateToGlobal(
  candidate: LearningRuleCandidate,
  relatedCandidates: LearningRuleCandidate[],
  adminEmail: string,
  source: 'admin_approved' | 'consensus_auto' = 'admin_approved',
  priorityWeight = 7
): Promise<string> {
  const globalRuleId = makeFirestoreSafeId('glr', candidate.patternKey || candidate.id);
  const globalPath = `global_learning_rules/${globalRuleId}`;

  const safeCtx = cleanForFirestore({
    ...(candidate.triggerContext?.sourceKind ? { sourceKind: candidate.triggerContext.sourceKind } : {}),
    ...(candidate.triggerContext?.unit ? { unit: candidate.triggerContext.unit } : {}),
    ...(candidate.triggerContext?.refineFocus ? { refineFocus: sanitizePatternString(candidate.triggerContext.refineFocus, 80) } : {})
  });

  const totalSupport = relatedCandidates.reduce((acc, c) => acc + (c.supportCount || 1), 0);

  try {
    await setDoc(doc(db, 'global_learning_rules', globalRuleId), {
      id: globalRuleId,
      patternKey: sanitizePatternString(candidate.patternKey || globalRuleId, 120),
      category: candidate.category,
      title: sanitizePatternString(candidate.title, 150),
      description: sanitizePatternString(candidate.description || '', 380),
      incorrectPattern: sanitizePatternString(candidate.incorrectPattern, 180),
      correctedPattern: sanitizePatternString(candidate.correctedPattern, 180),
      preferredVariantId: sanitizePatternString(candidate.preferredVariantId || '', 64),
      triggerContext: safeCtx,
      priorityWeight: Math.max(1, Math.min(10, priorityWeight)),
      active: true,
      source,
      approvedByEmail: sanitizePatternString(adminEmail || 'system', 150),
      usageCount: totalSupport,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await Promise.all(
      relatedCandidates.map((c) =>
        updateDoc(doc(db, 'learning_rule_candidates', c.id), {
          status: 'approved',
          reviewedByEmail: sanitizePatternString(adminEmail || 'system', 150),
          reviewedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        })
      )
    );

    return globalRuleId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, globalPath);
    throw err;
  }
}

export async function rejectCandidateGroup(
  candidates: LearningRuleCandidate[],
  adminEmail: string
): Promise<void> {
  for (const c of candidates) {
    const path = `learning_rule_candidates/${c.id}`;
    try {
      await updateDoc(doc(db, 'learning_rule_candidates', c.id), {
        status: 'rejected',
        reviewedByEmail: sanitizePatternString(adminEmail, 150),
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function createOrUpdateGlobalRuleAdmin(params: {
  id?: string;
  category: GlobalLearningRule['category'];
  title: string;
  description: string;
  incorrectPattern: string;
  correctedPattern: string;
  preferredVariantId?: string;
  priorityWeight: number;
  active: boolean;
  adminEmail: string;
}): Promise<string> {
  const ruleId =
    params.id ||
    makeFirestoreSafeId('glr_adm', `${makePatternKey([params.category, params.title])}_${Date.now()}`);
  const path = `global_learning_rules/${ruleId}`;

  try {
    if (params.id) {
      await updateDoc(doc(db, 'global_learning_rules', ruleId), {
        category: params.category,
        title: sanitizePatternString(params.title, 150),
        description: sanitizePatternString(params.description, 380),
        incorrectPattern: sanitizePatternString(params.incorrectPattern, 180),
        correctedPattern: sanitizePatternString(params.correctedPattern, 180),
        preferredVariantId: sanitizePatternString(params.preferredVariantId || '', 64),
        priorityWeight: Math.max(1, Math.min(10, params.priorityWeight)),
        active: params.active,
        updatedAt: serverTimestamp()
      });
    } else {
      await setDoc(doc(db, 'global_learning_rules', ruleId), {
        id: ruleId,
        patternKey: makePatternKey([params.category, params.title]),
        category: params.category,
        title: sanitizePatternString(params.title, 150),
        description: sanitizePatternString(params.description, 380),
        incorrectPattern: sanitizePatternString(params.incorrectPattern, 180),
        correctedPattern: sanitizePatternString(params.correctedPattern, 180),
        preferredVariantId: sanitizePatternString(params.preferredVariantId || '', 64),
        triggerContext: {},
        priorityWeight: Math.max(1, Math.min(10, params.priorityWeight)),
        active: params.active,
        source: 'admin_authored',
        approvedByEmail: sanitizePatternString(params.adminEmail, 150),
        usageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    return ruleId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function deleteGlobalRuleAdmin(ruleId: string): Promise<void> {
  const path = `global_learning_rules/${ruleId}`;
  try {
    await deleteDoc(doc(db, 'global_learning_rules', ruleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateAdaptivePolicyAdmin(
  policy: AdaptiveLearningPolicy,
  adminEmail: string
): Promise<void> {
  const path = 'system_settings/adaptive_learning';
  try {
    await setDoc(
      doc(db, 'system_settings', 'adaptive_learning'),
      {
        consensusAutoPromoteEnabled: policy.consensusAutoPromoteEnabled,
        consensusThreshold: Math.max(2, Math.min(20, policy.consensusThreshold)),
        updatedAt: new Date().toISOString(),
        updatedBy: adminEmail
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
