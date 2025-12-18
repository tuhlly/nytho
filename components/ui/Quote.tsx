import { ReactNode } from 'react';

interface QuoteProps {
  children: ReactNode;
  className?: string;
}

export function Quote({ children, className = '' }: QuoteProps) {
  return (
    <blockquote className={`border-l-4 border-zinc-300 pl-4 py-2 italic text-zinc-700 ${className}`}>
      {children}
    </blockquote>
  );
}

