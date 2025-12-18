import OpenAI from 'openai';
import { IdeaSubmission, IdeaReport, DeckReport, ConsistencyCheck } from './types';
import { isGenericObjection, rewriteGenericObjection } from './objection-validator';
import { calculateViabilityScore } from './idea-scorer';
import { cleanReportOutput, validateOutput } from './output-cleaner';
import { runIdeaGates, classifyOutcome, getGateInterpretation, getScoreConstraints, getGateFailureCount } from './idea-gates';

/**
 * Enforce internal consistency checks between score and risk descriptions
 */
function enforceConsistencyChecks(
  viabilityScore: number,
  investorAppealRisk: string,
  investorAppealScore: number
): number {
  // If Viability < 20 → Investor Appeal must be "Low"
  if (viabilityScore < 20) {
    const appealLower = investorAppealRisk.toLowerCase();
    if (!appealLower.includes('low') && !appealLower.includes('minimal') && !appealLower.includes('limited')) {
      // Adjust score to align with description, or vice versa
      // Since we can't change the text, adjust score slightly upward if appeal is described as higher
      if (investorAppealScore > 10) {
        // Appeal score suggests it's not that low, so lift viability slightly
        return Math.min(25, viabilityScore + 5);
      }
    }
  }

  // If Investor Appeal = "Medium" → Viability must be ≥ 30
  const appealLower = investorAppealRisk.toLowerCase();
  if (appealLower.includes('medium') || appealLower.includes('moderate')) {
    if (viabilityScore < 30) {
      // Lift to minimum for "medium" appeal
      return Math.max(30, viabilityScore);
    }
  }

  return viabilityScore;
}

// Initialize OpenAI client (will use API key from env)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
});

// Run guardrail test at module load (build-time validation)
if (process.env.NODE_ENV !== 'production' || process.env.RUN_GUARDRAIL_TESTS === 'true') {
  try {
    const { testVerticalSaaSGuardrail } = require('./idea-gates');
    const result = testVerticalSaaSGuardrail();
    if (!result.passed) {
      console.error('GUARDRAIL TEST FAILED: Vertical SaaS should pass Buyer + Coherence gates');
      result.errors.forEach((error: string) => console.error(`  - ${error}`));
      // In production build, this will cause build to fail
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Guardrail test failed');
      }
    }
  } catch (error) {
    // Silently fail in development to avoid breaking dev server
    if (process.env.NODE_ENV === 'production') {
      throw error;
    }
  }
}

/**
 * Generate investor-style feedback for an idea submission
 * 
 * Example input:
 * - One-line idea: "AI second brain for founders"
 * - Distribution: "Product Hunt launch, then content marketing"
 * - Competitors: "Notion, Obsidian"
 * 
 * Expected output improvements:
 * - Objections reference specific inputs: "Product Hunt + content rarely sustains B2B SaaS growth; what repeatable channel exists after launch?"
 * - Feature Risk detected: "This is essentially a feature Notion could build in 3 months"
 * - Failure path is concrete: ["Launch with early adopters", "Plateau at $10-50K MRR", ...]
 * - No placeholder comparables: Either real names or "No strong public comparables..."
 * - Hard truth is specific: "Most investors will view this as a productivity optimization, not a venture-scale company..."
 */
export async function analyzeIdea(idea: IdeaSubmission): Promise<IdeaReport> {
  const prompt = `You are a direct, no-nonsense venture capitalist giving feedback on a startup idea. 
Be critical, specific, and realistic. Do NOT be encouraging or generic. Sound like a real investor, not a coach.

CRITICAL RULES:
1. Every objection MUST be an ASSERTIVE STATEMENT, not a question. Reference specific details from the user's inputs. 
   Example: Instead of "What repeatable channel exists?" use "No repeatable distribution channel is evident beyond launch-driven spikes."
   Example: Instead of "How do you acquire customers?" use "Product Hunt + content marketing rarely sustains B2B SaaS growth; no repeatable channel exists after launch."

2. If the idea resembles a feature inside an incumbent product (Notion, Slack, Google, etc.), explicitly flag it as Feature Risk. NEVER use time estimates. Instead say "could plausibly add this functionality" or "could add this as a feature".

3. Never output placeholder text like "Similar successful startup 1". Either name real companies or say "No strong public comparables; most attempts fail quietly or get absorbed as features."

4. The failure path must follow this structure:
   - First bullet: Early traction optimism (specific scenario with their inputs)
   - Middle bullets (2-3): Specific scaling friction (distribution, competition, unit economics)
   - Final bullets (1-2): Incumbent pressure + concrete outcome (shutdown, acqui-hire, pivot)
   No generic steps like "distribution fails" - be specific about WHY it fails given their stated strategy.

5. TONE: Write like an internal investment memo. No emojis. No motivational language. No advice. Just direct, factual assessment.

6. If outcome = REJECTED, the "hardTruth" field should be titled "Why This Is Quickly Rejected" and contain 1-2 blunt sentences with no "unless you show" or future-looking optimism. Example: "This would likely be dismissed at the screening stage due to weak buyer economics and direct competition with entrenched incumbents."

Startup Idea Details:
- One-line idea: ${idea.oneLineIdea}
- Problem: ${idea.problem}
- Target customer: ${idea.targetCustomer}
- Pricing model: ${idea.pricingModel}
- Why now: ${idea.whyNow}
- Distribution strategy: ${idea.distributionStrategy}
- Key competitors: ${idea.keyCompetitors}

IMPORTANT: The viability score will be calculated deterministically. You will receive the computed score and must explain why it is what it is. Do NOT invent or override the number.

Provide feedback in the following JSON format:
{
  "scoreExplanation": "<2-3 sentences explaining why the computed score makes sense given the inputs>",
  "topRisks": {
    "market": "<specific market risk referencing their inputs>",
    "execution": "<specific execution risk referencing their inputs>",
    "investorAppeal": "<specific investor appeal risk referencing their inputs>",
    "featureRisk": {
      "level": "High" | "Medium" | "Low",
      "rationale": "<short explanation referencing competitors if present. NEVER use time estimates like '3 months'. Say 'could plausibly add this functionality' instead>"
    }
  },
  "investorObjections": [
    "<assertive statement 1 referencing specific input detail - NOT a question>",
    "<assertive statement 2 referencing specific input detail - NOT a question>",
    "<assertive statement 3 referencing specific input detail - NOT a question>"
  ],
  "typicalFailurePath": [
    "<step 1: concrete launch scenario>",
    "<step 2: early traction plateau>",
    "<step 3: distribution fails>",
    "<step 4: competition response>",
    "<step 5: shutdown/acqui-hire>"
  ],
  "comparableStartups": {
    "successful": ["<real company name or empty array>"],
    "failed": ["<real company name or empty array>"]
  },
  "hardTruth": "<One short paragraph, blunt but factual, based on inputs and risks. Example: 'Most investors will view this as a productivity optimization, not a venture-scale company, unless you can show repeatable distribution and retention.'>",
  "summary": "<3-4 sentence brutal summary>"
}

Be direct. Reference their specific inputs. Never be generic.

Return ONLY valid JSON, no markdown formatting.`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a direct, critical venture capitalist. Return only valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from AI');
    }

    const parsed = JSON.parse(content);
    
    // Run pre-scoring gates FIRST
    const gateResults = runIdeaGates(idea);
    const outcome = classifyOutcome(gateResults);
    const gateInterpretation = getGateInterpretation(gateResults, outcome);
    const scoreConstraints = getScoreConstraints(outcome);
    
    // Calculate deterministic score (with investor appeal description for band consistency)
    const featureRiskLevel = parsed.topRisks?.featureRisk?.level as 'High' | 'Medium' | 'Low' | undefined;
    let investorAppealDescription = parsed.topRisks?.investorAppeal || '';
    
    // Override investor appeal based on outcome
    if (outcome === 'REJECTED') {
      investorAppealDescription = 'Low: This idea does not clear the initial bar for serious consideration.';
    } else if (outcome === 'NON_VENTURE_VIABLE') {
      investorAppealDescription = 'Medium: This idea is viable as a product but unlikely to meet venture-scale expectations.';
    }
    
    const scoreResult = calculateViabilityScore(idea, featureRiskLevel, investorAppealDescription);
    
    // Apply score constraints based on outcome
    let finalViabilityScore = scoreResult.score;
    if (scoreConstraints.shouldCap) {
      if (scoreConstraints.maxScore !== undefined) {
        finalViabilityScore = Math.min(finalViabilityScore, scoreConstraints.maxScore);
      }
      if (scoreConstraints.minScore !== undefined) {
        finalViabilityScore = Math.max(finalViabilityScore, scoreConstraints.minScore);
      }
    }
    
    // ENFORCE INVESTOR APPEAL ALIGNMENT (hard rule)
    // If outcome = REJECTED OR Viability Score ≤ 20, Investor Appeal MUST be "Low"
    if (outcome === 'REJECTED' || finalViabilityScore <= 20) {
      investorAppealDescription = 'Low: This idea does not clear the initial bar for serious consideration.';
    }
    
    // Build report with deterministic score and gate results
    const report: IdeaReport = {
      viabilityScore: finalViabilityScore,
      gateResults: gateResults,
      outcomeClassification: outcome,
      gateInterpretation: gateInterpretation,
      topRisks: {
        market: parsed.topRisks?.market || '',
        execution: parsed.topRisks?.execution || '',
        investorAppeal: investorAppealDescription,
        featureRisk: parsed.topRisks?.featureRisk,
      },
      investorObjections: parsed.investorObjections || [],
      typicalFailurePath: parsed.typicalFailurePath || [],
      comparableStartups: parsed.comparableStartups || { successful: [], failed: [] },
      hardTruth: parsed.hardTruth || '',
      summary: parsed.summary || '',
    };
    
    // Post-process: validate and rewrite generic objections (convert to statements, tighten phrasing)
    report.investorObjections = report.investorObjections.map(obj => {
      let processed = obj;
      if (isGenericObjection(obj)) {
        processed = rewriteGenericObjection(obj, idea);
      }
      // Ensure it's a statement, not a question
      if (processed.trim().endsWith('?')) {
        processed = processed.trim().slice(0, -1) + '.';
      }
      // Tighten phrasing: make declarative, grammatically clean, investor-native
      processed = tightenObjectionPhrasing(processed, idea);
      return processed;
    });
    
    // Validate comparables - remove placeholders
    if (report.comparableStartups.successful.some(s => /similar|startup \d+|placeholder/i.test(s))) {
      report.comparableStartups.successful = [];
    }
    if (report.comparableStartups.failed.some(s => /similar|startup \d+|placeholder/i.test(s))) {
      report.comparableStartups.failed = [];
    }
    
    // Ensure failure path exists and follows structure
    if (!report.typicalFailurePath || report.typicalFailurePath.length === 0) {
      report.typicalFailurePath = generateFailurePath(idea);
    } else {
      // Ensure it has proper structure (4-6 steps)
      if (report.typicalFailurePath.length < 4) {
        report.typicalFailurePath = generateFailurePath(idea);
      }
    }
    
    // Override summary based on outcome (already set above, but ensure it's correct)
    if (outcome === 'REJECTED') {
      report.summary = 'This idea does not clear the initial bar for serious consideration.';
    } else if (outcome === 'NON_VENTURE_VIABLE') {
      report.summary = 'This idea is viable as a product but unlikely to meet venture-scale expectations.';
    }
    
    // ENFORCE INVESTOR APPEAL ALIGNMENT (after score calculation)
    // If outcome = REJECTED OR final score ≤ 20, Investor Appeal MUST be "Low"
    if (outcome === 'REJECTED' || finalViabilityScore <= 20) {
      report.topRisks.investorAppeal = 'Low: This idea does not clear the initial bar for serious consideration.';
    }
    
    // Differentiate "Hard Truth" by outcome type
    if (outcome === 'REJECTED') {
      // Generate "Why This Is Quickly Rejected" - 1-2 blunt sentences, no optimism
      report.hardTruth = generateRejectionReason(idea, gateResults);
    } else if (outcome === 'NON_VENTURE_VIABLE') {
      // Sharpen Hard Truth for NON_VENTURE_VIABLE - remove conditional softness, no "unless"
      report.hardTruth = `Most investors would view this as a productivity optimization rather than a venture-scale company.`;
    }
    // VENTURE_VIABLE keeps AI-generated hardTruth (conditional is acceptable for viable ideas)
    
    // Generate "What Would Change My Mind" section for NON_VENTURE_VIABLE outcomes
    if (outcome === 'NON_VENTURE_VIABLE') {
      report.whatWouldChangeMyMind = generateWhatWouldChangeMyMind(idea, gateResults);
    }
    
    // Clean output: reduce repetition, remove time estimates, fix truncation
    const cleaned = cleanReportOutput(report, idea);
    
    // Validate output integrity
    const validation = validateOutput(cleaned);
    if (!validation.isValid) {
      console.warn('Output validation warnings:', validation.errors);
      // Regenerate problematic sections if needed (for now, just log)
    }
    
    // Enforce internal consistency checks on score
    // Note: Band consistency is already enforced in calculateViabilityScore
    let finalScore = enforceConsistencyChecks(
      finalViabilityScore,
      cleaned.topRisks?.investorAppeal || '',
      scoreResult.breakdown.investorAppeal
    );
    
    // Apply score constraints (ensure constraints are respected even after consistency checks)
    if (scoreConstraints.shouldCap) {
      if (scoreConstraints.maxScore !== undefined) {
        finalScore = Math.min(finalScore, scoreConstraints.maxScore);
      }
      if (scoreConstraints.minScore !== undefined) {
        finalScore = Math.max(finalScore, scoreConstraints.minScore);
      }
    }
    
    // FINAL ENFORCEMENT: Investor Appeal alignment (after all score adjustments)
    if (outcome === 'REJECTED' || finalScore <= 20) {
      cleaned.topRisks = {
        ...cleaned.topRisks,
        investorAppeal: 'Low: This idea does not clear the initial bar for serious consideration.',
      };
    }
    
    // Update summary to include score explanation if provided (only if venture viable)
    if (parsed.scoreExplanation && cleaned.summary && outcome === 'VENTURE_VIABLE') {
      cleaned.summary = `${cleaned.summary} ${parsed.scoreExplanation}`;
    }
    
    // Return cleaned report with adjusted score
    return {
      ...cleaned,
      viabilityScore: finalScore,
    } as IdeaReport;
  } catch (error) {
    // Fallback to rule-based analysis if AI fails
    console.error('AI analysis failed, using fallback:', error);
    return generateFallbackIdeaReport(idea);
  }
}

/**
 * Generate investor-style feedback for a pitch deck
 */
export async function analyzeDeck(
  deckText: string,
  slideCount: number,
  ruleBasedAnalysis: any
): Promise<DeckReport> {
  const prompt = `You are a direct, no-nonsense venture capitalist reviewing a pitch deck. 
Be critical, specific, and realistic. Do NOT be encouraging or generic.

Pitch Deck Content:
${deckText.substring(0, 8000)} ${deckText.length > 8000 ? '... (truncated)' : ''}

Deck Structure Analysis:
- Slides detected: ${slideCount}
- Present slides: ${ruleBasedAnalysis.slideOrder.present.join(', ')}
- Missing slides: ${ruleBasedAnalysis.slideOrder.missing.join(', ')}
- Red flags: ${ruleBasedAnalysis.redFlags.join('; ')}

Provide feedback in the following JSON format:
{
  "overallScore": <number 0-100>,
  "slideBySlide": [
    {
      "slideNumber": 1,
      "slideType": "<type>",
      "clarity": <number 0-100>,
      "critique": "<direct critique>",
      "rewriteSuggestions": ["<suggestion 1>", "<suggestion 2>"]
    }
  ],
  "whatInvestorsWillAsk": ["<question 1>", "<question 2>", "<question 3>"],
  "summary": "<3-4 sentence brutal summary>"
}

Be direct. Point out:
- Weak claims without proof
- Missing critical information
- Unclear value propositions
- Unrealistic assumptions

Return ONLY valid JSON, no markdown formatting.`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a direct, critical venture capitalist. Return only valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from AI');
    }

    const parsed = JSON.parse(content);
    
    // Merge with rule-based analysis
    return {
      ...parsed,
      deckAnalysis: ruleBasedAnalysis,
    } as DeckReport;
  } catch (error) {
    console.error('AI analysis failed, using fallback:', error);
    return generateFallbackDeckReport(deckText, ruleBasedAnalysis);
  }
}

/**
 * Check consistency between idea submission and pitch deck
 */
export async function checkConsistency(
  idea: IdeaSubmission,
  deckText: string
): Promise<ConsistencyCheck> {
  const prompt = `Compare a startup idea submission with their pitch deck and identify inconsistencies.

Idea Submission:
- One-line idea: ${idea.oneLineIdea}
- Problem: ${idea.problem}
- Target customer: ${idea.targetCustomer}
- Pricing model: ${idea.pricingModel}
- Distribution strategy: ${idea.distributionStrategy}
- Key competitors: ${idea.keyCompetitors}

Pitch Deck Content:
${deckText.substring(0, 4000)} ${deckText.length > 4000 ? '... (truncated)' : ''}

Identify:
1. Contradictions (e.g., idea says B2B but deck shows B2C)
2. Misalignments (e.g., different target customers mentioned)
3. Unsupported claims (e.g., deck claims market size but idea doesn't justify it)
4. Overstated markets (e.g., deck uses TAM when SAM is more realistic)

Return JSON format:
{
  "contradictions": ["<contradiction 1>", "<contradiction 2>"],
  "misalignments": ["<misalignment 1>", "<misalignment 2>"],
  "unsupportedClaims": ["<claim 1>", "<claim 2>"],
  "overstatedMarkets": ["<issue 1>", "<issue 2>"]
}

Return ONLY valid JSON, no markdown formatting.`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are analyzing consistency between documents. Return only valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.5,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from AI');
    }

    const parsed = JSON.parse(content);
    return parsed as ConsistencyCheck;
  } catch (error) {
    console.error('Consistency check failed:', error);
    return {
      contradictions: [],
      misalignments: [],
      unsupportedClaims: [],
      overstatedMarkets: [],
    };
  }
}

/**
 * Generate "Why This Is Quickly Rejected" for REJECTED outcomes
 * 1-2 blunt sentences, no "unless you show", no future-looking optimism
 */
function generateRejectionReason(
  idea: IdeaSubmission,
  gateResults: { buyerReality: { passed: boolean }; ventureShape: { passed: boolean }; coherence: { passed: boolean } }
): string {
  const reasons: string[] = [];
  
  if (!gateResults.buyerReality.passed) {
    reasons.push('weak buyer economics');
  }
  if (!gateResults.ventureShape.passed) {
    reasons.push('direct competition with entrenched incumbents');
  }
  if (!gateResults.coherence.passed) {
    reasons.push('incoherent go-to-market strategy');
  }
  
  if (reasons.length === 0) {
    // Fallback if no specific gate failure (shouldn't happen for REJECTED)
    return 'This would likely be dismissed at the screening stage due to fundamental misalignment between the idea and venture-scale requirements.';
  }
  
  const reasonText = reasons.length === 1 
    ? reasons[0]
    : reasons.slice(0, -1).join(', ') + ' and ' + reasons[reasons.length - 1];
  
  return `This would likely be dismissed at the screening stage due to ${reasonText}.`;
}

/**
 * Generate "What Would Change My Mind" section for NON_VENTURE_VIABLE outcomes
 */
function generateWhatWouldChangeMyMind(
  idea: IdeaSubmission,
  gateResults: { buyerReality: { passed: boolean }; ventureShape: { passed: boolean }; coherence: { passed: boolean } }
): string[] {
  const items: string[] = [];
  const distribution = idea.distributionStrategy.toLowerCase();
  const competitors = idea.keyCompetitors.toLowerCase();
  const customer = idea.targetCustomer.toLowerCase();
  
  // Focus on concrete proof thresholds based on what failed
  if (!gateResults.ventureShape.passed) {
    // Venture shape failed - need proof of scalability
    if (distribution.includes('product hunt') || distribution.includes('content')) {
      items.push('A repeatable acquisition channel beyond founder-led content marketing');
    } else {
      items.push('Evidence of scalable distribution beyond initial launch channels');
    }
    
    if (competitors.includes('notion') || competitors.includes('slack') || competitors.includes('google')) {
      items.push('Evidence incumbents cannot easily replicate the core value proposition');
    } else {
      items.push('Clear differentiation that prevents feature absorption by larger players');
    }
  }
  
  // Always include retention/traction proof
  if (customer.includes('founder') || customer.includes('startup')) {
    items.push('Demonstrated retention within a single founder workflow (not just signups)');
  } else if (customer.includes('business') || customer.includes('enterprise')) {
    items.push('Proven retention metrics showing customers expand usage over time');
  } else {
    items.push('Evidence of repeat usage and retention beyond initial activation');
  }
  
  // Ensure we have exactly 3 items
  if (items.length < 3) {
    // Add generic but concrete items
    if (items.length === 0) {
      items.push('Demonstrated retention within the target customer segment');
      items.push('A repeatable acquisition channel beyond initial launch');
      items.push('Evidence incumbents cannot easily replicate the core value');
    } else if (items.length === 1) {
      items.push('A repeatable acquisition channel beyond initial launch');
      items.push('Evidence incumbents cannot easily replicate the core value');
    } else if (items.length === 2) {
      items.push('Evidence incumbents cannot easily replicate the core value');
    }
  }
  
  return items.slice(0, 3);
}

/**
 * Generate realistic failure path based on idea inputs
 */
function generateFailurePath(idea: IdeaSubmission): string[] {
  const competitors = idea.keyCompetitors.toLowerCase();
  const distribution = idea.distributionStrategy.toLowerCase();
  const targetCustomer = idea.targetCustomer.toLowerCase();
  
  const steps: string[] = [];
  
  // First: Early traction optimism (capitalized, professional)
  if (targetCustomer.includes('early') || targetCustomer.includes('startup')) {
    steps.push(`Initial traction with early adopters in this customer segment`);
  } else {
    steps.push(`Launch targeting this customer segment with initial signups`);
  }
  
  // Middle: Scaling friction (tightened, capitalized, professional)
  if (distribution.includes('product hunt') || distribution.includes('content')) {
    steps.push(`Plateau at $10–30K MRR as launch-driven distribution fails to scale`);
  } else if (distribution.includes('partnership')) {
    steps.push(`Stagnate at $20–50K MRR due to slow partnership sales cycles`);
  } else {
    steps.push(`Plateau at $15–40K MRR due to distribution constraints`);
  }
  
  // Competition response (tightened, capitalized)
  if (competitors.includes('notion') || competitors.includes('slack') || competitors.includes('google')) {
    const competitor = competitors.includes('notion') ? 'Notion' : 
                      competitors.includes('slack') ? 'Slack' : 'Google';
    steps.push(`${competitor} or similar incumbent introduces comparable functionality`);
  } else {
    steps.push(`Established competitors introduce similar features`);
  }
  
  // Final: Outcome (tightened)
  steps.push(`Unable to differentiate or scale cost-effectively; shutdown or acqui-hire at low multiple`);
  
  return steps;
}

// Fallback functions for when AI is unavailable
function generateFallbackIdeaReport(idea: IdeaSubmission): IdeaReport {
  // Run gates first
  const gateResults = runIdeaGates(idea);
  const outcome = classifyOutcome(gateResults);
  const gateInterpretation = getGateInterpretation(gateResults, outcome);
  const scoreConstraints = getScoreConstraints(outcome);
  
  // Check if it's a feature risk
  const competitors = idea.keyCompetitors.toLowerCase();
  const isFeatureRisk = competitors.includes('notion') || competitors.includes('slack') || 
                       competitors.includes('google') || competitors.includes('microsoft');
  
  const featureRiskLevel = isFeatureRisk ? 'High' : 'Medium';
  const featureRiskRationale = isFeatureRisk 
    ? `This is essentially a feature ${idea.keyCompetitors.split(',')[0]} could plausibly add as functionality`
    : 'This idea may be better suited as a feature within an existing platform rather than a standalone company';
  
  // Calculate deterministic score
  let investorAppealDescription = `Lacks clear differentiation from ${idea.keyCompetitors}`;
  if (outcome === 'REJECTED') {
    investorAppealDescription = 'Low: This idea does not clear the initial bar for serious consideration.';
  } else if (outcome === 'NON_VENTURE_VIABLE') {
    investorAppealDescription = 'Medium: This idea is viable as a product but unlikely to meet venture-scale expectations.';
  }
  
  const scoreResult = calculateViabilityScore(idea, featureRiskLevel, investorAppealDescription);
  
  // Apply score constraints
  let finalScore = scoreResult.score;
  if (scoreConstraints.shouldCap) {
    if (scoreConstraints.maxScore !== undefined) {
      finalScore = Math.min(finalScore, scoreConstraints.maxScore);
    }
    if (scoreConstraints.minScore !== undefined) {
      finalScore = Math.max(finalScore, scoreConstraints.minScore);
    }
  }
  
  // ENFORCE INVESTOR APPEAL ALIGNMENT (hard rule)
  // If outcome = REJECTED OR Viability Score ≤ 20, Investor Appeal MUST be "Low"
  if (outcome === 'REJECTED' || finalScore <= 20) {
    investorAppealDescription = 'Low: This idea does not clear the initial bar for serious consideration.';
  }
  
  return {
    viabilityScore: finalScore,
    gateResults: gateResults,
    outcomeClassification: outcome,
    gateInterpretation: gateInterpretation,
    topRisks: {
      market: `Market size unclear for ${idea.targetCustomer}`,
      execution: `Distribution strategy (${idea.distributionStrategy.substring(0, 40)}) appears unproven`,
      investorAppeal: investorAppealDescription, // Already enforced above
      featureRisk: {
        level: featureRiskLevel as 'High' | 'Medium' | 'Low',
        rationale: featureRiskRationale,
      },
    },
    investorObjections: [
      convertQuestionToStatement(rewriteGenericObjection('How do you acquire customers?', idea)),
      convertQuestionToStatement(rewriteGenericObjection('What prevents competitors from copying?', idea)),
      `The current pricing does not clearly match this customer segment's buying behavior or willingness to pay.`,
    ],
    typicalFailurePath: generateFailurePath(idea),
    comparableStartups: {
      successful: [],
      failed: [],
    },
    hardTruth: outcome === 'REJECTED'
      ? generateRejectionReason(idea, gateResults)
      : `Most investors would view this as a productivity optimization rather than a venture-scale company.`,
    // ENFORCE INVESTOR APPEAL ALIGNMENT in fallback
    // If outcome = REJECTED OR final score ≤ 20, Investor Appeal MUST be "Low"
    whatWouldChangeMyMind: outcome === 'NON_VENTURE_VIABLE' 
      ? generateWhatWouldChangeMyMind(idea, gateResults)
      : undefined,
    summary: outcome === 'REJECTED'
      ? 'This idea does not clear the initial bar for serious consideration.'
      : outcome === 'NON_VENTURE_VIABLE'
      ? 'This idea is viable as a product but unlikely to meet venture-scale expectations.'
      : 'This idea needs more validation and clearer differentiation to be venture-scale.',
  };
}

/**
 * Helper to convert questions to statements
 */
function convertQuestionToStatement(text: string): string {
  if (text.trim().endsWith('?')) {
    return text.trim().slice(0, -1) + '.';
  }
  return text;
}

/**
 * Tighten objection phrasing to be declarative, grammatically clean, and investor-native
 */
function tightenObjectionPhrasing(text: string, idea: IdeaSubmission): string {
  let tightened = text.trim();
  
  // Remove weak qualifiers
  tightened = tightened
    .replace(/\bseems\b/gi, 'does not')
    .replace(/\bappears\b/gi, 'does not')
    .replace(/\bmay\s+not\b/gi, 'does not')
    .replace(/\bcould\s+not\b/gi, 'does not');
  
  // Strengthen declarative statements
  tightened = tightened
    .replace(/\bis\s+unlikely\s+to\b/gi, 'does not')
    .replace(/\bwill\s+not\s+likely\b/gi, 'will not')
    .replace(/\bis\s+not\s+likely\b/gi, 'is not');
  
  // Ensure proper capitalization
  if (tightened.length > 0 && tightened[0] === tightened[0].toLowerCase()) {
    tightened = tightened[0].toUpperCase() + tightened.slice(1);
  }
  
  // Ensure it ends with a period
  if (!tightened.endsWith('.') && !tightened.endsWith('!')) {
    tightened += '.';
  }
  
  return tightened;
}

function generateFallbackDeckReport(deckText: string, ruleBasedAnalysis: any): DeckReport {
  return {
    overallScore: ruleBasedAnalysis.clarityScore,
    slideBySlide: [],
    whatInvestorsWillAsk: [
      'What is your customer acquisition cost?',
      'How do you defend against competition?',
      'What is your path to profitability?',
    ],
    deckAnalysis: ruleBasedAnalysis,
    summary: 'Deck structure analysis completed. AI analysis unavailable.',
  };
}

