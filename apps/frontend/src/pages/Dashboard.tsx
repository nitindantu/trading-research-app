import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Card, Stat, VerdictBadge, MiniBar, Spinner, SectionTitle, fmt, pct, colorClass } from '../components/ui';
import { TrendingUp, AlertTriangle, CheckCircle, Clock } from 'lucide-react';

export default function Dashboard() {
  const { data: stats, isLoading: loadingStats } = useQuery({ queryKey: ['stats'], queryFn: api.stats });
  const { data: strategies, isLoading: loadingStrats } = useQuery({
    queryKey: ['strategies', 'top'],
    queryFn: () => api.strategies({ sort: 'inst_score', limit: '10' }),
  });
  const { data: scraperStats } = useQuery({ queryKey: ['scraper-stats'], queryFn: api.scraperStats });
  const navigate = useNavigate();

  if (loadingStats || loadingStrats) return <div className="p-8"><Spinner /></div>;

  const insights = [
    {
      icon: CheckCircle,
      color: 'text-green',
      title: 'Deployable Strategies',
      text: `${stats?.deployable ?? 0} strategies pass institutional threshold (score ≥ 0.60)`,
    },
    {
      icon: TrendingUp,
      color: 'text-accent',
      title: 'Statistical Significance',
      text: `${stats?.significant ?? 0} of ${stats?.total ?? 0} strategies pass p < 0.10 significance test`,
    },
    {
      icon: AlertTriangle,
      color: 'text-yellow',
      title: 'Overfit Risk',
      text: `Avg overfit risk ${((stats?.avg_overfit ?? 0) * 100).toFixed(0)}% — ${
        (stats?.avg_overfit ?? 0) > 0.5 ? 'HIGH — selective deployment required'
        : (stats?.avg_overfit ?? 0) > 0.3 ? 'MODERATE — validate OOS carefully'
        : 'LOW — universe quality good'}`,
    },
    {
      icon: Clock,
      color: 'text-muted',
      title: 'Pipeline Status',
      text: scraperStats
        ? `${scraperStats.scraped} scraped → ${scraperStats.converted} converted → ${scraperStats.backtested} backtested`
        : 'Loading…',
    },
  ];

  return (
    <div className="p-8 max-w-7xl">
      <div className="mb-8">
        <div className="text-muted text-xs tracking-widest uppercase mb-1">Autonomous Alpha Research Platform</div>
        <h1 className="text-2xl font-bold text-accent tracking-widest uppercase">Strategy Intelligence Dashboard</h1>
        <div className="text-muted text-xs mt-1">Research Period: 2015–2024 · OOS: 2021-09 → 2024-12</div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-4 gap-4 mb-8 md:grid-cols-8">
        <Stat label="Total Strategies"     value={stats?.total ?? '—'} />
        <Stat label="Deployable"           value={stats?.deployable ?? '—'} color="text-green" />
        <Stat label="Significant (p<.10)"  value={stats?.significant ?? '—'} color="text-accent" />
        <Stat label="Alpha Families"       value={stats?.categories ?? '—'} />
        <Stat label="Symbols"              value={stats?.symbols ?? '—'} />
        <Stat label="Best Sharpe"          value={fmt(stats?.best_sharpe ?? 0)} color="text-green" />
        <Stat label="Avg Sharpe"           value={fmt(stats?.avg_sharpe ?? 0)} />
        <Stat label="Avg Robustness"       value={pct(stats?.avg_robustness ?? 0, 0)} color="text-accent" />
      </div>

      <div className="grid grid-cols-2 gap-6 mb-8">
        {/* Insight cards */}
        <div className="space-y-3">
          <SectionTitle num="§ AI Insights" title="Research Intelligence" />
          {insights.map(({ icon: Icon, color, title, text }) => (
            <Card key={title} className="flex gap-3 items-start py-3">
              <Icon size={15} className={color + ' mt-0.5 flex-shrink-0'} />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#e6edf3] mb-0.5">{title}</div>
                <div className="text-xs text-muted">{text}</div>
              </div>
            </Card>
          ))}
        </div>

        {/* Pipeline health */}
        <div>
          <SectionTitle num="§ Pipeline" title="Data Health" />
          <Card className="space-y-4">
            {[
              { label: 'Scraped Scripts', val: scraperStats?.scraped ?? 0, max: 200, color: '#58a6ff' },
              { label: 'Converted to Python', val: scraperStats?.converted ?? 0, max: scraperStats?.scraped ?? 200, color: '#3fb950' },
              { label: 'Backtested', val: scraperStats?.backtested ?? 0, max: scraperStats?.converted ?? 200, color: '#d29922' },
            ].map(({ label, val, max, color }) => (
              <div key={label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted">{label}</span>
                  <span className="text-[#e6edf3] font-bold">{val}</span>
                </div>
                <div className="h-1.5 bg-border rounded-full">
                  <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100,(val/max)*100)}%`, background: color }} />
                </div>
              </div>
            ))}
            <div className="text-[10px] text-muted pt-1 border-t border-border">
              Conversion rate: {scraperStats ? ((scraperStats.converted / Math.max(1,scraperStats.scraped))*100).toFixed(0) : '—'}% →
              Backtest rate: {scraperStats ? ((scraperStats.backtested / Math.max(1,scraperStats.converted))*100).toFixed(0) : '—'}%
            </div>
          </Card>
        </div>
      </div>

      {/* Top strategies table */}
      <SectionTitle num="§ 17" title="Top 10 by Institutional Score" sub="Click any row to view full strategy tearsheet" />
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#1c2128]">
                {['#','Strategy','Symbol','Category','Sharpe','Return','Max DD','Trades','SQN','p-val','Score','Verdict'].map(h => (
                  <th key={h} className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {strategies?.map((s, i) => (
                <tr
                  key={s.result_id}
                  className="border-b border-border/50 hover:bg-white/5 cursor-pointer transition-colors"
                  onClick={() => navigate(`/strategies/${s.result_id}`)}
                >
                  <td className="px-3 py-2 text-muted">{i+1}</td>
                  <td className="px-3 py-2 text-[#e6edf3] max-w-[160px] truncate">{s.name}</td>
                  <td className="px-3 py-2 font-bold text-accent">{s.symbol}</td>
                  <td className="px-3 py-2 text-muted text-[10px]">{s.category}</td>
                  <td className={`px-3 py-2 font-bold ${colorClass(s.sharpe)}`}>{fmt(s.sharpe)}</td>
                  <td className={`px-3 py-2 ${colorClass(s.ann_return)}`}>{pct(s.ann_return)}</td>
                  <td className="px-3 py-2 text-red">{pct(s.max_drawdown)}</td>
                  <td className="px-3 py-2">{s.num_trades}</td>
                  <td className="px-3 py-2">{fmt(s.sqn, 2)}</td>
                  <td className="px-3 py-2 text-muted">{fmt(s.p_value)} {s.sig_stars}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#e6edf3]">{fmt(s.inst_score, 3)}</span>
                      <MiniBar value={s.inst_score} color={s.inst_score >= 0.6 ? '#3fb950' : s.inst_score >= 0.4 ? '#d29922' : '#f85149'} />
                    </div>
                  </td>
                  <td className="px-3 py-2"><VerdictBadge verdict={s.verdict} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
