import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Section } from "@/components/ui/Section";

export default function Home() {
  return (
    <AppShell>
      <div className="mb-12">
        <h1 className="text-4xl font-serif font-bold text-zinc-900 mb-4">
          What investors will actually think of your startup.
        </h1>
        <p className="text-lg text-zinc-600 mb-2">
          Brutally honest feedback on your idea and pitch deck — before you fundraise.
        </p>
        <p className="text-base font-medium text-zinc-900">
          This matters more than anything else.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-12">
        <Link
          href="/idea-check"
          className="block p-6 border border-zinc-200 rounded-2xl hover:border-zinc-300 transition-colors bg-white"
        >
          <h3 className="text-xl font-serif font-semibold text-zinc-900 mb-3">
            Idea Reality Check
          </h3>
          <p className="text-zinc-600 mb-4 text-sm leading-relaxed">
            Submit your startup idea and get a viability score, top risks, 
            investor objections, and why similar ideas usually fail.
          </p>
          <div className="text-sm text-zinc-500">
            → Analyze your idea
          </div>
        </Link>

        <Link
          href="/deck-check"
          className="block p-6 border border-zinc-200 rounded-2xl hover:border-zinc-300 transition-colors bg-white"
        >
          <h3 className="text-xl font-serif font-semibold text-zinc-900 mb-3">
            Pitch Deck Reality Check
          </h3>
          <p className="text-zinc-600 mb-4 text-sm leading-relaxed">
            Upload your pitch deck PDF and get slide-by-slide critique, 
            missing elements, and what investors will actually ask you.
          </p>
          <div className="text-sm text-zinc-500">
            → Analyze your deck
          </div>
        </Link>
      </div>

      <Section title="What you'll get">
        <ul className="space-y-2 text-zinc-700 text-sm">
          <li>• Overall viability score (0-100)</li>
          <li>• Top 3 risks (market, execution, investor appeal)</li>
          <li>• Common investor objections (phrased like real VCs)</li>
          <li>• Why this idea usually fails</li>
          <li>• Comparable startup examples</li>
          <li>• Slide-by-slide critique (for decks)</li>
          <li>• Consistency check between idea and deck</li>
        </ul>
      </Section>
    </AppShell>
  );
}
