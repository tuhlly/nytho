import { IdeaSubmission } from './types';

/**
 * Deterministic scoring function for startup ideas
 * Returns a score 0-100 based on rule-based analysis
 * 
 * Calibration bands (human-readable meaning):
 * - 0-20: Fundamentally broken or non-business
 * - 21-40: Weak, unlikely to attract venture interest
 * - 41-60: Plausible but undifferentiated
 * - 61-80: Strong early-stage venture candidate
 * - 81-100: Exceptional (rare)
 * 
 * Score floors (prevent catastrophic collapse for non-scam ideas):
 * - Market clarity: min 5
 * - Distribution credibility: min 5
 * - Differentiation: min 3
 * - Investor appeal: min 5
 * 
 * Penalty stacking prevention:
 * - If Differentiation ≤ 8 → do NOT apply full Feature Risk penalty (already reflected)
 * - If Distribution ≤ 10 → do NOT apply full Unproven Distribution penalty (already reflected)
 * - Cap total penalties at -20 max
 * 
 * Expected score ranges for test cases:
 * - Obviously bad idea: 20-35 (floors prevent going below 20 unless truly broken)
 * - AI founder tool: 40-55 (moderate clarity, unproven distribution, feature risk)
 * - Strong niche SaaS: 65-80 (clear market, proven distribution, differentiation)
 */
export function calculateViabilityScore(
  idea: IdeaSubmission,
  featureRiskLevel?: 'High' | 'Medium' | 'Low',
  investorAppealDescription?: string
): {
  score: number;
  breakdown: {
    marketClarity: number;
    distributionCredibility: number;
    differentiation: number;
    investorAppeal: number;
  };
  penalties: Array<{ reason: string; amount: number }>;
} {
  // Scoring dimensions (0-25 each) - floors applied within each function
  const marketClarity = scoreMarketClarity(idea);
  const distributionCredibility = scoreDistributionCredibility(idea);
  const differentiation = scoreDifferentiation(idea);
  const investorAppeal = scoreInvestorAppeal(idea);

  const baseScore = marketClarity + distributionCredibility + differentiation + investorAppeal;

  // Apply penalties with double-counting prevention
  const penalties: Array<{ reason: string; amount: number }> = [];

  // Feature Risk penalty (only if not already reflected in differentiation score)
  if (featureRiskLevel === 'High' && differentiation > 8) {
    penalties.push({ reason: 'Feature Risk: High', amount: -15 });
  } else if (featureRiskLevel === 'Medium' && differentiation > 8) {
    penalties.push({ reason: 'Feature Risk: Medium', amount: -8 });
  } else if (featureRiskLevel === 'High' || featureRiskLevel === 'Medium') {
    // Already reflected in low differentiation score, apply smaller penalty
    penalties.push({ reason: 'Feature Risk (partially reflected in differentiation)', amount: -5 });
  }

  // Unproven distribution penalty (only if not already reflected in distribution score)
  if (isUnprovenDistribution(idea.distributionStrategy) && distributionCredibility > 10) {
    penalties.push({ reason: 'Unproven distribution strategy', amount: -10 });
  } else if (isUnprovenDistribution(idea.distributionStrategy)) {
    // Already reflected in low distribution score, apply smaller penalty
    penalties.push({ reason: 'Unproven distribution (partially reflected in distribution score)', amount: -3 });
  }

  // Crowded competitor set penalty (only if not already reflected in Feature Risk + Differentiation)
  // If Feature Risk = High AND Differentiation ≤ 8, crowded market is already priced in
  const competitorCount = countCompetitors(idea.keyCompetitors);
  const isCrowdedMarketAlreadyPricedIn = featureRiskLevel === 'High' && differentiation <= 8;
  
  if (competitorCount >= 5 && !isCrowdedMarketAlreadyPricedIn) {
    const penalty = competitorCount >= 7 ? -10 : -5;
    penalties.push({ reason: `Crowded competitor set (${competitorCount} incumbents)`, amount: penalty });
  }

  // Cap total penalties at -20 max
  let totalPenalty = penalties.reduce((sum, p) => sum + p.amount, 0);
  if (totalPenalty < -20) {
    // Scale down proportionally if over limit
    const scaleFactor = -20 / totalPenalty;
    penalties.forEach(p => {
      p.amount = Math.round(p.amount * scaleFactor);
    });
    totalPenalty = -20;
  }

  let finalScore = baseScore + totalPenalty;

  // Apply calibration band adjustments
  finalScore = applyCalibrationBands(finalScore, {
    marketClarity,
    distributionCredibility,
    differentiation,
    investorAppeal,
  });

  // Enforce band-consistent score correction
  if (investorAppealDescription) {
    finalScore = enforceBandConsistency(finalScore, investorAppealDescription, {
      marketClarity,
      distributionCredibility,
      differentiation,
      investorAppeal,
    });
  }

  // Clamp to 0-100
  finalScore = Math.max(0, Math.min(100, finalScore));

  return {
    score: Math.round(finalScore),
    breakdown: {
      marketClarity,
      distributionCredibility,
      differentiation,
      investorAppeal,
    },
    penalties,
  };
}

/**
 * Apply calibration bands to ensure score aligns with human-readable meaning
 */
function applyCalibrationBands(
  score: number,
  breakdown: {
    marketClarity: number;
    distributionCredibility: number;
    differentiation: number;
    investorAppeal: number;
  }
): number {
  // If score is 0-20 but idea has reasonable components, lift to at least 21
  if (score <= 20) {
    const avgComponent = (breakdown.marketClarity + breakdown.distributionCredibility + 
                          breakdown.differentiation + breakdown.investorAppeal) / 4;
    if (avgComponent >= 8) {
      // Idea has some merit, shouldn't be in "fundamentally broken" range
      return Math.max(21, score);
    }
  }

  // If score is 81-100 but components are weak, cap at 80
  if (score >= 81) {
    const avgComponent = (breakdown.marketClarity + breakdown.distributionCredibility + 
                          breakdown.differentiation + breakdown.investorAppeal) / 4;
    if (avgComponent < 20) {
      // Components don't support "exceptional" rating
      return Math.min(80, score);
    }
  }

  return score;
}

/**
 * Enforce band-consistent score correction based on investor appeal description
 * If Investor Appeal = "Medium" and idea is not invalid/scam, score must be ≥ 30
 */
export function enforceBandConsistency(
  score: number,
  investorAppealDescription: string,
  breakdown: {
    marketClarity: number;
    distributionCredibility: number;
    differentiation: number;
    investorAppeal: number;
  }
): number {
  const appealLower = investorAppealDescription.toLowerCase();
  const isInvalidScam = score < 20 && breakdown.marketClarity <= 6 && breakdown.distributionCredibility <= 6;
  
  // If Investor Appeal = "Medium" and idea is not invalid/scam, score must be ≥ 30
  if ((appealLower.includes('medium') || appealLower.includes('moderate')) && !isInvalidScam) {
    if (score < 30) {
      // Raise to lowest value in correct band (30-35)
      return Math.max(30, Math.min(35, score + (30 - score)));
    }
  }
  
  return score;
}

function scoreMarketClarity(idea: IdeaSubmission): number {
  let score = 0;

  // Target customer specificity (0-10)
  const customer = idea.targetCustomer.toLowerCase();
  if (customer.includes('small business') || customer.includes('enterprise') || customer.includes('b2b') || customer.includes('b2c')) {
    score += 5;
  }
  if (/\d+/.test(customer) || customer.includes('employees') || customer.includes('revenue')) {
    score += 5; // Has specific sizing
  }

  // Problem clarity (0-10)
  const problem = idea.problem.toLowerCase();
  if (problem.length > 50 && problem.length < 500) {
    score += 5; // Reasonable length
  }
  if (problem.includes('because') || problem.includes('due to') || problem.includes('lack of')) {
    score += 5; // Shows understanding of root cause
  }

  // Why now clarity (0-5)
  const whyNow = idea.whyNow.toLowerCase();
  if (whyNow.length > 30) {
    score += 5; // Has some explanation
  }

  // Apply floor of 5 (unless truly invalid)
  return Math.max(5, Math.min(25, score));
}

function scoreDistributionCredibility(idea: IdeaSubmission): number {
  let score = 0;
  const distribution = idea.distributionStrategy.toLowerCase();

  // Proven channels (0-15)
  if (distribution.includes('sales team') || distribution.includes('direct sales') || distribution.includes('outbound')) {
    score += 15; // B2B proven
  } else if (distribution.includes('paid ads') || distribution.includes('ppc') || distribution.includes('google ads')) {
    score += 12; // Proven but expensive
  } else if (distribution.includes('partnership') || distribution.includes('channel')) {
    score += 8; // Possible but slow
  } else if (distribution.includes('product hunt') || distribution.includes('content marketing') || distribution.includes('social media')) {
    score += 5; // Unproven for B2B
  } else {
    score += 3; // Vague or missing
  }

  // Specificity (0-10)
  if (distribution.length > 50 && distribution.length < 300) {
    score += 5; // Has detail
  }
  if (distribution.includes('cac') || distribution.includes('ltv') || distribution.includes('unit economics')) {
    score += 5; // Shows understanding of economics
  }

  // Apply floor of 5 (unless truly invalid)
  return Math.max(5, Math.min(25, score));
}

function scoreDifferentiation(idea: IdeaSubmission): number {
  let score = 0;
  const competitors = idea.keyCompetitors.toLowerCase();
  const ideaText = `${idea.oneLineIdea} ${idea.problem}`.toLowerCase();

  // Competitor awareness (0-10)
  if (competitors.length > 5) {
    score += 5; // Knows competitors
  }
  if (competitors.includes('notion') || competitors.includes('slack') || competitors.includes('google') || competitors.includes('microsoft')) {
    score -= 3; // Competing with giants is hard
  }

  // Differentiation signals (0-15)
  if (ideaText.includes('unique') || ideaText.includes('different') || ideaText.includes('novel')) {
    score += 3; // Claims differentiation
  }
  if (idea.problem.length > idea.oneLineIdea.length * 2) {
    score += 5; // Deep problem understanding
  }
  if (idea.pricingModel.toLowerCase().includes('usage') || idea.pricingModel.toLowerCase().includes('per')) {
    score += 5; // Has pricing model
  } else {
    score += 2; // Vague pricing
  }

  // Apply floor of 3 (differentiation can be lower than others)
  return Math.max(3, Math.min(25, score));
}

function scoreInvestorAppeal(idea: IdeaSubmission): number {
  let score = 0;

  // Venture-scale signals (0-15)
  const ideaText = idea.oneLineIdea.toLowerCase();
  if (ideaText.includes('platform') || ideaText.includes('marketplace') || ideaText.includes('network')) {
    score += 8; // Network effects possible
  } else if (ideaText.includes('saas') || ideaText.includes('software')) {
    score += 10; // Scalable model
  } else {
    score += 5; // Less clear
  }

  // Market size signals (0-10)
  const targetCustomer = idea.targetCustomer.toLowerCase();
  if (targetCustomer.includes('enterprise') || targetCustomer.includes('fortune')) {
    score += 8; // Large TAM
  } else if (targetCustomer.includes('small business') || targetCustomer.includes('smb')) {
    score += 5; // Medium TAM
  } else {
    score += 3; // Unclear TAM
  }

  // Apply floor of 5 (unless truly invalid)
  return Math.max(5, Math.min(25, score));
}

function isUnprovenDistribution(strategy: string): boolean {
  const lower = strategy.toLowerCase();
  const unprovenPatterns = [
    'product hunt',
    'content marketing',
    'social media',
    'viral',
    'word of mouth',
    'community',
  ];
  return unprovenPatterns.some(pattern => lower.includes(pattern));
}

function countCompetitors(competitors: string): number {
  if (!competitors || competitors.trim().length === 0) {
    return 0;
  }
  // Count comma-separated or newline-separated competitors
  const parts = competitors.split(/[,\n]/).filter(p => p.trim().length > 0);
  return parts.length;
}

