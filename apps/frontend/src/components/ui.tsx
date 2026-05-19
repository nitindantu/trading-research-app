import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...args: any[]) => twMerge(clsx(args));

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('bg-card border border-border rounded-lg p-4', className)}>{children}</div>;
}

export function Badge({ children, color = 'accent' }: { children: React.ReactNode; color?: string }) {
  const colors: Record<string, string> = {
    accent: 'text-accent border-accent bg-accent/10',
    green:  'text-green border-green bg-green/10',
    red:    'text-red border-red bg-red/10',
    yellow: 'text-yellow border-yellow bg-yellow/10',
    orange: 'text-orange border-orange bg-orange/10',
    muted:  'text-muted border-border bg-card',
  };
  return (
    <span className={cn('inline-block px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase border rounded', colors[color] || colors.accent)}>
      {children}
    </span>
  );
}

export function VerdictBadge({ verdict }: { verdict: string }) {
  const map: Record<string, string> = { deploy: 'green', watch: 'yellow', caution: 'orange', reject: 'red' };
  return <Badge color={map[verdict] || 'muted'}>{verdict}</Badge>;
}

export function MiniBar({ value, max = 1, color = '#58a6ff' }: { value: number; max?: number; color?: string }) {
  const pct = Math.min(100, Math.max(0, (value / (max + 1e-9)) * 100));
  return (
    <div className="h-1 bg-border rounded-full w-20">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="bg-bg border border-border rounded-lg p-3">
      <div className={cn('text-lg font-bold', color || 'text-accent')}>{value}</div>
      <div className="text-[10px] text-muted uppercase tracking-wider mt-0.5">{label}</div>
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center h-40 text-muted text-sm">
      <div className="animate-pulse">Loading…</div>
    </div>
  );
}

export function SectionTitle({ num, title, sub }: { num: string; title: string; sub?: string }) {
  return (
    <div className="mb-5">
      <div className="text-accent text-xs tracking-widest uppercase mb-0.5">{num}</div>
      <h2 className="text-base font-bold tracking-wider uppercase text-[#e6edf3]">{title}</h2>
      {sub && <div className="text-muted text-[10px] tracking-wider mt-0.5">{sub}</div>}
    </div>
  );
}

export function pct(v: number, d = 1) { return `${(v * 100).toFixed(d)}%`; }
export function fmt(v: number, d = 3) { return isFinite(v) ? v.toFixed(d) : '—'; }
export function colorClass(v: number) { return v > 0 ? 'text-green' : v < 0 ? 'text-red' : 'text-muted'; }
