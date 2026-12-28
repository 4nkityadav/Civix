import {
  COMPLAINT_CATEGORIES,
  type ComplaintCategoryId,
} from '../validators/citizen.validator.js';

export interface CategorySuggestion {
  category: ComplaintCategoryId;
  label: string;
  confidence: 'high' | 'medium' | 'low';
  score: number;
  matchedTerms: string[];
}

interface RuleSet {
  category: ComplaintCategoryId;
  phrases: Array<[string, number]>;
  keywords: Array<[string, number]>;
}

const RULES: RuleSet[] = [
  {
    category: 'road_damage',
    phrases: [
      ['road broken', 4],
      ['broken road', 4],
      ['damaged road', 4],
      ['deep pothole', 5],
      ['road crack', 4],
      ['speed breaker', 3],
      ['broken footpath', 4],
      ['damaged footpath', 4],
    ],
    keywords: [
      ['pothole', 5],
      ['potholes', 5],
      ['gaddha', 5],
      ['gadha', 5],
      ['sadak', 3],
      ['road', 3],
      ['asphalt', 4],
      ['tarmac', 4],
      ['pavement', 3],
      ['footpath', 3],
      ['sidewalk', 3],
      ['crack', 3],
      ['cracks', 3],
      ['crater', 4],
      ['highway', 2],
      ['divider', 2],
      ['manhole', 2],
    ],
  },
  {
    category: 'garbage_sanitation',
    phrases: [
      ['garbage pile', 5],
      ['overflowing bin', 5],
      ['overflowing dustbin', 5],
      ['open dumping', 5],
      ['waste collection', 4],
      ['bad smell', 3],
      ['dead animal', 4],
    ],
    keywords: [
      ['garbage', 5],
      ['trash', 5],
      ['waste', 4],
      ['rubbish', 4],
      ['litter', 4],
      ['dustbin', 5],
      ['bin', 3],
      ['dump', 4],
      ['dumping', 4],
      ['kachra', 5],
      ['kuda', 5],
      ['safai', 4],
      ['sweeping', 3],
      ['sanitation', 4],
      ['smell', 2],
      ['foul', 2],
      ['plastic', 2],
    ],
  },
  {
    category: 'water_leakage',
    phrases: [
      ['water leak', 5],
      ['water leakage', 5],
      ['pipe burst', 5],
      ['burst pipe', 5],
      ['broken pipe', 5],
      ['no water', 4],
      ['water supply', 4],
      ['dirty water', 4],
      ['contaminated water', 4],
    ],
    keywords: [
      ['water', 2],
      ['leak', 4],
      ['leaking', 4],
      ['leakage', 5],
      ['pipe', 4],
      ['pipeline', 4],
      ['tap', 3],
      ['paani', 4],
      ['pani', 4],
      ['tanker', 3],
      ['borewell', 3],
      ['handpump', 3],
      ['supply', 2],
      ['valve', 3],
    ],
  },
  {
    category: 'drainage_sewage',
    phrases: [
      ['blocked drain', 5],
      ['clogged drain', 5],
      ['open drain', 5],
      ['sewer overflow', 5],
      ['sewage overflow', 5],
      ['water logging', 5],
      ['standing water', 4],
      ['storm water', 4],
    ],
    keywords: [
      ['drain', 5],
      ['drains', 5],
      ['drainage', 5],
      ['sewer', 5],
      ['sewage', 5],
      ['gutter', 5],
      ['naali', 5],
      ['nali', 5],
      ['nala', 5],
      ['waterlogging', 5],
      ['flooded', 4],
      ['flooding', 4],
      ['stagnant', 3],
      ['manhole', 3],
      ['overflow', 3],
    ],
  },
  {
    category: 'streetlight_electricity',
    phrases: [
      ['street light', 5],
      ['light not working', 5],
      ['lamp post', 4],
      ['power cut', 4],
      ['hanging wire', 5],
      ['loose wire', 5],
      ['broken pole', 4],
    ],
    keywords: [
      ['streetlight', 5],
      ['streetlights', 5],
      ['light', 3],
      ['lights', 3],
      ['lamp', 4],
      ['bulb', 4],
      ['led', 3],
      ['dark', 2],
      ['darkness', 3],
      ['electricity', 5],
      ['electric', 4],
      ['wire', 4],
      ['wires', 4],
      ['cable', 3],
      ['pole', 3],
      ['transformer', 5],
      ['bijli', 5],
      ['sparking', 4],
      ['flickering', 4],
    ],
  },
];

const LABEL_MAP = new Map<ComplaintCategoryId, string>(
  COMPLAINT_CATEGORIES.map((c) => [c.id, c.label]),
);

/**
 * Transparent, explainable weighted keyword/phrase classifier for citizen
 * complaints. Returns the top category plus exact matched terms from the text.
 */
export function suggestComplaintCategory(
  title: string,
  description: string,
): CategorySuggestion {
  const combined = `${title} ${description}`.toLowerCase().trim();
  const tokens = new Set(combined.match(/[a-z0-9]+/g) ?? []);

  let bestCategory: ComplaintCategoryId = 'other';
  let bestScore = 0;
  let bestTerms: string[] = [];

  for (const rule of RULES) {
    let score = 0;
    const matched: string[] = [];

    for (const [phrase, weight] of rule.phrases) {
      if (combined.includes(phrase)) {
        score += weight;
        matched.push(phrase);
      }
    }

    for (const [keyword, weight] of rule.keywords) {
      if (tokens.has(keyword)) {
        score += weight;
        if (!matched.some((m) => m.includes(keyword))) {
          matched.push(keyword);
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestCategory = rule.category;
      bestTerms = matched;
    }
  }

  const confidence: 'high' | 'medium' | 'low' =
    bestScore >= 7 ? 'high' : bestScore >= 3 ? 'medium' : 'low';

  if (bestScore < 2) {
    bestCategory = 'other';
    bestTerms = [];
  }

  return {
    category: bestCategory,
    label: LABEL_MAP.get(bestCategory) ?? 'Other / needs manual review',
    confidence,
    score: bestScore,
    matchedTerms: bestTerms.slice(0, 4),
  };
}
