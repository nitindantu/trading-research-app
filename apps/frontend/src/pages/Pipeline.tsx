import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Card, Spinner, SectionTitle } from '../components/ui';
import { Database, GitBranch, BarChart2, RefreshCw } from 'lucide-react';

export default function Pipeline() {
  const { data: stats, isLoading, refetch } = useQuery({ queryKey: ['scraper-stats'], queryFn: api.scraperStats, refetchInterval: 10_000 });
  const { data: uStats } = useQuery({ queryKey: ['stats'], queryFn: api.stats });

  const stages = [
    { icon: Database,   label: 'Scraped Scripts',       val: stats?.scraped ?? 0,    max: 200,                       color: '#58a6ff', desc: 'Pine Script strategies scraped from TradingView' },
    { icon: GitBranch,  label: 'Converted to Python',   val: stats?.converted ?? 0,  max: stats?.scraped ?? 200,     color: '#3fb950', desc: 'Successfully parsed and converted to vectorbt-compatible Python' },
    { icon: BarChart2,  label: 'Backtested',            val: stats?.backtested ?? 0, max: stats?.converted ?? 200,   color: '#d29922', desc: 'Backtested across 10 symbols with full institutional metrics' },
  ];

  const funnel = [
    { label: 'Scraped → Converted', rate: stats ? (stats.converted/Math.max(1,stats.scraped)*100).toFixed(0)+'%' : '—' },
    { label: 'Converted → Backtested', rate: stats ? (stats.backtested/Math.max(1,stats.converted)*100).toFixed(0)+'%' : '—' },
    { label: 'Backtested → Deployable', rate: uStats ? (uStats.deployable/Math.max(1,uStats.total)*100).toFixed(0)+'%' : '—' },
  ];

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <SectionTitle num="§ Pipeline" title="Research Pipeline Status" sub="Autonomous scrape → convert → backtest loop" />
        <button
          onClick={() => refetch()}
          className="flex items-center gap-1.5 text-xs text-muted hover:text-accent transition-colors border border-border rounded px-3 py-1.5"
        >
          <RefreshCw size={12} /> Refresh
        </button>
      </div>

      {isLoading ? <Spinner /> : (
        <>
          {/* Pipeline stages */}
          <div className="space-y-4 mb-8">
            {stages.map(({ icon: Icon, label, val, max, color, desc }) => (
              <Card key={label} className="flex items-center gap-4">
                <div className="p-2.5 rounded-lg" style={{ background: color+'22' }}>
                  <Icon size={18} style={{ color }} />
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-baseline mb-1.5">
                    <span className="text-sm font-bold text-[#e6edf3]">{label}</span>
                    <span className="text-lg font-bold" style={{ color }}>{val}</span>
                  </div>
                  <div className="h-2 bg-border rounded-full">
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100,(val/max)*100)}%`, background: color }} />
                  </div>
                  <div className="text-muted text-[10px] mt-1.5">{desc}</div>
                </div>
              </Card>
            ))}
          </div>

          {/* Funnel rates */}
          <SectionTitle num="§ Conversion" title="Pipeline Funnel" />
          <div className="grid grid-cols-3 gap-4 mb-8">
            {funnel.map(({ label, rate }) => (
              <Card key={label} className="text-center">
                <div className="text-2xl font-bold text-accent">{rate}</div>
                <div className="text-muted text-[10px] uppercase tracking-wider mt-1">{label}</div>
              </Card>
            ))}
          </div>

          {/* Universe health */}
          <SectionTitle num="§ Universe" title="Alpha Universe Health" />
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: 'Total Strategies', val: uStats?.total ?? '—', color: 'text-accent' },
              { label: 'Deployable (≥0.60)', val: uStats?.deployable ?? '—', color: 'text-green' },
              { label: 'Statistically Sig.', val: uStats?.significant ?? '—', color: 'text-accent' },
              { label: 'Best Sharpe', val: uStats?.best_sharpe?.toFixed(3) ?? '—', color: 'text-green' },
            ].map(({ label, val, color }) => (
              <Card key={label} className="flex justify-between items-center">
                <span className="text-muted text-xs">{label}</span>
                <span className={`font-bold text-lg ${color}`}>{val}</span>
              </Card>
            ))}
          </div>

          {/* Run instructions */}
          <div className="mt-8 bg-card border border-border rounded-lg p-5">
            <div className="text-accent text-xs uppercase tracking-widest mb-3">▸ How to Run the Pipeline</div>
            <div className="space-y-2 text-xs font-mono">
              {[
                { cmd: 'python run_pipeline.py',               desc: '# full scrape + convert + backtest cycle' },
                { cmd: 'python run_pipeline.py scrape',        desc: '# scrape new TradingView scripts only' },
                { cmd: 'python run_pipeline.py convert',       desc: '# convert scraped Pine Script → Python' },
                { cmd: 'python run_pipeline.py backtest',      desc: '# run backtests on converted strategies' },
                { cmd: 'python generate_report.py',            desc: '# generate institutional HTML report' },
              ].map(({ cmd, desc }) => (
                <div key={cmd} className="flex gap-3">
                  <span className="text-green">{cmd}</span>
                  <span className="text-muted">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
