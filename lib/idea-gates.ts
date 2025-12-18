import { IdeaSubmission } from './types';

export interface GateResult {
  passed: boolean;
  reason?: string;
}

export interface GateResults {
  buyerReality: GateResult;
  ventureShape: GateResult;
  coherence: GateResult;
}

/**
 * Pre-scoring validity gates to distinguish bad ideas from weak-but-real ideas
 * These gates run BEFORE scoring to catch fundamentally broken ideas
 */

/**
 * Gate A: Buyer Reality Gate
 * PASS if ALL are true:
 * - Buyer is a business (not consumer) AND
 * - (Pricing is ≥ $500/month OR per seat/per location/per account OR pain tied to revenue/cost/compliance)
 * 
 * Explicitly treat as enterprise/mid-market:
 * - Per-location pricing
 * - Per-facility pricing
 * - Healthcare providers
 * - Regulated verticals
 */
export function checkBuyerRealityGate(idea: IdeaSubmission): GateResult {
  const customer = idea.targetCustomer.toLowerCase();
  const pricing = idea.pricingModel.toLowerCase();
  const problem = idea.problem.toLowerCase();
  
  // Check if buyer is vague
  const vaguePatterns = [
    'everyone',
    'all users',
    'anyone',
    'people',
    'consumers',
    'users',
    'customers',
  ];
  
  const isVague = vaguePatterns.some(pattern => 
    customer.includes(pattern) && customer.length < 30
  );
  
  if (isVague) {
    return {
      passed: false,
      reason: 'Target customer is too vague (e.g., "everyone", "all users")',
    };
  }
  
  // Check if mass consumer (not business)
  const massConsumerPatterns = [
    'consumer',
    'individual',
    'personal',
    'casual user',
    'general public',
  ];
  
  const isMassConsumer = massConsumerPatterns.some(pattern => customer.includes(pattern)) &&
                         !customer.includes('business') &&
                         !customer.includes('enterprise') &&
                         !customer.includes('b2b');
  
  // Check if buyer is a business
  const isBusiness = customer.includes('business') ||
                     customer.includes('enterprise') ||
                     customer.includes('b2b') ||
                     customer.includes('company') ||
                     customer.includes('organization') ||
                     customer.includes('firm') ||
                     customer.includes('provider') ||
                     customer.includes('facility') ||
                     customer.includes('location') ||
                     customer.includes('clinic') ||
                     customer.includes('hospital') ||
                     customer.includes('practice');
  
  // If mass consumer (not business), check willingness to pay
  if (isMassConsumer) {
    const isLowPrice = pricing.includes('free') || 
                       pricing.includes('$0') ||
                       (/\$\d+/.test(pricing) && parseInt(pricing.match(/\$(\d+)/)?.[1] || '0') < 10);
    
    if (isLowPrice) {
      return {
        passed: false,
        reason: 'Mass consumer target with low willingness to pay (<$10/month)',
      };
    }
  }
  
  // For business buyers, check pricing model
  if (isBusiness) {
    // Check for per-unit pricing models (per seat, per location, per facility, per account)
    const hasPerUnitPricing = pricing.includes('per seat') ||
                              pricing.includes('per location') ||
                              pricing.includes('per facility') ||
                              pricing.includes('per account') ||
                              pricing.includes('per user') ||
                              pricing.includes('per employee') ||
                              pricing.includes('per site');
    
    // Check for enterprise/regulated vertical indicators
    const isEnterpriseOrRegulated = customer.includes('enterprise') ||
                                    customer.includes('fortune') ||
                                    customer.includes('healthcare') ||
                                    customer.includes('health') ||
                                    customer.includes('medical') ||
                                    customer.includes('clinic') ||
                                    customer.includes('hospital') ||
                                    customer.includes('practice') ||
                                    customer.includes('fintech') ||
                                    customer.includes('financial') ||
                                    customer.includes('bank') ||
                                    customer.includes('government') ||
                                    customer.includes('govtech') ||
                                    customer.includes('compliance') ||
                                    customer.includes('regulated') ||
                                    customer.includes('facility') ||
                                    customer.includes('location');
    
    // Check if pain is tied to revenue, cost reduction, or compliance
    const isRevenueOrCostPain = problem.includes('revenue') ||
                                problem.includes('cost') ||
                                problem.includes('compliance') ||
                                problem.includes('regulatory') ||
                                problem.includes('audit') ||
                                problem.includes('risk') ||
                                problem.includes('efficiency') ||
                                problem.includes('productivity');
    
    // Extract monthly price if present
    const monthlyPriceMatch = pricing.match(/\$(\d+)\s*\/?\s*month/i);
    const monthlyPrice = monthlyPriceMatch ? parseInt(monthlyPriceMatch[1]) : null;
    
    // Extract annual price if present
    const annualPriceMatch = pricing.match(/\$(\d+)\s*\/?\s*(year|annual|yr)/i);
    const annualPrice = annualPriceMatch ? parseInt(annualPriceMatch[1]) : null;
    
    // Calculate ACV (annual contract value)
    const acv = annualPrice || (monthlyPrice ? monthlyPrice * 12 : null);
    
    // PASS if:
    // 1. Pricing is ≥ $500/month OR
    // 2. Has per-unit pricing (per seat, per location, etc.) OR
    // 3. Enterprise/regulated vertical OR
    // 4. Pain tied to revenue/cost/compliance
    const passesPricingCheck = (monthlyPrice !== null && monthlyPrice >= 500) ||
                              (acv !== null && acv >= 6000) ||
                              hasPerUnitPricing ||
                              isEnterpriseOrRegulated ||
                              isRevenueOrCostPain;
    
    if (!passesPricingCheck) {
      return {
        passed: false,
        reason: 'Business buyer but pricing model does not align with B2B/enterprise expectations (needs ≥$500/month, per-unit pricing, or enterprise/regulated vertical)',
      };
    }
  }
  
  return { passed: true };
}

/**
 * Gate B: Venture Shape Gate
 * Fail if:
 * - Idea is a consumer utility competing with dominant incumbents OR
 * - No credible path to large outcome without platform dependency
 */
export function checkVentureShapeGate(idea: IdeaSubmission): GateResult {
  const ideaText = `${idea.oneLineIdea} ${idea.problem}`.toLowerCase();
  const competitors = idea.keyCompetitors.toLowerCase();
  const customer = idea.targetCustomer.toLowerCase();
  
  // Check if consumer utility competing with dominant incumbents
  const dominantIncumbents = [
    'google',
    'microsoft',
    'apple',
    'amazon',
    'meta',
    'facebook',
    'netflix',
    'spotify',
    'uber',
    'airbnb',
    'instagram',
    'twitter',
    'youtube',
    'tiktok',
  ];
  
  const isConsumerUtility = customer.includes('consumer') || 
                            customer.includes('individual') ||
                            customer.includes('personal') ||
                            (!customer.includes('business') && !customer.includes('enterprise'));
  
  const competesWithDominant = dominantIncumbents.some(incumbent => 
    competitors.includes(incumbent) || ideaText.includes(incumbent)
  );
  
  if (isConsumerUtility && competesWithDominant) {
    return {
      passed: false,
      reason: 'Consumer utility competing with dominant incumbents (Google, Meta, etc.)',
    };
  }
  
  // Check if no credible path to large outcome
  const hasPlatformSignals = ideaText.includes('platform') ||
                             ideaText.includes('marketplace') ||
                             ideaText.includes('network') ||
                             ideaText.includes('ecosystem');
  
  const hasScalabilitySignals = ideaText.includes('saas') ||
                                ideaText.includes('software') ||
                                ideaText.includes('api') ||
                                ideaText.includes('subscription');
  
  if (!hasPlatformSignals && !hasScalabilitySignals && isConsumerUtility) {
    return {
      passed: false,
      reason: 'No credible path to large outcome without platform dependency or clear scalability',
    };
  }
  
  return { passed: true };
}

/**
 * Gate C: Coherence Gate
 * Direct sales is COHERENT if:
 * - ACV ≥ $10k/year OR
 * - Buyer is enterprise/regulated vertical OR
 * - Problem is operationally critical
 * 
 * Only fail coherence if:
 * - ACV < $2k/year AND
 * - Distribution requires sales or partnerships
 * 
 * Do NOT fail coherence for:
 * - Healthcare SaaS
 * - Fintech
 * - GovTech
 * - Compliance tools
 */
export function checkCoherenceGate(idea: IdeaSubmission): GateResult {
  const customer = idea.targetCustomer.toLowerCase();
  const pricing = idea.pricingModel.toLowerCase();
  const distribution = idea.distributionStrategy.toLowerCase();
  const problem = idea.problem.toLowerCase();
  const ideaText = idea.oneLineIdea.toLowerCase();
  
  // Check for incoherent combinations
  
  // Enterprise customer with viral/social distribution (still incoherent)
  const isEnterprise = customer.includes('enterprise') || 
                       customer.includes('fortune') ||
                       (customer.includes('b2b') && !customer.includes('small'));
  
  const isViralDistribution = distribution.includes('viral') ||
                               distribution.includes('social media') ||
                               distribution.includes('word of mouth') ||
                               distribution.includes('community');
  
  if (isEnterprise && isViralDistribution) {
    return {
      passed: false,
      reason: 'Enterprise customer with viral/social distribution (incoherent go-to-market)',
    };
  }
  
  // Extract pricing to calculate ACV
  const monthlyPriceMatch = pricing.match(/\$(\d+)\s*\/?\s*month/i);
  const monthlyPrice = monthlyPriceMatch ? parseInt(monthlyPriceMatch[1]) : null;
  
  const annualPriceMatch = pricing.match(/\$(\d+)\s*\/?\s*(year|annual|yr)/i);
  const annualPrice = annualPriceMatch ? parseInt(annualPriceMatch[1]) : null;
  
  // Calculate ACV (annual contract value)
  const acv = annualPrice || (monthlyPrice ? monthlyPrice * 12 : null);
  
  // Check for per-unit pricing (per seat, per location, etc.)
  const hasPerUnitPricing = pricing.includes('per seat') ||
                            pricing.includes('per location') ||
                            pricing.includes('per facility') ||
                            pricing.includes('per account') ||
                            pricing.includes('per user') ||
                            pricing.includes('per employee') ||
                            pricing.includes('per site');
  
  // Check if buyer is enterprise/regulated vertical
  const isEnterpriseOrRegulated = customer.includes('enterprise') ||
                                  customer.includes('fortune') ||
                                  customer.includes('healthcare') ||
                                  customer.includes('health') ||
                                  customer.includes('medical') ||
                                  customer.includes('clinic') ||
                                  customer.includes('hospital') ||
                                  customer.includes('practice') ||
                                  customer.includes('fintech') ||
                                  customer.includes('financial') ||
                                  customer.includes('bank') ||
                                  customer.includes('government') ||
                                  customer.includes('govtech') ||
                                  customer.includes('compliance') ||
                                  customer.includes('regulated') ||
                                  ideaText.includes('healthcare') ||
                                  ideaText.includes('fintech') ||
                                  ideaText.includes('govtech') ||
                                  ideaText.includes('compliance');
  
  // Check if problem is operationally critical
  const isOperationallyCritical = problem.includes('critical') ||
                                  problem.includes('compliance') ||
                                  problem.includes('regulatory') ||
                                  problem.includes('audit') ||
                                  problem.includes('risk') ||
                                  problem.includes('safety') ||
                                  problem.includes('security') ||
                                  problem.includes('revenue') ||
                                  problem.includes('cost') ||
                                  problem.includes('efficiency') ||
                                  problem.includes('productivity');
  
  // Check if distribution requires sales or partnerships
  const requiresSalesOrPartnerships = distribution.includes('sales team') ||
                                     distribution.includes('direct sales') ||
                                     distribution.includes('outbound') ||
                                     distribution.includes('partnership') ||
                                     distribution.includes('channel') ||
                                     distribution.includes('reseller');
  
  // Direct sales is COHERENT if:
  // 1. ACV ≥ $10k/year OR
  // 2. Buyer is enterprise/regulated vertical OR
  // 3. Problem is operationally critical OR
  // 4. Has per-unit pricing (implies multi-seat/location expansion)
  const directSalesIsCoherent = (acv !== null && acv >= 10000) ||
                                isEnterpriseOrRegulated ||
                                isOperationallyCritical ||
                                hasPerUnitPricing;
  
  // Only fail coherence if:
  // - ACV < $2k/year AND
  // - Distribution requires sales or partnerships
  // AND NOT enterprise/regulated/operationally critical
  if (requiresSalesOrPartnerships && !directSalesIsCoherent) {
    if (acv !== null && acv < 2000) {
      return {
        passed: false,
        reason: 'Low ACV (<$2k/year) with sales-led distribution suggests unsustainable unit economics',
      };
    }
    // If ACV is unknown but pricing suggests low value, still check
    if (acv === null && monthlyPrice !== null && monthlyPrice < 167) { // < $2k/year
      return {
        passed: false,
        reason: 'Low pricing (<$167/month) with sales-led distribution suggests unsustainable unit economics',
      };
    }
  }
  
  // Consumer with billboard/ads distribution (not typical for SaaS)
  const isConsumer = customer.includes('consumer') ||
                     customer.includes('individual') ||
                     customer.includes('personal') ||
                     (!customer.includes('business') && !customer.includes('enterprise') && !customer.includes('b2b'));
  
  const isBillboardAds = distribution.includes('billboard') ||
                         distribution.includes('outdoor') ||
                         (distribution.includes('ads') && !distribution.includes('online'));
  
  if (isConsumer && isBillboardAds && ideaText.includes('saas')) {
    return {
      passed: false,
      reason: 'SaaS product with billboard/outdoor ads for consumer distribution (incoherent)',
    };
  }
  
  // Low-price consumer with expensive distribution (still incoherent)
  const isLowPrice = pricing.includes('free') || 
                     pricing.includes('$0') ||
                     (monthlyPrice !== null && monthlyPrice < 20);
  
  const isExpensiveDistribution = distribution.includes('sales team') ||
                                  distribution.includes('direct sales') ||
                                  distribution.includes('outbound');
  
  if (isConsumer && isLowPrice && isExpensiveDistribution) {
    return {
      passed: false,
      reason: 'Low-price consumer model with expensive distribution (unit economics don\'t work)',
    };
  }
  
  // High-price consumer subscription (rarely works)
  const isHighPrice = (monthlyPrice !== null && monthlyPrice >= 100) ||
                     (acv !== null && acv >= 1200);
  
  if (isConsumer && isHighPrice && !customer.includes('professional')) {
    return {
      passed: false,
      reason: 'High-price subscription for casual consumer (low willingness to pay)',
    };
  }
  
  return { passed: true };
}

/**
 * Run all gates and return results
 */
export function runIdeaGates(idea: IdeaSubmission): GateResults {
  return {
    buyerReality: checkBuyerRealityGate(idea),
    ventureShape: checkVentureShapeGate(idea),
    coherence: checkCoherenceGate(idea),
  };
}


/**
 * Get gate failure count
 */
export function getGateFailureCount(gates: GateResults): number {
  let failures = 0;
  if (!gates.buyerReality.passed) failures++;
  if (!gates.ventureShape.passed) failures++;
  if (!gates.coherence.passed) failures++;
  return failures;
}

/**
 * Outcome classification after gates
 */
export type OutcomeClassification = 'REJECTED' | 'NON_VENTURE_VIABLE' | 'VENTURE_VIABLE';

/**
 * Classify idea outcome based on gate results
 */
export function classifyOutcome(gates: GateResults): OutcomeClassification {
  const failureCount = getGateFailureCount(gates);
  
  // REJECTED: multiple gate FAILs OR Buyer Reality FAIL
  if (failureCount >= 2 || !gates.buyerReality.passed) {
    return 'REJECTED';
  }
  
  // NON_VENTURE_VIABLE: Venture Shape FAIL only
  if (!gates.ventureShape.passed) {
    return 'NON_VENTURE_VIABLE';
  }
  
  // VENTURE_VIABLE: all gates PASS
  return 'VENTURE_VIABLE';
}

/**
 * Get interpretation text for gate results
 */
export function getGateInterpretation(gates: GateResults, outcome: OutcomeClassification): string {
  if (outcome === 'REJECTED') {
    const failures: string[] = [];
    if (!gates.buyerReality.passed) failures.push('buyer');
    if (!gates.ventureShape.passed) failures.push('venture shape');
    if (!gates.coherence.passed) failures.push('coherence');
    
    if (failures.length >= 2) {
      return `Fails initial screening due to ${failures.slice(0, 2).join(' and ')} issues.`;
    } else {
      return `Fails initial screening due to ${failures[0]} issues.`;
    }
  }
  
  if (outcome === 'NON_VENTURE_VIABLE') {
    return 'Fails venture-scale expectations but clears basic viability.';
  }
  
  return 'Passes initial screening for venture consideration.';
}

/**
 * Determine score constraints based on outcome classification
 */
export function getScoreConstraints(outcome: OutcomeClassification): {
  minScore?: number;
  maxScore?: number;
  shouldCap: boolean;
} {
  if (outcome === 'REJECTED') {
    return { minScore: 0, maxScore: 15, shouldCap: true };
  }
  
  if (outcome === 'NON_VENTURE_VIABLE') {
    // Score range MUST be 30-45, do NOT cap at 25
    return { minScore: 30, maxScore: 45, shouldCap: true };
  }
  
  // VENTURE_VIABLE: normal scoring applies (40-80+)
  return { shouldCap: false };
}

/**
 * Guardrail test: Vertical SaaS with $1k-$5k/month pricing and direct sales
 * Must PASS Buyer + Coherence gates
 * This test runs at build time to ensure gate logic is correct
 */
export function testVerticalSaaSGuardrail(): { passed: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // Test case: Healthcare SaaS with per-location pricing and direct sales
  const testIdea: IdeaSubmission = {
    oneLineIdea: 'Healthcare practice management software for independent clinics',
    problem: 'Clinics struggle with patient scheduling, billing, and compliance tracking, leading to revenue leakage and audit risk',
    targetCustomer: 'Independent healthcare clinics and medical practices',
    pricingModel: '$2,000/month per location',
    whyNow: 'Increased regulatory requirements and shift to value-based care',
    distributionStrategy: 'Direct sales to healthcare providers',
    keyCompetitors: 'Epic, Cerner, Athenahealth',
  };
  
  const gates = runIdeaGates(testIdea);
  
  // Must PASS Buyer Reality and Coherence
  if (!gates.buyerReality.passed) {
    errors.push(`Buyer Reality gate failed. Reason: ${gates.buyerReality.reason}`);
  }
  if (!gates.coherence.passed) {
    errors.push(`Coherence gate failed. Reason: ${gates.coherence.reason}`);
  }
  
  return {
    passed: errors.length === 0,
    errors,
  };
}

