import type { ComplaintPriority } from '../validators/authority.validator.js';
import type { ComplaintCategoryId } from '../validators/citizen.validator.js';

export interface CaseAdvice {
  suggestedPriority: ComplaintPriority;
  reasons: string[];
  brief: {
    issue: string;
    locationText: string;
    ageDays: number;
    recommendedStep: string;
  };
}

export interface DuplicateCandidateInput {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategoryId;
  status: string;
  distanceMeters: number;
  createdAt: string;
}

export interface DuplicateHint {
  id: string;
  title: string;
  status: string;
  category: ComplaintCategoryId;
  distanceMeters: number;
  similarityPercent: number;
  reasons: string[];
  createdAt: string;
}

const URGENT_TERMS: Array<[string, string]> = [
  ['transformer blast', 'Reports a transformer blast safety risk'],
  ['blast', 'Mentions a blast or explosion hazard'],
  ['sparking', 'Mentions live electrical sparking'],
  ['hanging wire', 'Mentions exposed or hanging wires'],
  ['loose wire', 'Mentions loose electrical wiring'],
  ['open manhole', 'Mentions an open manhole hazard'],
  ['pipe burst', 'Mentions a burst water main/pipe'],
  ['burst pipe', 'Mentions a burst water main/pipe'],
  ['flooded', 'Mentions flooding or severe waterlogging'],
  ['waterlogging', 'Mentions street waterlogging'],
  ['dead animal', 'Mentions a sanitation health hazard'],
  ['fire', 'Mentions fire hazard'],
];

const MEDIUM_TERMS: Array<[string, string]> = [
  ['deep pothole', 'Reports a deep pothole affecting road safety'],
  ['sewer overflow', 'Reports sewage overflow'],
  ['dirty water', 'Mentions contaminated or dirty water supply'],
  ['no water', 'Reports water supply outage'],
  ['dark', 'Mentions poor lighting / dark street'],
];

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'near',
  'with',
  'from',
  'this',
  'that',
  'have',
  'been',
  'very',
  'not',
  'our',
  'are',
  'was',
  'has',
  'on',
  'in',
  'at',
  'to',
  'of',
  'by',
  'is',
  'it',
]);

function tokenize(text: string): Set<string> {
  const words = text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  return new Set(words.filter((w) => !STOP_WORDS.has(w)));
}

/**
 * Transparent rule-based case brief & priority suggestion for officers.
 * Never fabricates facts or claims verification — summarizes citizen input only.
 */
export function buildCaseAdvice(params: {
  title: string;
  description: string;
  formattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  createdAt: string;
}): CaseAdvice {
  const combined = `${params.title} ${params.description}`.toLowerCase();
  const ageMs = Math.max(0, Date.now() - new Date(params.createdAt).getTime());
  const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
  const reasons: string[] = [];

  let score = 0;

  for (const [term, reason] of URGENT_TERMS) {
    if (combined.includes(term)) {
      score += 3;
      if (!reasons.includes(reason)) reasons.push(reason);
    }
  }

  for (const [term, reason] of MEDIUM_TERMS) {
    if (combined.includes(term)) {
      score += 1;
      if (!reasons.includes(reason)) reasons.push(reason);
    }
  }

  if (params.status !== 'resolved' && params.status !== 'rejected') {
    if (ageDays >= 7) {
      score += 3;
      reasons.push(`Unresolved for ${ageDays} days`);
    } else if (ageDays >= 3) {
      score += 1;
      reasons.push(`Pending for ${ageDays} days`);
    }
  }

  const suggestedPriority: ComplaintPriority =
    score >= 3 ? 'high' : score >= 1 ? 'normal' : 'low';

  if (reasons.length === 0) {
    reasons.push('Standard civic report with no urgent safety keywords');
  }

  const locationText =
    params.formattedAddress ??
    (params.latitude !== null && params.longitude !== null
      ? `${params.latitude.toFixed(5)}, ${params.longitude.toFixed(5)}`
      : 'Exact location not attached');

  const recommendedStep =
    params.status === 'submitted'
      ? 'Verify details and move status to Under Review.'
      : params.status === 'under_review'
        ? 'Assign a field team and share a short progress note.'
        : params.status === 'assigned'
          ? 'Mark In Progress once work starts on site.'
          : params.status === 'in_progress'
            ? 'Upload after-work proof photo before marking Resolved.'
            : params.status === 'resolved'
              ? 'Case closed — no action needed unless reopened.'
              : 'Review notes and decide the next status.';

  return {
    suggestedPriority,
    reasons: reasons.slice(0, 4),
    brief: {
      issue: params.title,
      locationText,
      ageDays,
      recommendedStep,
    },
  };
}

/**
 * Finds possible duplicate reports using geographic proximity + category match
 * + simple word overlap. Always presented for human officer review only.
 */
export function rankDuplicateHints(
  source: {
    title: string;
    description: string;
    category: ComplaintCategoryId;
  },
  candidates: DuplicateCandidateInput[],
): DuplicateHint[] {
  const sourceTokens = tokenize(`${source.title} ${source.description}`);
  const hints: DuplicateHint[] = [];

  for (const cand of candidates) {
    const candTokens = tokenize(`${cand.title} ${cand.description}`);
    let overlap = 0;
    for (const token of sourceTokens) {
      if (candTokens.has(token)) overlap += 1;
    }
    const union = new Set([...sourceTokens, ...candTokens]).size || 1;
    const jaccard = overlap / union;
    const similarityPercent = Math.round(jaccard * 100);
    const sameCategory = cand.category === source.category;

    if (!sameCategory && similarityPercent < 25) continue;

    const reasons: string[] = [`${Math.round(cand.distanceMeters)} m away`];
    if (sameCategory) reasons.push('Same category');
    if (similarityPercent >= 20) {
      reasons.push(`${similarityPercent}% similar wording`);
    }

    hints.push({
      id: cand.id,
      title: cand.title,
      status: cand.status,
      category: cand.category,
      distanceMeters: Math.round(cand.distanceMeters),
      similarityPercent,
      reasons,
      createdAt: cand.createdAt,
    });
  }

  return hints
    .sort(
      (a, b) =>
        b.similarityPercent - a.similarityPercent ||
        a.distanceMeters - b.distanceMeters,
    )
    .slice(0, 5);
}
