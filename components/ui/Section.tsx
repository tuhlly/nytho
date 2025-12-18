import { ReactNode } from 'react';

interface SectionProps {
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Section({ title, children, className = '' }: SectionProps) {
  return (
    <section className={`${className}`}>
      {title && (
        <div className="mb-6">
          <h2 className="text-2xl font-serif font-semibold text-zinc-900 mb-2">{title}</h2>
          <div className="border-b border-zinc-200"></div>
        </div>
      )}
      <div>{children}</div>
    </section>
  );
}

