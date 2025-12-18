import { DeckAnalysis } from './types';

/**
 * Rule-based analysis of pitch deck structure
 * Checks for required slides and common patterns
 */
export function analyzeDeckStructure(text: string): DeckAnalysis {
  const lowerText = text.toLowerCase();
  
  // Required slide types to check for
  const requiredSlides = [
    { name: 'Problem', keywords: ['problem', 'pain', 'issue', 'challenge'] },
    { name: 'Solution', keywords: ['solution', 'product', 'service', 'offering'] },
    { name: 'Market', keywords: ['market', 'tam', 'sam', 'som', 'addressable'] },
    { name: 'Traction', keywords: ['traction', 'revenue', 'users', 'customers', 'growth', 'mrr', 'arr'] },
    { name: 'Business Model', keywords: ['business model', 'pricing', 'revenue', 'monetization'] },
    { name: 'Competition', keywords: ['competition', 'competitor', 'competitive', 'moat', 'differentiation'] },
    { name: 'Team', keywords: ['team', 'founder', 'founders', 'background'] },
    { name: 'Ask', keywords: ['ask', 'funding', 'raise', 'investment', 'round'] },
  ];

  const present: string[] = [];
  const missing: string[] = [];

  requiredSlides.forEach(slide => {
    const found = slide.keywords.some(keyword => lowerText.includes(keyword));
    if (found) {
      present.push(slide.name);
    } else {
      missing.push(slide.name);
    }
  });

  // Look for red flags (buzzwords, weak claims)
  const redFlags: string[] = [];
  const buzzwords = [
    'disrupt', 'revolutionary', 'game-changer', 'paradigm shift',
    'synergy', 'leverage', 'ecosystem', 'platform', 'AI-powered',
    'blockchain', 'web3', 'metaverse', 'next-generation'
  ];
  
  buzzwords.forEach(buzzword => {
    if (lowerText.includes(buzzword)) {
      redFlags.push(`Buzzword detected: "${buzzword}"`);
    }
  });

  // Check for weak claims (no numbers, vague statements)
  const weakPatterns = [
    /huge market/i,
    /massive opportunity/i,
    /tremendous potential/i,
    /we believe/i,
    /we think/i,
  ];

  weakPatterns.forEach(pattern => {
    if (pattern.test(text)) {
      redFlags.push('Vague or unsubstantiated claim detected');
    }
  });

  return {
    slideOrder: {
      present,
      missing,
    },
    clarityScore: calculateClarityScore(text, present.length, requiredSlides.length),
    redFlags: [...new Set(redFlags)], // Remove duplicates
    missingSlides: missing,
    weakSlides: identifyWeakSlides(text, present),
  };
}

function calculateClarityScore(
  text: string,
  presentCount: number,
  requiredCount: number
): number {
  // Base score from required slides present
  const structureScore = (presentCount / requiredCount) * 50;
  
  // Check for specific metrics and data
  const hasNumbers = /\d+/.test(text);
  const hasMetrics = /(revenue|users|customers|growth|mrr|arr|%|percent)/i.test(text);
  const dataScore = (hasNumbers && hasMetrics) ? 30 : 10;
  
  // Check for clear value proposition
  const hasValueProp = /(solve|address|enable|help|provide)/i.test(text);
  const clarityScore = hasValueProp ? 20 : 10;
  
  return Math.min(100, Math.round(structureScore + dataScore + clarityScore));
}

function identifyWeakSlides(text: string, presentSlides: string[]): string[] {
  const weak: string[] = [];
  
  // Check if market slide lacks TAM/SAM/SOM
  if (presentSlides.includes('Market')) {
    const hasTam = /tam|sam|som|total addressable market/i.test(text);
    if (!hasTam) {
      weak.push('Market slide lacks TAM/SAM/SOM');
    }
  }
  
  // Check if traction slide lacks numbers
  if (presentSlides.includes('Traction')) {
    const hasNumbers = /\d+/.test(text);
    if (!hasNumbers) {
      weak.push('Traction slide lacks specific metrics');
    }
  }
  
  // Check if business model lacks pricing
  if (presentSlides.includes('Business Model')) {
    const hasPricing = /price|pricing|\$|cost|fee/i.test(text);
    if (!hasPricing) {
      weak.push('Business model slide lacks pricing details');
    }
  }
  
  return weak;
}

