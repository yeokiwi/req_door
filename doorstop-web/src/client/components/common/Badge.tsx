import React from 'react';

interface BadgeProps {
  label: string;
  variant?: 'approved' | 'draft' | 'deprecated' | 'high' | 'critical' | 'medium' | 'low' | 'default';
  size?: 'sm' | 'md';
}

const variantClasses: Record<string, string> = {
  approved: 'bg-teal-500/20 text-teal-400',
  draft: 'bg-gray-500/20 text-gray-400',
  deprecated: 'bg-red-500/20 text-red-400',
  high: 'bg-red-500/20 text-red-400',
  critical: 'bg-red-600/30 text-red-400',
  medium: 'bg-amber-500/20 text-amber-400',
  low: 'bg-blue-500/20 text-blue-400',
  default: 'bg-gray-500/20 text-gray-400',
};

function getVariant(label: string): string {
  const lower = label.toLowerCase();
  if (lower in variantClasses) return lower;
  return 'default';
}

export function Badge({ label, variant, size = 'sm' }: BadgeProps) {
  const v = variant || getVariant(label);
  const cls = variantClasses[v] || variantClasses.default;
  const sizeCls = size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-3 py-1';

  return (
    <span className={`inline-flex items-center rounded-full font-semibold uppercase tracking-wide ${cls} ${sizeCls}`}>
      {label}
    </span>
  );
}
