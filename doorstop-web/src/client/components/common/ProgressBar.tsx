import React from 'react';

interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  color?: 'blue' | 'teal' | 'amber' | 'red';
  showPercent?: boolean;
  height?: number;
}

const colorClasses = {
  blue: 'bg-accent-blue',
  teal: 'bg-accent-teal',
  amber: 'bg-accent-amber',
  red: 'bg-accent-red',
};

export function ProgressBar({ value, max = 100, label, color = 'teal', showPercent = true, height = 6 }: ProgressBarProps) {
  const percent = Math.min(Math.max((value / max) * 100, 0), 100);

  return (
    <div className="w-full">
      {(label || showPercent) && (
        <div className="flex justify-between items-center mb-1">
          {label && <span className="text-xs text-text-secondary">{label}</span>}
          {showPercent && (
            <span className="text-xs font-medium text-text-primary">{percent.toFixed(1)}%</span>
          )}
        </div>
      )}
      <div
        className="w-full bg-bg-tertiary rounded-full overflow-hidden"
        style={{ height }}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClasses[color]}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
