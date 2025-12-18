'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { Section } from '@/components/ui/Section';
import { Metric } from '@/components/ui/Metric';
import { Callout } from '@/components/ui/Callout';
import { Quote } from '@/components/ui/Quote';
import { Divider } from '@/components/ui/Divider';
import { IdeaReport, DeckReport, ConsistencyCheck } from '@/lib/types';
import { getGateFailureCount } from '@/lib/idea-gates';

function ReportContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reportType = searchParams.get('type');
  const [ideaReport, setIdeaReport] = useState<IdeaReport | null>(null);
  const [deckReport, setDeckReport] = useState<DeckReport | null>(null);
  const [consistencyCheck, setConsistencyCheck] = useState<ConsistencyCheck | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load reports from sessionStorage
    const ideaData = sessionStorage.getItem('ideaReport');
    const deckData = sessionStorage.getItem('deckReport');

    if (reportType === 'idea' && ideaData) {
      setIdeaReport(JSON.parse(ideaData));
      setLoading(false);
    } else if (reportType === 'deck' && deckData) {
      setDeckReport(JSON.parse(deckData));
      setLoading(false);
    } else if (reportType === 'full' && ideaData && deckData) {
      // Full report with both idea and deck
      setIdeaReport(JSON.parse(ideaData));
      setDeckReport(JSON.parse(deckData));
      // Load consistency check if available
      const consistencyData = sessionStorage.getItem('consistencyCheck');
      if (consistencyData) {
        setConsistencyCheck(JSON.parse(consistencyData));
      }
      setLoading(false);
    } else {
      // No report found, redirect home
      router.push('/');
    }
  }, [reportType, router]);

  const handleCheckConsistency = async () => {
    const ideaData = sessionStorage.getItem('ideaSubmission');
    const deckData = sessionStorage.getItem('deckText');
    
    if (!ideaData || !deckData) {
      alert('Cannot check consistency: missing idea or deck data');
      return;
    }

    try {
      const response = await fetch('/api/check-consistency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: JSON.parse(ideaData),
          deckText: deckData,
        }),
      });

      if (!response.ok) {
        throw new Error('Consistency check failed');
      }

      const consistency = await response.json();
      setConsistencyCheck(consistency);
      sessionStorage.setItem('consistencyCheck', JSON.stringify(consistency));
    } catch (error) {
      console.error('Error checking consistency:', error);
      alert('Failed to check consistency. Please try again.');
    }
  };

  const handlePrint = () => {
    window.print();
  };


  if (loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-24">
          <p className="text-zinc-600">Loading report...</p>
        </div>
      </AppShell>
    );
  }

  const reportDate = new Date().toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  return (
    <AppShell>
      {/* Memo Header */}
      <div className="mb-12 pb-8 border-b border-zinc-200">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h1 className="text-3xl font-serif font-bold text-zinc-900 mb-2">
              {reportType === 'idea' ? 'Idea Reality Check' : 'Pitch Deck Reality Check'}
            </h1>
            <p className="text-zinc-600 text-sm">
              Investment Analysis Memo
            </p>
          </div>
          <button
            onClick={handlePrint}
            className="no-print px-4 py-2 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors text-sm"
          >
            Download as PDF
          </button>
        </div>
        <p className="text-sm text-zinc-500">
          Generated {reportDate}
        </p>
      </div>

      {ideaReport && (
        <div className="space-y-12">
          {/* Initial Screening Result (only if gates failed) */}
          {ideaReport.gateResults && ideaReport.outcomeClassification && ideaReport.outcomeClassification !== 'VENTURE_VIABLE' && (
            <Section title="Initial Screening Result">
              <div className="space-y-3 mb-4">
                <div className="flex items-start gap-3">
                  <span className={`font-mono text-sm ${ideaReport.gateResults.buyerReality.passed ? 'text-emerald-700' : 'text-red-700'}`}>
                    {ideaReport.gateResults.buyerReality.passed ? 'PASS' : 'FAIL'}
                  </span>
                  <div className="flex-1">
                    <span className="font-medium text-zinc-900">Buyer Reality: </span>
                    {ideaReport.gateResults.buyerReality.passed ? (
                      <span className="text-zinc-600">Target customer and pricing align with buyer willingness to pay.</span>
                    ) : (
                      <span className="text-zinc-700">{ideaReport.gateResults.buyerReality.reason}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className={`font-mono text-sm ${ideaReport.gateResults.ventureShape.passed ? 'text-emerald-700' : 'text-red-700'}`}>
                    {ideaReport.gateResults.ventureShape.passed ? 'PASS' : 'FAIL'}
                  </span>
                  <div className="flex-1">
                    <span className="font-medium text-zinc-900">Venture Shape: </span>
                    {ideaReport.gateResults.ventureShape.passed ? (
                      <span className="text-zinc-600">Idea has credible path to large outcome.</span>
                    ) : (
                      <span className="text-zinc-700">{ideaReport.gateResults.ventureShape.reason}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className={`font-mono text-sm ${ideaReport.gateResults.coherence.passed ? 'text-emerald-700' : 'text-red-700'}`}>
                    {ideaReport.gateResults.coherence.passed ? 'PASS' : 'FAIL'}
                  </span>
                  <div className="flex-1">
                    <span className="font-medium text-zinc-900">Idea Coherence: </span>
                    {ideaReport.gateResults.coherence.passed ? (
                      <span className="text-zinc-600">Pricing, customer, and distribution align logically.</span>
                    ) : (
                      <span className="text-zinc-700">{ideaReport.gateResults.coherence.reason}</span>
                    )}
                  </div>
                </div>
              </div>
              {ideaReport.gateInterpretation && (
                <Callout variant={ideaReport.outcomeClassification === 'REJECTED' ? 'risk' : 'info'}>
                  <p className="text-sm font-medium">{ideaReport.gateInterpretation}</p>
                </Callout>
              )}
            </Section>
          )}

          {/* Score Strip */}
          <div className="grid grid-cols-3 gap-6 pb-8 border-b border-zinc-200">
            <Metric 
              label="Viability Score" 
              value={`${ideaReport.viabilityScore}/100`}
            />
            <Metric 
              label="Market Risk" 
              value="High"
              delta="See details below"
            />
            <Metric 
              label="Investor Appeal" 
              value="Medium"
              delta="See details below"
            />
          </div>

          {/* Summary */}
          <Section title="Executive Summary">
            <p className="text-zinc-700 leading-relaxed">{ideaReport.summary}</p>
          </Section>

          {/* Top Risks */}
          <Section title="Key Risks">
            <div className="space-y-4">
              <Callout variant="risk">
                <h3 className="font-semibold text-zinc-900 mb-1">Market Risk</h3>
                <p className="text-sm">{ideaReport.topRisks.market}</p>
              </Callout>
              <Callout variant="risk">
                <h3 className="font-semibold text-zinc-900 mb-1">Execution Risk</h3>
                <p className="text-sm">{ideaReport.topRisks.execution}</p>
              </Callout>
              <Callout variant="risk">
                <h3 className="font-semibold text-zinc-900 mb-1">Investor Appeal Risk</h3>
                <p className="text-sm">{ideaReport.topRisks.investorAppeal}</p>
              </Callout>
              {ideaReport.topRisks.featureRisk && (
                <Callout variant="risk">
                  <h3 className="font-semibold text-zinc-900 mb-1">
                    Feature Risk: {ideaReport.topRisks.featureRisk.level}
                  </h3>
                  <p className="text-sm">{ideaReport.topRisks.featureRisk.rationale}</p>
                </Callout>
              )}
            </div>
          </Section>

          {/* Investor Objections */}
          <Section title="Common Investor Objections">
            <div className="space-y-4">
              {ideaReport.investorObjections.map((objection, i) => (
                <Quote key={i} className="text-sm">
                  {objection}
                </Quote>
              ))}
            </div>
          </Section>

          {/* Typical Failure Path */}
          <Section title="Typical Failure Path">
            <ul className="space-y-2 text-sm text-zinc-700">
              {ideaReport.typicalFailurePath?.map((step, i) => (
                <li key={i}>• {step}</li>
              ))}
            </ul>
          </Section>

          {/* Hard Truth / Rejection Reason */}
          <Section title={ideaReport.outcomeClassification === 'REJECTED' ? 'Why This Is Quickly Rejected' : "Hard Truth Investors Won't Say Out Loud"}>
            <p className="text-zinc-700 leading-relaxed">{ideaReport.hardTruth}</p>
          </Section>

          {/* What Would Change My Mind (only for NON_VENTURE_VIABLE) */}
          {ideaReport.outcomeClassification === 'NON_VENTURE_VIABLE' && ideaReport.whatWouldChangeMyMind && (
            <Section title="What Would Change My Mind">
              <ul className="space-y-2 text-sm text-zinc-700">
                {ideaReport.whatWouldChangeMyMind.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </Section>
          )}

          {/* Comparable Startups */}
          <Section title="Comparable Startups">
            {ideaReport.comparableStartups.successful.length > 0 || ideaReport.comparableStartups.failed.length > 0 ? (
              <div className="grid md:grid-cols-2 gap-6">
                {ideaReport.comparableStartups.successful.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-emerald-700 mb-3 text-sm">Successful Examples</h3>
                    <ul className="space-y-2 text-sm text-zinc-700">
                      {ideaReport.comparableStartups.successful.map((startup, i) => (
                        <li key={i}>• {startup}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {ideaReport.comparableStartups.failed.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-red-600 mb-3 text-sm">Failed Examples</h3>
                    <ul className="space-y-2 text-sm text-zinc-700">
                      {ideaReport.comparableStartups.failed.map((startup, i) => (
                        <li key={i}>• {startup}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-zinc-600 italic">
                No strong public comparables; most attempts fail quietly or get absorbed as features.
              </p>
            )}
          </Section>
        </div>
      )}

      {deckReport && (
        <div className="space-y-12">
          {/* Score Strip */}
          <div className="grid grid-cols-3 gap-6 pb-8 border-b border-zinc-200">
            <Metric 
              label="Pitch Readiness" 
              value={`${deckReport.overallScore}/100`}
            />
            <Metric 
              label="Structure Score" 
              value={`${deckReport.deckAnalysis.clarityScore}/100`}
            />
            <Metric 
              label="Missing Slides" 
              value={deckReport.deckAnalysis.missingSlides.length}
            />
          </div>

          {/* Summary */}
          <Section title="Executive Summary">
            <p className="text-zinc-700 leading-relaxed">{deckReport.summary}</p>
          </Section>

          {/* Deck Structure */}
          <Section title="Deck Structure">
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold text-emerald-700 mb-3 text-sm">Present Slides</h3>
                <ul className="space-y-1 text-sm text-zinc-700">
                  {deckReport.deckAnalysis.slideOrder.present.map((slide, i) => (
                    <li key={i}>• {slide}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-red-600 mb-3 text-sm">Missing Slides</h3>
                <ul className="space-y-1 text-sm text-zinc-700">
                  {deckReport.deckAnalysis.slideOrder.missing.map((slide, i) => (
                    <li key={i}>• {slide}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Section>

          {/* Red Flags */}
          {deckReport.deckAnalysis.redFlags.length > 0 && (
            <Section title="Red Flags">
              <div className="space-y-2">
                {deckReport.deckAnalysis.redFlags.map((flag, i) => (
                  <Callout key={i} variant="risk">
                    <p className="text-sm">{flag}</p>
                  </Callout>
                ))}
              </div>
            </Section>
          )}

          {/* What Investors Will Ask */}
          <Section title="What Investors Will Ask">
            <div className="space-y-4">
              {deckReport.whatInvestorsWillAsk.map((question, i) => (
                <Quote key={i} className="text-sm">
                  {question}
                </Quote>
              ))}
            </div>
          </Section>

          {/* Slide-by-Slide */}
          {deckReport.slideBySlide && deckReport.slideBySlide.length > 0 && (
            <Section title="Slide-by-Slide Critique">
              <div className="space-y-6">
                {deckReport.slideBySlide.map((slide, i) => (
                  <div key={i} className="pb-6 border-b border-zinc-200 last:border-0">
                    <div className="flex justify-between items-start mb-3">
                      <h3 className="font-semibold text-zinc-900 text-sm">
                        {slide.slideNumber}. {slide.slideType}
                      </h3>
                      <span className="text-xs text-zinc-500 font-mono">Clarity: {slide.clarity}/100</span>
                    </div>
                    <p className="text-sm text-zinc-700 mb-3 leading-relaxed">{slide.critique}</p>
                    {slide.rewriteSuggestions.length > 0 && (
                      <div>
                        <h4 className="font-medium text-zinc-900 mb-2 text-xs">Rewrite Suggestions:</h4>
                        <ul className="space-y-1 text-xs text-zinc-600">
                          {slide.rewriteSuggestions.map((suggestion, j) => (
                            <li key={j}>• {suggestion}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>
      )}

      {/* Consistency Check */}
      {ideaReport && deckReport && !consistencyCheck && (
        <div className="mt-12 pt-8 border-t border-zinc-200">
          <Callout variant="info">
            <h2 className="font-semibold text-zinc-900 mb-2 text-sm">Consistency Check</h2>
            <p className="text-sm text-zinc-700 mb-4">
              Compare your idea submission with your pitch deck to find contradictions and misalignments.
            </p>
            <button
              onClick={handleCheckConsistency}
              className="no-print px-4 py-2 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors text-sm"
            >
              Run Consistency Check
            </button>
          </Callout>
        </div>
      )}

      {/* Consistency Check Results */}
      {consistencyCheck && (
        <Section title="Consistency Check">
          {consistencyCheck.contradictions.length > 0 && (
            <div className="mb-6">
              <h3 className="font-semibold text-red-600 mb-3 text-sm">Contradictions</h3>
              <div className="space-y-2">
                {consistencyCheck.contradictions.map((c, i) => (
                  <Callout key={i} variant="risk">
                    <p className="text-sm">{c}</p>
                  </Callout>
                ))}
              </div>
            </div>
          )}
          {consistencyCheck.misalignments.length > 0 && (
            <div className="mb-6">
              <h3 className="font-semibold text-blue-700 mb-3 text-sm">Misalignments</h3>
              <div className="space-y-2">
                {consistencyCheck.misalignments.map((m, i) => (
                  <Callout key={i} variant="info">
                    <p className="text-sm">{m}</p>
                  </Callout>
                ))}
              </div>
            </div>
          )}
          {consistencyCheck.unsupportedClaims.length > 0 && (
            <div className="mb-6">
              <h3 className="font-semibold text-red-600 mb-3 text-sm">Unsupported Claims</h3>
              <div className="space-y-2">
                {consistencyCheck.unsupportedClaims.map((c, i) => (
                  <Callout key={i} variant="risk">
                    <p className="text-sm">{c}</p>
                  </Callout>
                ))}
              </div>
            </div>
          )}
          {consistencyCheck.overstatedMarkets.length > 0 && (
            <div className="mb-6">
              <h3 className="font-semibold text-red-600 mb-3 text-sm">Overstated Markets</h3>
              <div className="space-y-2">
                {consistencyCheck.overstatedMarkets.map((m, i) => (
                  <Callout key={i} variant="risk">
                    <p className="text-sm">{m}</p>
                  </Callout>
                ))}
              </div>
            </div>
          )}
          {consistencyCheck.contradictions.length === 0 &&
            consistencyCheck.misalignments.length === 0 &&
            consistencyCheck.unsupportedClaims.length === 0 &&
            consistencyCheck.overstatedMarkets.length === 0 && (
              <Callout variant="success">
                <p className="text-sm">No major inconsistencies found between your idea and deck.</p>
              </Callout>
            )}
        </Section>
      )}
    </AppShell>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={
      <AppShell>
        <div className="flex items-center justify-center py-24">
          <p className="text-zinc-600">Loading report...</p>
        </div>
      </AppShell>
    }>
      <ReportContent />
    </Suspense>
  );
}
