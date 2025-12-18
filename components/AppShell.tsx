import Link from 'next/link';
import { ReactNode } from 'react';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="max-w-3xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <Link href="/" className="text-lg font-serif font-semibold text-zinc-900 hover:text-zinc-700">
              Investor Reality Check
            </Link>
            <nav className="flex gap-6">
              <Link href="/idea-check" className="text-sm text-zinc-600 hover:text-zinc-900">
                Idea Check
              </Link>
              <Link href="/deck-check" className="text-sm text-zinc-600 hover:text-zinc-900">
                Deck Check
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12">
        {children}
      </main>

      <footer className="border-t border-zinc-200 mt-16 bg-white">
        <div className="max-w-3xl mx-auto px-6 py-6">
          <p className="text-sm text-zinc-500 text-center">
            Not investment or legal advice.
          </p>
        </div>
      </footer>
    </div>
  );
}

