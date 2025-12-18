interface MetricProps {
  label: string;
  value: string | number;
  delta?: string;
  className?: string;
}

export function Metric({ label, value, delta, className = '' }: MetricProps) {
  return (
    <div className={className}>
      <div className="text-sm text-zinc-600 mb-1">{label}</div>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-mono font-semibold text-zinc-900">{value}</span>
        {delta && (
          <span className="text-sm text-zinc-600">{delta}</span>
        )}
      </div>
    </div>
  );
}

