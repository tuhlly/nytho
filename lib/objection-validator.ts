/**
 * Utility to detect and flag generic investor objections
 * Generic objections are rewritten to reference specific user inputs
 */
export function isGenericObjection(objection: string): boolean {
  const genericPatterns = [
    /how do you acquire customers/i,
    /cost-effectively/i,
    /what prevents competitors/i,
    /defensibility/i,
    /why now/i,
    /moat/i,
    /barriers to entry/i,
    /how will you scale/i,
    /what's your distribution/i,
    /customer acquisition/i,
    /how do you compete/i,
    /differentiation/i,
  ];

  return genericPatterns.some(pattern => pattern.test(objection));
}

/**
 * Rewrite a generic objection to reference specific input details
 */
export function rewriteGenericObjection(
  objection: string,
  idea: {
    distributionStrategy: string;
    pricingModel: string;
    targetCustomer: string;
    keyCompetitors: string;
    oneLineIdea: string;
  }
): string {
  // Extract the core concern from the generic objection
  const lowerObjection = objection.toLowerCase();

  if (lowerObjection.includes('acquire') || lowerObjection.includes('distribution')) {
    // Reference specific distribution strategy (as statements, not questions)
    if (idea.distributionStrategy.toLowerCase().includes('product hunt')) {
      return `Product Hunt + content marketing rarely sustains B2B SaaS growth. No repeatable channel is evident beyond launch-driven spikes.`;
    }
    if (idea.distributionStrategy.toLowerCase().includes('social media') || idea.distributionStrategy.toLowerCase().includes('twitter')) {
      return `Organic social media is not a repeatable distribution channel for this customer segment. No paid acquisition playbook is evident.`;
    }
    if (idea.distributionStrategy.toLowerCase().includes('partnership')) {
      return `Partnerships are slow and unreliable. The stated distribution strategy will not scale without direct sales.`;
    }
    return `The stated distribution strategy lacks specificity on unit economics and repeatability.`;
  }

  if (lowerObjection.includes('competitor') || lowerObjection.includes('compete') || lowerObjection.includes('differentiation')) {
    // Reference specific competitors (as statements, not questions)
    const competitors = idea.keyCompetitors.toLowerCase();
    if (competitors.includes('notion') || competitors.includes('slack') || competitors.includes('google')) {
      const competitorName = idea.keyCompetitors.split(',')[0].trim();
      return `This appears to be a feature ${competitorName} could plausibly add as functionality. No defensible moat is evident.`;
    }
    return `Competing with established incumbents requires either massive capital or a fundamentally different approach. The plan does not demonstrate either.`;
  }

  if (lowerObjection.includes('pricing') || lowerObjection.includes('monetization')) {
    return `The current pricing does not clearly match this customer segment's buying behavior or willingness to pay.`;
  }

  // Default: reference the idea itself
  return `The core idea (${idea.oneLineIdea.substring(0, 60)}) lacks a clear path to venture-scale returns given the stated constraints.`;
}

