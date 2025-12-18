import { ReactNode } from 'react';

type CalloutVariant = 'risk' | 'success' | 'info' | 'neutral';

interface CalloutProps {
  variant?: CalloutVariant;
  children: ReactNode;
  className?: string;
}

const variantStyles: Record<CalloutVariant, string> = {
  risk: 'bg-red-50 border-red-200 text-red-900',
  success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  info: 'bg-blue-50 border-blue-200 text-blue-900',
  neutral: 'bg-zinc-50 border-zinc-200 text-zinc-900',
};

export function Callout({ variant = 'neutral', children, className = '' }: CalloutProps) {
  return (
    <div className={`callout border rounded-lg p-4 ${variantStyles[variant]} ${className}`}>
      {children}
    </div>
  );
}

