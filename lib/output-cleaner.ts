/**
 * Post-processing utilities to clean AI output
 */

/**
 * Detect and replace repeated long phrases with shorter references
 */
export function reduceRepetition(text: string, idea: {
  targetCustomer: string;
  distributionStrategy: string;
  oneLineIdea: string;
}): string {
  let cleaned = text;

  // Extract key phrases that might be repeated
  const targetCustomer = idea.targetCustomer.trim();
  const distribution = idea.distributionStrategy.trim();
  const ideaPhrase = idea.oneLineIdea.trim();

  // Replace subsequent mentions of target customer (if > 20 chars)
  if (targetCustomer.length > 20) {
    const customerRegex = new RegExp(
      targetCustomer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'gi'
    );
    let matches = 0;
    cleaned = cleaned.replace(customerRegex, (match) => {
      matches++;
      if (matches === 1) {
        return match; // Keep first mention
      }
      // Replace with shorter reference
      if (targetCustomer.toLowerCase().includes('business') || targetCustomer.toLowerCase().includes('company')) {
        return 'this customer segment';
      } else if (targetCustomer.toLowerCase().includes('team') || targetCustomer.toLowerCase().includes('users')) {
        return 'these teams';
      } else {
        return 'this audience';
      }
    });
  }

  // Replace subsequent mentions of distribution strategy (if > 30 chars)
  if (distribution.length > 30) {
    const distRegex = new RegExp(
      distribution.substring(0, 30).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'gi'
    );
    let matches = 0;
    cleaned = cleaned.replace(distRegex, (match) => {
      matches++;
      if (matches === 1) {
        return match;
      }
      return 'this distribution approach';
    });
  }

  return cleaned;
}

/**
 * Remove speculative time estimates entirely
 */
export function removeTimeEstimates(text: string): string {
  return text
    .replace(/\bcould build in \d+ months?\b/gi, 'could plausibly add this functionality')
    .replace(/\bin \d+ months?\b/gi, '')
    .replace(/\bwithin \d+ months?\b/gi, '')
    .replace(/\b\d+ months? to build\b/gi, 'plausible to build')
    .replace(/\b\d+ weeks? to\b/gi, '')
    .replace(/\b\d+ days? to\b/gi, '')
    .replace(/\b\d+ months?\b/gi, '') // Remove standalone month references (e.g., "3 months")
    .replace(/\b\d+ weeks?\b/gi, '') // Remove standalone week references
    .replace(/\b\d+ days?\b/gi, '') // Remove standalone day references
    .replace(/\s+/g, ' ') // Clean up extra spaces
    .trim();
}

/**
 * Expand common abbreviations
 */
export function expandAbbreviations(text: string): string {
  const abbreviations: Record<string, string> = {
    '\\besp\\b': 'especially',
    '\\betc\\b': 'etcetera',
    '\\bi\\.e\\.\\b': 'that is',
    '\\be\\.g\\.\\b': 'for example',
    '\\bvs\\.\\b': 'versus',
    '\\bw/\\b': 'with',
    '\\bw/o\\b': 'without',
    '\\bmar\\b': 'marketing', // Fix "mar" abbreviation
    '\\bapprox\\b': 'approximately',
    '\\bmin\\b': 'minimum',
    '\\bmax\\b': 'maximum',
    '\\brep\\b': 'representative',
    '\\bprof\\b': 'professional',
  };
  
  let cleaned = text;
  Object.entries(abbreviations).forEach(([pattern, expansion]) => {
    cleaned = cleaned.replace(new RegExp(pattern, 'gi'), expansion);
  });
  
  return cleaned;
}

/**
 * Fix truncated text (words cut off mid-character)
 * Common patterns: "content mar" -> "content marketing", "then c" -> "then"
 */
export function fixTruncatedText(text: string): string {
  const validShortWords = new Set(['a', 'an', 'in', 'on', 'at', 'to', 'of', 'is', 'it', 'we', 'as', 'if', 'or', 'be', 'do', 'go', 'up', 'so', 'no', 'my', 'me', 'he', 'hi', 'ok', 'am', 'id']);
  
  let cleaned = text;
  
  // Fix common truncation patterns with context-aware replacements
  const truncationFixes: Array<[RegExp, string]> = [
    [/\bcontent\s+mar\b/gi, 'content marketing'],
    [/\bdistributio\b/gi, 'distribution'],
    [/\bmarketi\b/gi, 'marketing'],
    [/\bcompetit\b/gi, 'competition'],
    [/\bdifferentiatio\b/gi, 'differentiation'],
    [/\bacquisi\b/gi, 'acquisition'],
    [/\bretentio\b/gi, 'retention'],
    [/\bmonetizatio\b/gi, 'monetization'],
  ];
  
  truncationFixes.forEach(([pattern, replacement]) => {
    cleaned = cleaned.replace(pattern, replacement);
  });
  
  // Fix patterns like "then c" -> "then" (remove incomplete word)
  cleaned = cleaned.replace(/\b(\w{1,2})\s+([a-z])(?=\s|$)/g, (match, shortWord, nextChar) => {
    if (validShortWords.has(shortWord.toLowerCase())) {
      return match; // Keep valid short words
    }
    // Likely truncated, remove the incomplete word
    return nextChar;
  });
  
  // Normalize whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  
  return cleaned;
}

/**
 * Fix capitalization consistency and normalize professional terms
 */
export function fixCapitalization(text: string): string {
  let cleaned = text;
  
  // Ensure sentences start with capital letters
  cleaned = cleaned
    .replace(/([.!?]\s+)([a-z])/g, (match, punct, letter) => {
      return punct + letter.toUpperCase();
    })
    // Fix common lowercase starts
    .replace(/^([a-z])/, (match, letter) => letter.toUpperCase());
  
  // Normalize professional terms (e.g., "Series A", "B2B", "SaaS")
  const professionalTerms: Array<[RegExp, string]> = [
    [/\bseries\s+a\b/gi, 'Series A'],
    [/\bseries\s+b\b/gi, 'Series B'],
    [/\bseries\s+c\b/gi, 'Series C'],
    [/\bb2b\b/gi, 'B2B'],
    [/\bb2c\b/gi, 'B2C'],
    [/\bsaas\b/gi, 'SaaS'],
    [/\bapi\b/gi, 'API'],
    [/\bmrr\b/gi, 'MRR'],
    [/\barr\b/gi, 'ARR'],
    [/\bcac\b/gi, 'CAC'],
    [/\bltv\b/gi, 'LTV'],
    [/\btam\b/gi, 'TAM'],
    [/\bsam\b/gi, 'SAM'],
    [/\bsom\b/gi, 'SOM'],
  ];
  
  professionalTerms.forEach(([pattern, replacement]) => {
    cleaned = cleaned.replace(pattern, replacement);
  });
  
  // Capitalize proper nouns (company names)
  const properNouns: Array<[RegExp, string]> = [
    [/\bgoogle\b/gi, 'Google'],
    [/\bmeta\b/gi, 'Meta'],
    [/\bfacebook\b/gi, 'Facebook'],
    [/\bapple\b/gi, 'Apple'],
    [/\bmicrosoft\b/gi, 'Microsoft'],
    [/\bamazon\b/gi, 'Amazon'],
    [/\bnotion\b/gi, 'Notion'],
    [/\bslack\b/gi, 'Slack'],
    [/\bnetflix\b/gi, 'Netflix'],
    [/\bspotify\b/gi, 'Spotify'],
    [/\bairbnb\b/gi, 'Airbnb'],
    [/\buber\b/gi, 'Uber'],
    [/\btiktok\b/gi, 'TikTok'],
    [/\byoutube\b/gi, 'YouTube'],
    [/\btwitter\b/gi, 'Twitter'],
    [/\bx\b/gi, 'X'], // Only if context suggests it's the company
    [/\binstagram\b/gi, 'Instagram'],
  ];
  
  properNouns.forEach(([pattern, replacement]) => {
    cleaned = cleaned.replace(pattern, replacement);
  });
  
  return cleaned;
}

/**
 * Remove duplicate target customer repetition (more aggressive)
 * Tracks first mention across all sections
 */
let firstCustomerMentionUsed = false;

export function resetCustomerMentionTracking(): void {
  firstCustomerMentionUsed = false;
}

export function removeDuplicateRepetition(text: string, targetCustomer: string): string {
  if (!targetCustomer || targetCustomer.length < 15) {
    return text;
  }

  const customerWords = targetCustomer.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  if (customerWords.length < 2) {
    return text;
  }

  // Build regex pattern that matches the full customer description
  // Match 3-4 key words from the customer description
  const keyWords = customerWords.slice(0, Math.min(4, customerWords.length));
  const customerRegex = new RegExp(
    keyWords.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'),
    'gi'
  );

  return text.replace(customerRegex, (match) => {
    if (!firstCustomerMentionUsed) {
      firstCustomerMentionUsed = true;
      return match; // Keep first mention
    }
    // Replace with shorter reference based on customer type
    const customerLower = targetCustomer.toLowerCase();
    if (customerLower.includes('business') || customerLower.includes('company') || customerLower.includes('enterprise') || customerLower.includes('b2b')) {
      return 'this customer segment';
    } else if (customerLower.includes('team') || customerLower.includes('users') || customerLower.includes('founder') || customerLower.includes('startup')) {
      return 'these teams';
    } else {
      return 'this audience';
    }
  });
}

/**
 * Convert questions to assertive statements
 */
export function convertQuestionsToStatements(text: string): string {
  let converted = text.trim();
  
  // Convert common question patterns to statements
  converted = converted
    .replace(/^What\s+(.+)\?$/gi, 'No clear evidence of $1.')
    .replace(/^How\s+(.+)\?$/gi, 'The mechanism for $1 is unclear.')
    .replace(/^Why\s+(.+)\?$/gi, 'The rationale for $1 is not evident.')
    .replace(/^Where\s+(.+)\?$/gi, 'The source of $1 is unspecified.')
    .replace(/^When\s+(.+)\?$/gi, 'The timeline for $1 is undefined.')
    .replace(/^Who\s+(.+)\?$/gi, 'The responsible party for $1 is unspecified.');
  
  // Convert any remaining question marks to periods
  if (converted.endsWith('?')) {
    converted = converted.slice(0, -1) + '.';
  }
  
  // Ensure it starts with a capital letter
  if (converted.length > 0 && converted[0] === converted[0].toLowerCase()) {
    converted = converted[0].toUpperCase() + converted.slice(1);
  }
  
  return converted;
}

/**
 * Validate output integrity
 */
export function validateOutput(report: {
  summary?: string;
  investorObjections?: string[];
  typicalFailurePath?: string[];
  hardTruth?: string;
  whatWouldChangeMyMind?: string[];
  topRisks?: {
    market?: string;
    execution?: string;
    investorAppeal?: string;
    featureRisk?: { rationale?: string };
  };
}): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Check for truncated words (words ending mid-character, common in AI outputs)
  const textToCheck = [
    report.summary,
    report.hardTruth,
    ...(report.investorObjections || []),
    ...(report.typicalFailurePath || []),
    ...(report.whatWouldChangeMyMind || []),
    report.topRisks?.market,
    report.topRisks?.execution,
    report.topRisks?.investorAppeal,
    report.topRisks?.featureRisk?.rationale,
  ].filter(Boolean).join(' ');

  // Check for truncated words (very short words that look cut off)
  if (/\b\w{1,2}\s+[a-z]/.test(textToCheck)) {
    const matches = textToCheck.match(/\b\w{1,2}\s+[a-z]/g);
    if (matches && matches.some(m => !['a ', 'an', 'in', 'on', 'at', 'to', 'of', 'is', 'it', 'we', 'as', 'if'].includes(m.trim().toLowerCase()))) {
      errors.push('Possible truncated words detected');
    }
  }

  // Check for duplicated punctuation
  if (/[.,!?]{3,}/.test(textToCheck)) {
    errors.push('Duplicated punctuation detected');
  }

  // Check for placeholder content
  const placeholderPatterns = [
    /similar (successful|failed) startup \d+/i,
    /placeholder/i,
    /example \d+/i,
    /lorem ipsum/i,
  ];
  placeholderPatterns.forEach(pattern => {
    if (pattern.test(textToCheck)) {
      errors.push('Placeholder content detected');
    }
  });

  // Check for repeated headings (same text appearing multiple times as headings)
  const headings = [
    report.topRisks?.market,
    report.topRisks?.execution,
    report.topRisks?.investorAppeal,
  ].filter(Boolean);
  const uniqueHeadings = new Set(headings);
  if (headings.length > uniqueHeadings.size) {
    errors.push('Repeated risk headings detected');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Fix common typos and grammatical errors
 */
export function fixTypos(text: string): string {
  let cleaned = text;
  
  // Common typos
  const typos: Array<[RegExp, string]> = [
    [/\bdrives\b/gi, 'drivers'], // "drives" → "drivers" (context-dependent, but common error)
    [/\bteh\b/gi, 'the'],
    [/\badn\b/gi, 'and'],
    [/\btaht\b/gi, 'that'],
    [/\bhte\b/gi, 'the'],
    [/\bwaht\b/gi, 'what'],
    [/\bthsi\b/gi, 'this'],
    [/\bthier\b/gi, 'their'],
    [/\btehre\b/gi, 'there'],
    [/\byoru\b/gi, 'your'],
  ];
  
  typos.forEach(([pattern, replacement]) => {
    cleaned = cleaned.replace(pattern, replacement);
  });
  
  // Fix apostrophe errors
  cleaned = cleaned
    .replace(/\bdoesnt\b/gi, "doesn't")
    .replace(/\bwont\b/gi, "won't")
    .replace(/\bcant\b/gi, "can't")
    .replace(/\bisnt\b/gi, "isn't")
    .replace(/\barent\b/gi, "aren't")
    .replace(/\bhavent\b/gi, "haven't")
    .replace(/\bhasnt\b/gi, "hasn't")
    .replace(/\bwouldnt\b/gi, "wouldn't")
    .replace(/\bcouldnt\b/gi, "couldn't")
    .replace(/\bshouldnt\b/gi, "shouldn't");
  
  // Fix pluralization errors (common AI mistakes)
  cleaned = cleaned
    .replace(/\bcompanys\b/gi, "companies")
    .replace(/\bcompanie\b/gi, "companies");
  
  return cleaned;
}

/**
 * Mandatory text sanitation pass
 */
export function sanitizeText(text: string): string {
  return fixTypos(
    fixCapitalization(
      expandAbbreviations(
        fixTruncatedText(text)
      )
    )
  );
}

/**
 * Clean all text fields in a report
 */
export function cleanReportOutput(
  report: {
    summary?: string;
    investorObjections?: string[];
    typicalFailurePath?: string[];
    hardTruth?: string;
    whatWouldChangeMyMind?: string[];
    topRisks?: {
      market?: string;
      execution?: string;
      investorAppeal?: string;
      featureRisk?: { rationale?: string };
    };
  },
  idea: {
    targetCustomer: string;
    distributionStrategy: string;
    oneLineIdea: string;
  }
): typeof report {
  const cleaned = { ...report };
  
  // Reset customer mention tracking for this report
  resetCustomerMentionTracking();

  const cleanText = (text: string): string => {
    return sanitizeText(
      removeDuplicateRepetition(
        removeTimeEstimates(
          reduceRepetition(text, idea)
        ),
        idea.targetCustomer
      )
    );
  };
  
  // Convert objections to statements (not questions)
  if (cleaned.investorObjections) {
    cleaned.investorObjections = cleaned.investorObjections.map(obj => {
      const cleanedObj = cleanText(obj);
      return convertQuestionsToStatements(cleanedObj);
    });
  }
  
  if (cleaned.summary) {
    cleaned.summary = cleanText(cleaned.summary);
  }

  if (cleaned.hardTruth) {
    cleaned.hardTruth = cleanText(cleaned.hardTruth);
  }

  if (cleaned.investorObjections) {
    cleaned.investorObjections = cleaned.investorObjections.map(obj => {
      const cleanedObj = cleanText(obj);
      return convertQuestionsToStatements(cleanedObj);
    });
  }

  if (cleaned.typicalFailurePath) {
    cleaned.typicalFailurePath = cleaned.typicalFailurePath.map(step => cleanText(step));
  }
  
  if (cleaned.whatWouldChangeMyMind) {
    cleaned.whatWouldChangeMyMind = cleaned.whatWouldChangeMyMind.map((item: string) => cleanText(item));
  }

  if (cleaned.topRisks) {
    if (cleaned.topRisks.market) {
      cleaned.topRisks.market = cleanText(cleaned.topRisks.market);
    }
    if (cleaned.topRisks.execution) {
      cleaned.topRisks.execution = cleanText(cleaned.topRisks.execution);
    }
    if (cleaned.topRisks.investorAppeal) {
      cleaned.topRisks.investorAppeal = cleanText(cleaned.topRisks.investorAppeal);
    }
    if (cleaned.topRisks.featureRisk?.rationale) {
      cleaned.topRisks.featureRisk.rationale = cleanText(cleaned.topRisks.featureRisk.rationale);
    }
  }

  return cleaned;
}

