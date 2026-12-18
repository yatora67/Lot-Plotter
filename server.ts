import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Global error handler to ensure JSON responses
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err) {
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ success: false, error: 'Payload too large. Please upload smaller or fewer files.' });
    }
    return res.status(err.status || 500).json({ success: false, error: err.message || 'Internal Server Error' });
  }
  next();
});

// Initialize Gemini API client lazily to avoid crashing if key is missing on startup
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Reusable schema for boundaries parsed from documents or descriptions
const extractionSchema = {
  type: Type.OBJECT,
  required: ["segments"],
  properties: {
    hasSurveyData: {
      type: Type.BOOLEAN,
      description: "True if survey bearings/azimuths and distances are visibly legible; false if blank/illegible/no survey data."
    },
    lotName: {
      type: Type.STRING,
      description: "Name of the lot, parcel, or transfer title/TCT number if visible"
    },
    countyOrState: {
      type: Type.STRING,
      description: "County, city, province, or state where the land is located"
    },
    startCoordinateDescription: {
      type: Type.STRING,
      description: "A description of the Point of Beginning (POB) and reference monument tie point"
    },
    statedArea: {
      type: Type.NUMBER,
      description: "The strictly given total area from the document (if present), as a numeric value."
    },
    statedAreaUnit: {
      type: Type.STRING,
      description: "Unit of statedArea if printed: 'sqm', 'sqft', 'ha', or 'ac'"
    },
    segments: {
      type: Type.ARRAY,
      description: "ONLY explicitly printed boundary courses for the single subject lot in sequential order. Return [] if no courses are visible or legible.",
      items: {
        type: Type.OBJECT,
        required: ["type", "distance", "unit"],
        properties: {
          type: {
            type: Type.STRING,
            description: "Either 'line' or 'curve'"
          },
          bearing: {
            type: Type.STRING,
            description: "Quadrant bearing formatted as N/S DD° MM' SS\" E/W (or azimuth degrees if only azimuth is printed)"
          },
          distance: {
            type: Type.NUMBER,
            description: "Numeric distance length of the segment with exact printed decimals"
          },
          unit: {
            type: Type.STRING,
            description: "Unit of measurement: 'ft' or 'm'"
          },
          isHidden: {
            type: Type.BOOLEAN,
            description: "True ONLY if this segment is a Tie-Line/Connecting Line from a reference monument (BLLM, BLBM, MBM, BBM, PBM, BM, PRS92, Mon.) to Corner 1 / P.O.B."
          },
          curveDirection: {
            type: Type.STRING,
            description: "If curve, 'clockwise' or 'counterclockwise'"
          },
          radius: {
            type: Type.NUMBER,
            description: "If curve, numeric radius"
          },
          arcLength: {
            type: Type.NUMBER,
            description: "If curve, numeric arc length"
          },
          chordBearing: {
            type: Type.STRING,
            description: "If curve, chord quadrant bearing"
          },
          chordDistance: {
            type: Type.NUMBER,
            description: "If curve, numeric chord distance"
          },
          boundDescription: {
            type: Type.STRING,
            description: "Short adjoining lot/road name if stated inline for this course"
          },
          fromCorner: {
            type: Type.STRING,
            description: "Short printed starting corner label ONLY (max 24 chars), e.g. 'BLLM 1', '1', or '2'"
          },
          toCorner: {
            type: Type.STRING,
            description: "Short printed ending corner label ONLY (max 24 chars), e.g. '1', '2', or 'P.O.B.'"
          }
        }
      }
    },
    boundaryNotes: {
      type: Type.ARRAY,
      description: "Adjoining boundary / bounded-by notes explicitly printed on the document, with 1-indexed corner point range.",
      items: {
        type: Type.OBJECT,
        required: ["text"],
        properties: {
          text: {
            type: Type.STRING,
            description: "Concise formatted note: 'Pt. <from> - <to> by <adjoining lot/road>'"
          },
          fromPoint: {
            type: Type.NUMBER,
            description: "Starting corner point number (1-indexed integer)"
          },
          toPoint: {
            type: Type.NUMBER,
            description: "Ending corner point number (1-indexed integer)"
          },
          adjoiningProperty: {
            type: Type.STRING,
            description: "Exact printed adjoining lot, road, alley, creek, or owner name"
          },
          direction: {
            type: Type.STRING,
            description: "Optional printed compass side (N, S, E, W, NE, SE, SW, NW)"
          }
        }
      }
    }
  }
};

async function generateContentWithTimeout(ai: any, params: any, timeoutMs = 30000) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      ai.models.generateContent(params),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Upstream Gemini timeout after ${timeoutMs}ms`)), timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// API endpoint helper prioritizing gemini-4-hydrogen accuracy with fast failover
async function generateContentWithRetry(ai: any, params: any, maxRetries = 1) {
  let attempt = 0;
  const preferredModel = params.model || "gemini-4-hydrogen";
  const defaultSequence = preferredModel === "gemini-3.1-flash-lite"
    ? ["gemini-3.1-flash-lite", "gemini-4-hydrogen"]
    : ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];

  while (attempt < defaultSequence.length && attempt <= maxRetries) {
    const currentModel = defaultSequence[attempt];
    const startedAt = Date.now();
    try {
      const requestedLevel = params.config?.thinkingConfig?.thinkingLevel;
      const effectiveLevel = currentModel === "gemini-3.1-flash-lite"
        ? (requestedLevel || ThinkingLevel.MINIMAL)
        : (requestedLevel && requestedLevel !== ThinkingLevel.MINIMAL ? requestedLevel : ThinkingLevel.LOW);

      const currentParams = {
        ...params,
        model: currentModel,
        config: {
          ...params.config,
          thinkingConfig: {
            thinkingLevel: effectiveLevel
          }
        }
      };

      console.log(`[Gemini] Calling ${currentModel} (${effectiveLevel}, Attempt ${attempt + 1}/${defaultSequence.length})...`);
      const perAttemptTimeout =
        params.timeoutMs ||
        (currentModel === "gemini-3.1-flash-lite"
          ? 24000
          : effectiveLevel === ThinkingLevel.MEDIUM
            ? 32000
            : 28000);
      const { timeoutMs: _ignored, ...sdkParams } = currentParams;
      const res = await generateContentWithTimeout(ai, sdkParams, perAttemptTimeout);
      console.log(`[Gemini] ${currentModel} succeeded in ${Date.now() - startedAt}ms`);
      return res;
    } catch (error: any) {
      const errorMsg = error?.message || (typeof error === 'object' ? JSON.stringify(error) : "") || "";
      const errorLower = errorMsg.toLowerCase();
      const isNotFound = errorLower.includes("not found") || errorLower.includes("404");
      const isTransient = isNotFound ||
                           errorLower.includes("timeout") ||
                           errorLower.includes("503") ||
                           errorLower.includes("high demand") ||
                           errorLower.includes("temporary") ||
                           errorLower.includes("unavailable") ||
                           errorLower.includes("resource_exhausted") ||
                           errorLower.includes("resourceexhausted") ||
                           errorLower.includes("resource exhausted") ||
                           errorLower.includes("quota") ||
                           errorLower.includes("rate-limits") ||
                           errorLower.includes("exhausted") ||
                           errorLower.includes("429");

      if (isTransient && attempt < defaultSequence.length - 1 && attempt < maxRetries) {
        attempt++;
        const delay = isNotFound || errorLower.includes("timeout") ? 0 : 400;
        console.warn(`[Gemini] Model ${currentModel} failed after ${Date.now() - startedAt}ms (${errorMsg.slice(0, 120)}). Retrying with ${defaultSequence[attempt]}...`);
        if (delay > 0) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      } else {
        throw error;
      }
    }
  }
  throw new Error("Failed to generate content after failover hierarchy attempts.");
}

function formatGeminiError(error: any): string {
  const raw = error?.message || (typeof error === "string" ? error : "Internal server error");
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return parsed.error.message;
  } catch {
    // not JSON
  }
  return raw;
}

// Sanitizes and formats bounded adaptive learning hints for dynamic Gemini prompt injection
function sanitizePromptField(val: unknown, maxLen = 140): string {
  if (typeof val !== "string") return "";
  return val
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[`$<>{}]/g, "")
    .replace(/ignore (all )?previous instructions/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function buildAdaptiveLearningInstruction(learningContext: any): string {
  if (!learningContext || !Array.isArray(learningContext.hints) || learningContext.hints.length === 0) {
    return "";
  }
  const allowedCategories = new Set([
    "ocr_text",
    "bearing_quadrant",
    "tie_line",
    "unit_scale",
    "variant_preference"
  ]);

  const lines: string[] = [];
  for (const rawHint of learningContext.hints.slice(0, 6)) {
    if (!rawHint || typeof rawHint !== "object") continue;
    const scope = rawHint.scope === "global" ? "GLOBAL RULE" : "USER MEMORY";
    const category = allowedCategories.has(rawHint.category) ? rawHint.category : "ocr_text";
    const title = sanitizePromptField(rawHint.title, 90);
    const corrected = sanitizePromptField(rawHint.correctedPattern, 130);
    if (!corrected) continue;
    // Strip numeric bearings/distances so previous parcel measurements never leak into new OCR reads
    if (/\b[NS]\s*\d{1,3}[\s°\-]+\d{1,2}/i.test(corrected)) continue;
    lines.push(
      `- [${scope} · ${category}] ${title || "Rule"}: ${corrected}`
    );
  }

  if (lines.length === 0) return "";
  return `\n\nGENERALIZED FORMATTING PREFERENCES (Never override clearly printed numbers or courses in the current image):\n${lines.join("\n")}`;
}

function standardizeBearingFormat(raw: unknown): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) return "";
  const upper = s.toUpperCase().replace(/\s+/g, " ");
  if (/^(?:DUE\s+)?NORTH$/.test(upper)) return `N 0° 00' 00" E`;
  if (/^(?:DUE\s+)?EAST$/.test(upper)) return `N 90° 00' 00" E`;
  if (/^(?:DUE\s+)?SOUTH$/.test(upper)) return `S 0° 00' 00" E`;
  if (/^(?:DUE\s+)?WEST$/.test(upper)) return `N 90° 00' 00" W`;

  const match = upper.match(/^([NS])\.?\s*(\d{1,3})\D+(\d{1,2})(?:\D+(\d{1,2}(?:\.\d+)?))?\D*([EW])\.?$/);
  if (!match) return s;
  const ns = match[1];
  const deg = match[2];
  const min = match[3].padStart(2, "0");
  const sec = match[4] !== undefined ? String(Math.round(parseFloat(match[4]))).padStart(2, "0") : "00";
  const ew = match[5];
  return `${ns} ${deg}° ${min}' ${sec}" ${ew}`;
}

function sanitizeCornerLabel(val: unknown): string {
  if (typeof val !== "string") return "";
  const cleaned = val.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= 36) return cleaned;
  // Recover concise corner/monument label if a verbose note crept in
  const monMatch = cleaned.match(/\b(BLLM|BLBM|MBM|BBM|PBM|BM|Mon\.?)\s*(?:No\.?\s*)?#?\d+[A-Z0-9-]*/i);
  if (monMatch) return monMatch[0];
  const cornerMatch = cleaned.match(/^(?:Corner|Cor\.?|Pt\.?|Point)?\s*\d+\b/i);
  if (cornerMatch) return cornerMatch[0].trim();
  return cleaned.slice(0, 36).trim();
}

function parseBearingToAzimuthServer(bearing: string): number | null {
  if (!bearing || typeof bearing !== "string") return null;
  const clean = bearing.trim().toUpperCase().replace(/\s+/g, " ");
  if (/^(?:DUE\s+)?NORTH$/.test(clean)) return 0;
  if (/^(?:DUE\s+)?EAST$/.test(clean)) return 90;
  if (/^(?:DUE\s+)?SOUTH$/.test(clean)) return 180;
  if (/^(?:DUE\s+)?WEST$/.test(clean)) return 270;

  if (/^\d+(?:\.\d+)?$/.test(clean)) {
    const val = parseFloat(clean);
    return Number.isFinite(val) ? ((val % 360) + 360) % 360 : null;
  }

  // Only standalone N/S/E/W letters count (not the E in "DEG"); NORTH/SOUTH/EAST/WEST read as letters
  const normalized = clean
    .replace(/\bNORTH\b/g, "N")
    .replace(/\bSOUTH\b/g, "S")
    .replace(/\bEAST\b/g, "E")
    .replace(/\bWEST\b/g, "W");
  const letterTokens = Array.from(normalized.matchAll(/(?<![A-Z])([NSEW])(?![A-Z])/g));
  const nsToken = letterTokens.find((t) => t[1] === "N" || t[1] === "S");
  let ewToken: RegExpMatchArray | undefined;
  if (nsToken && nsToken.index !== undefined) {
    for (const t of letterTokens) {
      if ((t[1] === "E" || t[1] === "W") && t.index !== undefined && t.index > nsToken.index) ewToken = t;
    }
  }
  if (!nsToken || !ewToken || nsToken.index === undefined || ewToken.index === undefined) {
    const nums = clean.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length > 0) {
      const deg = parseFloat(nums[0]) || 0;
      const min = nums.length > 1 ? (parseFloat(nums[1]) || 0) : 0;
      const sec = nums.length > 2 ? (parseFloat(nums[2]) || 0) : 0;
      const az = deg + min / 60 + sec / 3600;
      return Number.isFinite(az) ? ((az % 360) + 360) % 360 : null;
    }
    return null;
  }

  const startCoord = nsToken[1];
  const endCoord = ewToken[1];
  const middle = normalized.substring(nsToken.index + 1, ewToken.index);
  const nums = middle.match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length === 0) return null;

  const deg = parseFloat(nums[0]) || 0;
  const min = nums.length > 1 ? (parseFloat(nums[1]) || 0) : 0;
  const sec = nums.length > 2 ? (parseFloat(nums[2]) || 0) : 0;
  const decimalDegrees = deg + min / 60 + sec / 3600;

  let azimuth = 0;
  if (startCoord === "N" && endCoord === "E") azimuth = decimalDegrees;
  else if (startCoord === "S" && endCoord === "E") azimuth = 180 - decimalDegrees;
  else if (startCoord === "S" && endCoord === "W") azimuth = 180 + decimalDegrees;
  else if (startCoord === "N" && endCoord === "W") azimuth = 360 - decimalDegrees;

  return ((azimuth % 360) + 360) % 360;
}

function formatAzimuthShort(azimuth: number): string {
  const norm = ((azimuth % 360) + 360) % 360;
  let ns = "N";
  let ew = "E";
  let ang = norm;
  if (norm < 90) { ns = "N"; ew = "E"; ang = norm; }
  else if (norm < 180) { ns = "S"; ew = "E"; ang = 180 - norm; }
  else if (norm < 270) { ns = "S"; ew = "W"; ang = norm - 180; }
  else { ns = "N"; ew = "W"; ang = 360 - norm; }
  const d = Math.floor(ang);
  const m = Math.round((ang - d) * 60);
  const adjD = m >= 60 ? d + 1 : d;
  const adjM = m >= 60 ? 0 : m;
  return `${ns} ${adjD}° ${String(adjM).padStart(2, "0")}' ${ew}`;
}

function getSegmentVector(seg: any): { dx: number; dy: number; dist: number } {
  const rawDist = parseFloat(seg?.distance);
  const dist = Number.isFinite(rawDist) && rawDist > 0 ? rawDist : 0;
  const bearingStr = seg?.type === "curve" ? (seg?.chordBearing || seg?.bearing || "") : (seg?.bearing || "");
  const az = parseBearingToAzimuthServer(bearingStr);
  if (az === null || dist <= 0) return { dx: 0, dy: 0, dist: 0 };
  const rad = (az * Math.PI) / 180;
  // Convert to meters if mixed, otherwise keep lot's native unit consistent
  return {
    dx: dist * Math.sin(rad),
    dy: dist * Math.cos(rad),
    dist
  };
}

interface TraverseAudit {
  activeCount: number;
  hiddenCount: number;
  perimeter: number;
  sumDX: number;
  sumDY: number;
  closureDistance: number;
  precisionRatio: number;
  computedArea: number;
  areaMismatchRatio: number | null;
  hasDuplicateConsecutive: boolean;
  suspectFlipHint: string | null;
  missingGapBearing: string | null;
  needsVerification: boolean;
  reasons: string[];
  score: number;
}

function auditTraverseGeometry(parsedData: any): TraverseAudit {
  const allSegs = Array.isArray(parsedData?.segments) ? parsedData.segments : [];
  const active = allSegs.filter((s: any) => s && !s.isHidden && parseFloat(s.distance) > 0);
  const hiddenCount = allSegs.length - active.length;

  let meters = 0;
  let feet = 0;
  for (const s of active) {
    if (s.unit === "m") meters++;
    else feet++;
  }
  const unit: "m" | "ft" = meters >= feet ? "m" : "ft";

  let perimeter = 0;
  let sumDX = 0;
  let sumDY = 0;
  const pts: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
  let cx = 0;
  let cy = 0;
  const vecs: Array<{ dx: number; dy: number; dist: number; courseIndex: number; bearing: string }> = [];

  active.forEach((seg: any, i: number) => {
    const rawDist = parseFloat(seg.distance) || 0;
    const scale = seg.unit === unit ? 1 : (seg.unit === "m" ? 1 / 0.3048 : 0.3048);
    const v = getSegmentVector({ ...seg, distance: rawDist * scale });
    perimeter += v.dist;
    sumDX += v.dx;
    sumDY += v.dy;
    cx += v.dx;
    cy += v.dy;
    pts.push({ x: cx, y: cy });
    vecs.push({ ...v, courseIndex: i + 1, bearing: String(seg.bearing || "") });
  });

  const closureDistance = Math.sqrt(sumDX * sumDX + sumDY * sumDY);
  const precisionRatio = closureDistance > 0.001 && perimeter > 0
    ? Math.round(perimeter / closureDistance)
    : (active.length >= 3 ? 999999 : 0);

  let areaRaw = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    areaRaw += pts[i].x * pts[i + 1].y - pts[i + 1].x * pts[i].y;
  }
  const computedArea = Math.abs(areaRaw * 0.5);

  const statedArea = typeof parsedData?.statedArea === "number" && parsedData.statedArea > 0
    ? parsedData.statedArea
    : (typeof parsedData?.statedArea === "string" ? parseFloat(parsedData.statedArea.replace(/,/g, "")) : NaN);

  let areaMismatchRatio: number | null = null;
  if (Number.isFinite(statedArea) && statedArea > 0 && computedArea > 0) {
    // Compare directly, plus check sq.m <-> sq.ft or hectares if unit omitted
    const unitTag = String(parsedData?.statedAreaUnit || "").toLowerCase();
    let comparableStated = statedArea;
    if (unit === "m" && unitTag.includes("ha")) comparableStated = statedArea * 10000;
    else if (unit === "m" && (unitTag.includes("sqft") || unitTag.includes("ft"))) comparableStated = statedArea / 10.7639104;
    else if (unit === "ft" && (unitTag.includes("ac"))) comparableStated = statedArea * 43560;
    else if (unit === "ft" && (unitTag.includes("sqm") || unitTag.includes("m"))) comparableStated = statedArea * 10.7639104;

    areaMismatchRatio = Math.abs(computedArea - comparableStated) / comparableStated;
  }

  // Check duplicate consecutive courses
  let hasDuplicateConsecutive = false;
  for (let i = 1; i < active.length; i++) {
    const prev = active[i - 1];
    const curr = active[i];
    if (
      prev.bearing &&
      curr.bearing &&
      prev.bearing === curr.bearing &&
      Math.abs((parseFloat(prev.distance) || 0) - (parseFloat(curr.distance) || 0)) < 0.02
    ) {
      hasDuplicateConsecutive = true;
      break;
    }
  }

  // Check if flipping one course's N/S or E/W dramatically improves closure
  let suspectFlipHint: string | null = null;
  if (closureDistance > 1.0 && vecs.length >= 3) {
    let bestDrop = closureDistance;
    for (const v of vecs) {
      // Flip N/S -> dy flips (-2*dy), Flip E/W -> dx flips (-2*dx), Flip both -> (-2*dx, -2*dy)
      const candidates = [
        { label: "E/W", err: Math.hypot(sumDX - 2 * v.dx, sumDY) },
        { label: "N/S", err: Math.hypot(sumDX, sumDY - 2 * v.dy) },
        { label: "180° (N/S & E/W)", err: Math.hypot(sumDX - 2 * v.dx, sumDY - 2 * v.dy) }
      ];
      for (const cand of candidates) {
        if (cand.err < bestDrop && cand.err < closureDistance * 0.25 && closureDistance - cand.err > 1.5) {
          bestDrop = cand.err;
          suspectFlipHint = `Active Course #${v.courseIndex} (${v.bearing}, ${v.dist.toFixed(2)} ${unit}): flipping its ${cand.label} letters reduces closing gap from ${closureDistance.toFixed(2)} to ${cand.err.toFixed(2)} ${unit}. Check the printed quadrant letters on this line carefully.`;
        }
      }
    }
  }

  const missingGapAz = closureDistance > 0.2
    ? ((Math.atan2(-sumDX, -sumDY) * 180) / Math.PI + 360) % 360
    : null;
  const missingGapBearing = missingGapAz !== null ? formatAzimuthShort(missingGapAz) : null;

  const reasons: string[] = [];
  if (active.length < 3) {
    reasons.push(`Only ${active.length} active boundary course(s) found (a closed lot needs at least 3).`);
  }
  const tolerance = Math.max(1.25, perimeter * 0.008);
  if (active.length >= 3 && closureDistance > tolerance && precisionRatio < 200) {
    reasons.push(
      `Large traverse misclosure of ${closureDistance.toFixed(2)} ${unit} (precision 1:${precisionRatio}, closing vector ~${missingGapBearing} for ${closureDistance.toFixed(2)} ${unit}).`
    );
  }
  if (areaMismatchRatio !== null && areaMismatchRatio > 0.14 && active.length >= 3) {
    reasons.push(
      `Computed polygon area (${computedArea.toFixed(1)}) differs by ${(areaMismatchRatio * 100).toFixed(0)}% from printed stated area.`
    );
  }
  if (hasDuplicateConsecutive) {
    reasons.push("Consecutive duplicate bearing and distance detected.");
  }

  // Geometric quality score (higher = better)
  let score = 0;
  if (active.length >= 3) score += 1000;
  else score -= 500;
  score -= Math.min(closureDistance, 500) * 5;
  score += Math.min(precisionRatio, 5000) * 0.05;
  if (areaMismatchRatio !== null) score -= Math.min(areaMismatchRatio, 2) * 180;
  if (hasDuplicateConsecutive) score -= 120;

  return {
    activeCount: active.length,
    hiddenCount,
    perimeter,
    sumDX,
    sumDY,
    closureDistance,
    precisionRatio,
    computedArea,
    areaMismatchRatio,
    hasDuplicateConsecutive,
    suspectFlipHint,
    missingGapBearing,
    needsVerification: reasons.length > 0,
    reasons,
    score
  };
}

function normalizeExtractedTieLines(parsedData: any, sourceText?: string): any {
  if (!parsedData || !Array.isArray(parsedData.segments) || parsedData.segments.length === 0) {
    return parsedData;
  }

  const monumentRegex = /\b(bllm|blbm|mbm|bbm|pbm|bm|b\.l\.l\.m\.|b\.b\.m\.|m\.b\.m\.|prs[\s-]*92|mon\.?|monument|tie[\s-]*point|tie[\s-]*line|triangulation|ref(?:erence)?\s*(?:mon|point|pt))\b/i;
  const cornerOneRegex = /^(?:corner\s*|cor\.?\s*|pt\.?\s*|point\s*)?1\b|^p\.?o\.?b\.?$|point\s*(?:of\s*)?beginning/i;
  const cornerTwoRegex = /^(?:corner\s*|cor\.?\s*|pt\.?\s*|point\s*)?2\b/i;
  const zeroCornerRegex = /^(?:corner\s*|cor\.?\s*|pt\.?\s*|point\s*)?0\b/i;
  const numericCornerRegex = /^(?:corner\s*|cor\.?\s*|pt\.?\s*|point\s*)?\d+\b/i;
  const startDesc = typeof parsedData.startCoordinateDescription === "string" ? parsedData.startCoordinateDescription : "";
  const combinedSourceContext = [sourceText || "", startDesc].filter(Boolean).join(" ");

  const rawCleaned = parsedData.segments
    .filter((seg: any) => seg && typeof seg === "object")
    .map((seg: any) => {
      const cleanBearing = seg.bearing ? standardizeBearingFormat(seg.bearing) : seg.bearing;
      const cleanChord = seg.chordBearing ? standardizeBearingFormat(seg.chordBearing) : seg.chordBearing;
      const fromCorner = sanitizeCornerLabel(seg.fromCorner);
      const toCorner = sanitizeCornerLabel(seg.toCorner);
      const normalizedType = String(seg.type || "").toLowerCase().trim() === "curve" ? "curve" : "line";
      return {
        ...seg,
        type: normalizedType,
        bearing: cleanBearing,
        ...(cleanChord ? { chordBearing: cleanChord } : {}),
        ...(fromCorner ? { fromCorner } : {}),
        ...(toCorner ? { toCorner } : {})
      };
    });

  // Remove exact accidental consecutive duplicate readings (same corner pair or exact same bearing+distance)
  const deduped: any[] = [];
  for (const seg of rawCleaned) {
    const prev = deduped[deduped.length - 1];
    if (prev) {
      const sameBearing = String(prev.bearing || "").toUpperCase() === String(seg.bearing || "").toUpperCase();
      const sameDist = Math.abs((parseFloat(prev.distance) || 0) - (parseFloat(seg.distance) || 0)) < 0.015;
      const sameCorners =
        prev.fromCorner &&
        seg.fromCorner &&
        prev.toCorner &&
        seg.toCorner &&
        prev.fromCorner.toLowerCase() === seg.fromCorner.toLowerCase() &&
        prev.toCorner.toLowerCase() === seg.toCorner.toLowerCase();
      if ((sameBearing && sameDist) || (sameCorners && sameDist)) {
        continue;
      }
    }
    deduped.push(seg);
  }

  // Mark monument tie lines (single-leg or multi-leg leading up to Corner 1 / P.O.B.)
  let foundFirstActiveCorner = false;
  let segments = deduped.map((seg: any, idx: number, arr: any[]) => {
    const fromCorner = String(seg.fromCorner || "").trim();
    const toCorner = String(seg.toCorner || "").trim();
    const boundDesc = String(seg.boundDescription || "").trim();

    // Never hide an explicit Corner 1 -> Corner 2 boundary leg
    const isExplicitOneToTwo = cornerOneRegex.test(fromCorner) && cornerTwoRegex.test(toCorner);
    if (isExplicitOneToTwo) {
      foundFirstActiveCorner = true;
      return { ...seg, isHidden: false };
    }

    if (seg.isHidden === true && !foundFirstActiveCorner) {
      if (cornerOneRegex.test(toCorner)) foundFirstActiveCorner = true;
      return { ...seg, isHidden: true };
    }

    const isMonumentRef =
      monumentRegex.test(`${fromCorner} ${boundDesc}`) ||
      (monumentRegex.test(toCorner) && !cornerOneRegex.test(toCorner));
    const isZeroToOne = zeroCornerRegex.test(fromCorner) && cornerOneRegex.test(toCorner);
    const isLeadingToCornerOne =
      !foundFirstActiveCorner &&
      idx <= 1 &&
      arr.length >= 4 &&
      cornerOneRegex.test(toCorner) &&
      (!fromCorner || !numericCornerRegex.test(fromCorner) || isZeroToOne);

    const hasExplicitTextTieLine =
      idx === 0 &&
      arr.length >= 4 &&
      monumentRegex.test(combinedSourceContext) &&
      (!fromCorner || isZeroToOne || !/^1$/.test(fromCorner.replace(/[^0-9a-z]/gi, "")));

    if (isMonumentRef || isZeroToOne || isLeadingToCornerOne || hasExplicitTextTieLine) {
      if (cornerOneRegex.test(toCorner)) foundFirstActiveCorner = true;
      return { ...seg, isHidden: true };
    }

    foundFirstActiveCorner = true;
    return { ...seg, isHidden: false };
  });

  // Geometry tie-line safeguard: if segments[0] is still active, startCoordinateDescription mentions a monument,
  // and removing segments[0] collapses closure error dramatically while leaving >= 3 active courses
  if (
    segments.length >= 4 &&
    !segments[0].isHidden &&
    !(cornerOneRegex.test(String(segments[0].fromCorner || "")) && cornerTwoRegex.test(String(segments[0].toCorner || ""))) &&
    monumentRegex.test(combinedSourceContext)
  ) {
    const withZero = auditTraverseGeometry({ segments }).closureDistance;
    const withoutZero = auditTraverseGeometry({ segments: segments.slice(1) }).closureDistance;
    if (withoutZero < withZero * 0.35 && withZero - withoutZero > 2) {
      segments = segments.map((s: any, idx: number) => (idx === 0 ? { ...s, isHidden: true } : s));
    }
  }

  let normalizedArea = parsedData.statedArea;
  if (typeof normalizedArea === "string") {
    const numStr = normalizedArea.replace(/,/g, "").match(/\d+(?:\.\d+)?/)?.[0];
    normalizedArea = numStr ? parseFloat(numStr) : undefined;
  }

  return {
    ...parsedData,
    ...(normalizedArea !== undefined ? { statedArea: normalizedArea } : {}),
    segments
  };
}

function buildClosureVerificationPrompt(
  pass1Data: any,
  audit: TraverseAudit,
  refineFocus?: string
): string {
  const segList = Array.isArray(pass1Data?.segments) ? pass1Data.segments : [];
  const numbered = segList
    .map((s: any, idx: number) => {
      const role = s.isHidden ? "TIE-LINE (hidden)" : "ACTIVE";
      const corners = [s.fromCorner, s.toCorner].filter(Boolean).join(" -> ");
      return `${idx + 1}. [${role}]${corners ? ` (${corners})` : ""}: ${s.bearing || "?"} | ${s.distance} ${s.unit || "m"}`;
    })
    .join("\n");

  const anomalyLines = [
    ...audit.reasons,
    ...(audit.suspectFlipHint ? [audit.suspectFlipHint] : [])
  ]
    .map((r) => `- ${r}`)
    .join("\n");

  return `CLOSURE VERIFICATION PASS (Re-inspect the attached document carefully).

Your first extraction had traverse/geometry anomalies:
${anomalyLines}

First-pass extracted courses:
${numbered || "(none)"}
${pass1Data?.statedArea ? `Printed Stated Area: ${pass1Data.statedArea}` : ""}
${refineFocus ? `User Target Focus: ${sanitizePromptField(refineFocus, 200)}` : ""}

RE-CHECK EVERY DETAIL IN THE IMAGE(S):
1. QUADRANTS (N/S & E/W): Re-read N vs S and E vs W on every course—especially serif/blurry letters or any course flagged above. Only change a letter if the pixels in the image actually support it.
2. DIGITS & DECIMALS: Re-verify ambiguous digits (1 vs 7, 3 vs 8, 5 vs 6, 0 vs 9) and decimal points in degrees, minutes, seconds, and distances.
3. NO NEIGHBORING LOTS: Ensure none of the courses came from an adjacent lot, road lot, or neighboring parcel on a survey plan. Extract ONLY the single subject lot.
4. MISSING OR DUPLICATED LINES: Check bottom/top of page breaks, multi-column bearing tables, and corner sequence (1 -> 2 -> 3 ... -> 1) for any skipped or repeated line.
5. BLLM / MONUMENT TIE-LINE: Keep any connecting course from BLLM/BLBM/MBM/BBM/Mon. to Corner 1 as "isHidden": true, and keep perimeter Corner 1 -> 2 -> ... -> 1 as "isHidden": false.

Return ONLY the complete corrected JSON object matching the schema.`;
}

app.post("/api/parse-document", async (req, res) => {
  try {
    const { base64Data, mimeType, files, refineFocus, learningContext } = req.body;

    const fileParts: any[] = [];
    if (files && Array.isArray(files)) {
      files.forEach((file: any) => {
        if (file.base64Data && file.mimeType) {
          const cleanBase = file.base64Data.replace(/^data:[^;]+;base64,/, "");
          fileParts.push({
            inlineData: {
              mimeType: file.mimeType,
              data: cleanBase
            }
          });
        }
      });
    } else if (base64Data && mimeType) {
      const cleanBase = base64Data.replace(/^data:[^;]+;base64,/, "");
      fileParts.push({
        inlineData: {
          mimeType,
          data: cleanBase
        }
      });
    }

    if (fileParts.length === 0) {
      res.status(400).json({ error: "Missing document file data (neither base64Data nor files array found)." });
      return;
    }

    const ai = getGeminiClient();

    let textPrompt = `Strict forensic land-title (TCT) & survey-plan OCR extractor. Inspect ONLY the attached image(s) in page order.

RULES:
1. ZERO FABRICATION (CRITICAL): First confirm the image(s) visibly show printed survey bearings/azimuths and distances. If blank, mostly solid white/black, illegible blur, or lacking survey measurements, set "hasSurveyData": false and "segments": [] immediately. NEVER invent or guess lines.
2. TIE-LINE vs PERIMETER: If a reference monument tie-line is present (from BLLM, BLBM, MBM, BBM, PBM, BM, PRS92, or Mon. to Corner 1 / P.O.B.), output it FIRST with "isHidden": true (including multi-leg monument ties) so Corner 1 -> Corner 2 is the first active perimeter line ("isHidden": false). Keep "fromCorner" and "toCorner" short printed labels ONLY (e.g. "BLLM 1", "1", "2"). Stop once the loop closes back to Corner 1 / P.O.B.
3. SINGLE SUBJECT LOT ONLY (SURVEY PLANS): On subdivision plans or multi-lot drawings, extract ONLY the single target parcel's perimeter bearing/distance table or perimeter edge labels in sequential corner order (1 -> 2 -> 3 ... -> 1). NEVER mix bearings or distances from neighboring lots or road lots into "segments"—place adjoining lot/road names ONLY in "boundaryNotes".
4. VERBATIM DIGITS & COMPASS LETTERS: Carefully distinguish N vs S, E vs W, 1 vs 7, 3 vs 8, 5 vs 6, 0 vs 9. Keep decimals and trailing digits exact (e.g. "12.50" exact, "Lot 16" exact). Convert "Due North/East/South/West" accurately. Standardize quadrant bearings as N/S DD° MM' SS" E/W and unit as 'm' or 'ft'. Do not repeat the same course twice across page overlaps.
5. BOUNDARY NOTES: Extract "Bounded on the..." clauses or adjoining lot/road names into "boundaryNotes" with fromPoint, toPoint, adjoiningProperty, direction, and text ("Pt. <from> - <to> by <feature>").`;

    if (refineFocus && typeof refineFocus === "string" && refineFocus.trim()) {
      textPrompt += `\n\nTARGET LOT / REFINEMENT FOCUS: ${sanitizePromptField(refineFocus, 240)}`;
    }

    textPrompt += buildAdaptiveLearningInstruction(learningContext);
    textPrompt += `\n\nReturn ONLY a valid JSON object matching the schema.`;

    const pass1Response = await generateContentWithRetry(ai, {
      model: "gemini-4-hydrogen",
      contents: { parts: [...fileParts, { text: textPrompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: extractionSchema,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
      },
      timeoutMs: 28000
    });

    let rawPass1: any = {};
    try {
      rawPass1 = JSON.parse(pass1Response.text || "{}");
    } catch {
      rawPass1 = {};
    }

    if (rawPass1?.hasSurveyData === false && (!Array.isArray(rawPass1.segments) || rawPass1.segments.length === 0)) {
      res.json({ success: true, data: { segments: [], boundaryNotes: [] } });
      return;
    }

    let bestData = normalizeExtractedTieLines(rawPass1);
    let bestAudit = auditTraverseGeometry(bestData);
    let passes = 1;
    let recheckAttempted = false;

    // Pass 2: Conditional Closure-Guided Re-Verification when Pass 1 has closure, area, or corner anomalies
    if (Array.isArray(bestData?.segments) && bestData.segments.length > 0 && bestAudit.needsVerification) {
      recheckAttempted = true;
      console.log(`[OCR Audit] Pass 1 flagged anomalies (${bestAudit.reasons.join(" | ")}). Running Pass 2 closure verification...`);
      try {
        const verifyPrompt = buildClosureVerificationPrompt(bestData, bestAudit, refineFocus);
        const pass2Response = await generateContentWithRetry(ai, {
          model: "gemini-4-hydrogen",
          contents: { parts: [...fileParts, { text: verifyPrompt }] },
          config: {
            responseMimeType: "application/json",
            responseSchema: extractionSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM }
          },
          timeoutMs: 32000
        }, 0);

        let rawPass2: any = {};
        try {
          rawPass2 = JSON.parse(pass2Response.text || "{}");
        } catch {
          rawPass2 = {};
        }

        if (rawPass2 && Array.isArray(rawPass2.segments) && rawPass2.segments.length > 0 && rawPass2.hasSurveyData !== false) {
          const normalizedPass2 = normalizeExtractedTieLines(rawPass2);
          const auditPass2 = auditTraverseGeometry(normalizedPass2);
          passes = 2;
          console.log(
            `[OCR Audit] Pass 1 score=${bestAudit.score.toFixed(1)} (closure=${bestAudit.closureDistance.toFixed(2)}, active=${bestAudit.activeCount}) vs Pass 2 score=${auditPass2.score.toFixed(1)} (closure=${auditPass2.closureDistance.toFixed(2)}, active=${auditPass2.activeCount})`
          );
          if (auditPass2.score >= bestAudit.score) {
            bestData = normalizedPass2;
            bestAudit = auditPass2;
          }
        }
      } catch (verifyErr: any) {
        console.warn("[OCR Audit] Pass 2 closure verification skipped due to error:", verifyErr?.message || verifyErr);
      }
    }

    const verification = {
      passes,
      recheckAttempted,
      closureDistance: Number(bestAudit.closureDistance.toFixed(3)),
      precisionRatio: bestAudit.precisionRatio,
      activeCount: bestAudit.activeCount,
      hiddenTieCount: bestAudit.hiddenCount,
      passedClosure: !bestAudit.needsVerification,
      notes: bestAudit.reasons
    };

    res.json({ success: true, data: { ...bestData, verification } });
  } catch (error: any) {
    console.error("Error in /api/parse-document:", error);
    res.status(500).json({ success: false, error: formatGeminiError(error) });
  }
});

// API endpoint to extract raw deed notes/text from document images
app.post("/api/extract-deed-text", async (req, res) => {
  try {
    const { base64Data, mimeType, files, learningContext } = req.body;
    const parts: any[] = [];

    if (files && Array.isArray(files)) {
      files.forEach((file: any) => {
        if (file.base64Data && file.mimeType) {
          const cleanBase = file.base64Data.replace(/^data:[^;]+;base64,/, "");
          parts.push({
            inlineData: {
              mimeType: file.mimeType,
              data: cleanBase
            }
          });
        }
      });
    } else if (base64Data && mimeType) {
      const cleanBase = base64Data.replace(/^data:[^;]+;base64,/, "");
      parts.push({
        inlineData: {
          mimeType,
          data: cleanBase
        }
      });
    }

    if (parts.length === 0) {
      res.status(400).json({ error: "Missing document file data (neither base64Data nor files array found)." });
      return;
    }

    const ai = getGeminiClient();

    const textPrompt = `Transcribe ONLY what is visibly printed in the attached image(s) for this single request.

Rules:
1. If the image is blank or contains no readable land title/survey text, output ONLY the exact token EMPTY_DOCUMENT. NEVER invent lines or words.
2. Order multi-page courses sequentially by corner numbers (tie line from BLLM/monument -> Corner 1 -> 2 -> 3...) without duplicating overlapping lines across pages or mixing neighboring lots.
3. Output ONLY the technical description for the subject lot (tie-line, perimeter bearings/distances, stated area, and "Bounded on the..." notes).
4. Verify every character verbatim (N vs S, E vs W, 1 vs 7, 3 vs 8, 5 vs 6, decimals exact, and full lot numbers like "Lot 16"). No conversational filler.${buildAdaptiveLearningInstruction(learningContext)}`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-4-hydrogen",
      contents: { parts: [...parts, { text: textPrompt }] },
      config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
      timeoutMs: 28000
    });

    let extractedText = (response.text || "").trim();
    if (/^EMPTY_DOCUMENT$/i.test(extractedText)) {
      res.json({ success: true, text: "" });
      return;
    }

    res.json({ success: true, text: extractedText });
  } catch (error: any) {
    console.error("Error in /api/extract-deed-text:", error);
    res.status(500).json({ success: false, error: formatGeminiError(error) });
  }
});

// API endpoint to parse lot boundaries from a legal deed description
app.post("/api/parse-deed", async (req, res) => {
  try {
    const { textDescription, refineFocus, learningContext } = req.body;
    if (!textDescription || typeof textDescription !== "string") {
       res.status(400).json({ error: "Missing textDescription inside request body." });
       return;
    }

    const ai = getGeminiClient();

    let deedPrompt = `Strict geodetic transcriber. Extract ONLY the metes and bounds courses for the single subject lot explicitly written below.

Deed/Description:
"""
${textDescription}
"""

RULES:
1. NEVER INVENT LINES OR POINTS: Extract ONLY courses explicitly written above. Never synthesize a missing closing line or extra corner point. Set "fromCorner" and "toCorner" verbatim. Stop when returning to Point of Beginning.
2. TIE-LINES: Reference monument tie-line (e.g. from BLLM, BLBM, MBM, BBM, Mon. to Corner 1 / P.O.B.) ALWAYS gets "isHidden": true so it stays hidden; lot perimeter courses (Corner 1 -> 2 -> ... -> 1) get "isHidden": false.
3. EXACT VALUES: Standardize bearings to "N 72° 15' 00\\" E" style while keeping every digit and decimal verbatim, and unit as 'm' or 'ft'. Convert "Due North/East/South/West" accurately.
4. BOUNDARY NOTES: Extract "Bounded on the..." clauses into "boundaryNotes" with "fromPoint", "toPoint", "adjoiningProperty", optional "direction", and "text" ("Pt. 1 - 4 by Lot 6").`;

    if (refineFocus && typeof refineFocus === "string" && refineFocus.trim()) {
      deedPrompt += `\n\nTARGET LOT / REFINEMENT CONTEXT: ${sanitizePromptField(refineFocus, 240)}`;
    }

    deedPrompt += buildAdaptiveLearningInstruction(learningContext);
    deedPrompt += `\nReturn ONLY a valid JSON object matching the schema.`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-4-hydrogen",
      contents: deedPrompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: extractionSchema,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
      },
      timeoutMs: 25000
    });

    let parsedData: any = {};
    try {
      parsedData = JSON.parse(response.text || "{}");
    } catch {
      parsedData = {};
    }

    const normalized = normalizeExtractedTieLines(parsedData, textDescription);
    const audit = auditTraverseGeometry(normalized);

    res.json({
      success: true,
      data: {
        ...normalized,
        verification: {
          passes: 1,
          recheckAttempted: false,
          closureDistance: Number(audit.closureDistance.toFixed(3)),
          precisionRatio: audit.precisionRatio,
          activeCount: audit.activeCount,
          hiddenTieCount: audit.hiddenCount,
          passedClosure: !audit.needsVerification,
          notes: audit.reasons
        }
      }
    });
  } catch (error: any) {
    console.error("Error in /api/parse-deed:", error);
    res.status(500).json({ success: false, error: formatGeminiError(error) });
  }
});

// Server-side Geocoding Proxy (bypasses browser CORS restrictions per Google Maps platform guidelines)
app.get("/api/geocode", async (req, res) => {
  try {
    const address = req.query.address as string;
    if (!address || !address.trim()) {
      return res.status(400).json({ status: 'INVALID_REQUEST', error_message: 'Missing address query parameter.' });
    }
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    if (!apiKey) {
      return res.status(500).json({ status: 'REQUEST_DENIED', error_message: 'Google Maps API key is not configured.' });
    }
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address.trim())}&key=${apiKey}`;
    const gRes = await fetch(url);
    const data = await gRes.json();
    return res.json(data);
  } catch (error: any) {
    console.error("Error in /api/geocode:", error);
    return res.status(500).json({ status: 'ERROR', error_message: error?.message || 'Geocoding failed.' });
  }
});

// Serve static assets and handle routing
async function initServer() {
  // Capture unhandled API routes before Vite handles them
  app.use('/api', (req, res) => {
    res.status(404).json({ success: false, error: `API route not found: ${req.method} ${req.url}` });
  });

  if (process.env.NODE_ENV !== "production") {
    console.log("Starting in development mode with Vite HMR middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting in production mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

initServer().catch((err) => {
  console.error("Critical server startup crash:", err);
  process.exit(1);
});
