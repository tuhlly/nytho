// Core types for the Investor Reality Check app

export interface IdeaSubmission {
  oneLineIdea: string;
  problem: string;
  targetCustomer: string;
  pricingModel: string;
  whyNow: string;
  distributionStrategy: string;
  keyCompetitors: string;
}

export interface IdeaReport {
  viabilityScore: number; // 0-100
  gateResults?: {
    buyerReality: { passed: boolean; reason?: string };
    ventureShape: { passed: boolean; reason?: string };
    coherence: { passed: boolean; reason?: string };
  };
  outcomeClassification?: 'REJECTED' | 'NON_VENTURE_VIABLE' | 'VENTURE_VIABLE';
  gateInterpretation?: string;
  topRisks: {
    market: string;
    execution: string;
    investorAppeal: string;
    featureRisk?: {
      level: 'High' | 'Medium' | 'Low';
      rationale: string;
    };
  };
  investorObjections: string[]; // Assertive statements, not questions
  typicalFailurePath: string[]; // 4-6 bullet steps
  comparableStartups: {
    successful: string[];
    failed: string[];
  };
  hardTruth: string; // One short paragraph
  whatWouldChangeMyMind?: string[]; // Only for NON_VENTURE_VIABLE outcomes
  summary: string;
}

export interface DeckAnalysis {
  slideOrder: {
    present: string[];
    missing: string[];
  };
  clarityScore: number; // 0-100 per slide
  redFlags: string[];
  missingSlides: string[];
  weakSlides: string[];
}

export interface DeckReport {
  overallScore: number; // 0-100
  slideBySlide: Array<{
    slideNumber: number;
    slideType: string;
    clarity: number;
    critique: string;
    rewriteSuggestions: string[];
  }>;
  whatInvestorsWillAsk: string[];
  deckAnalysis: DeckAnalysis;
  summary: string;
}

export interface ConsistencyCheck {
  contradictions: string[];
  misalignments: string[];
  unsupportedClaims: string[];
  overstatedMarkets: string[];
}

export interface FullReport {
  ideaReport?: IdeaReport;
  deckReport?: DeckReport;
  consistencyCheck?: ConsistencyCheck;
  timestamp: string;
}

