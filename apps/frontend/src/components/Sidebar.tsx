import { NavLink } from 'react-router-dom';
import { LayoutDashboard, BarChart3, Briefcase, Activity, TrendingUp, GitMerge, Network, Layers } from 'lucide-react';
import { cn } from './ui';

const links = [
  { to: '/',             icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/strategies',   icon: BarChart3,       label: 'Strategies' },
  { to: '/compare',      icon: Layers,          label: 'Compare' },
  { to: '/portfolio',    icon: Briefcase,       label: 'Portfolio' },
  { to: '/correlation',  icon: Network,         label: 'Correlation' },
  { to: '/pipeline',     icon: Activity,        label: 'Pipeline' },
];

export default function Sidebar() {
  return (
    <aside className="fixed top-0 left-0 h-screen w-52 bg-card border-r border-border flex flex-col z-50">
      <div className="px-5 py-5 border-b border-border">
        <div className="flex items-center gap-2">
          <TrendingUp size={18} className="text-accent" />
          <span className="text-accent font-bold tracking-wider text-sm uppercase">Alpha Research</span>
        </div>
        <div className="text-muted text-[10px] tracking-widest mt-0.5">Institutional Platform</div>
      </div>

      <nav className="flex-1 py-4 overflow-y-auto">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => cn(
              'flex items-center gap-3 px-5 py-2.5 text-xs tracking-wide transition-all border-l-2',
              isActive
                ? 'text-[#e6edf3] border-accent bg-accent/5'
                : 'text-muted border-transparent hover:text-[#e6edf3] hover:bg-white/5'
            )}
          >
            <Icon size={14} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-5 py-4 border-t border-border text-[10px] text-muted">
        <div>Trading Research v1.0</div>
        <div className="text-[#444] mt-0.5">For research use only</div>
      </div>
    </aside>
  );
}
