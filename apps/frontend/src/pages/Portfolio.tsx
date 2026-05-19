import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Card, VerdictBadge, Spinner, SectionTitle, fmt, pct, colorClass } from '../components/ui';
import Plot from 'react-plotly.js';

const DARK='#0d1117', CARD='#161b22';
const LAYOUT: Partial<Plotly.Layout> = {
  paper_bgcolor: CARD, plot_bgcolor: DARK,
  font: { family: "'Courier New', monospace", color: '#e6edf3', size: 11 },
  margin: { l:20, r:20, t:40, b:20 },
};

export default function Portfolio() {
  const { data: portfolio, isLoading } = useQuery({ queryKey: ['portfolio'], queryFn: api.portfolio });
  if (isLoading) return <div className="p-8"><Spinner /></div>;

  const strats = portfolio?.strategies ?? [];
  const ew = portfolio?.equal_weight;
  const n = strats.length;

  const pieTrace: Plotly.Data = {
    type: 'pie',
    labels: strats.map(s => `${(s.name ?? '').slice(0,18)}/${s.symbol}`),
    values: ew?.weights ?? strats.map(() => 1/n),
    hole: 0.45,
    marker: { colors: ['#58a6ff','#3fb950','#d29922','#f0883e','#bc8cff','#f85149','#8b949e'] },
    textfont: { size: 9 },
    hovertemplate: '%{label}<br>Weight: %{percent}<extra></extra>',
  } as any;

  const barTrace: Plotly.Data = {
    type: 'bar',
    x: strats.map(s => `${(s.name ?? '').slice(0,16)}/${s.symbol}`),
    y: strats.map((_, i) => (ew?.weights?.[i] ?? 1/n) * 100),
    marker: { color: '#58a6ff', opacity: 0.8 },
    hovertemplate: '%{x}<br>%{y:.1f}%<extra></extra>',
  } as any;

  const scatterTrace: Plotly.Data = {
    type: 'scatter', mode: 'markers+text',
    x: strats.map(s => (s.ann_volatility ?? 0) * 100),
    y: strats.map(s => (s.ann_return ?? 0) * 100),
    text: strats.map(s => s.symbol ?? ''),
    textposition: 'top center',
    textfont: { size: 9 },
    marker: {
      color: strats.map(s => s.inst_score ?? 0),
      colorscale: 'RdYlGn', size: 12, opacity: 0.85,
      colorbar: { title: 'Score', thickness: 10 },
      cmin: 0, cmax: 1,
    },
    hovertemplate: '%{text}<br>Vol: %{x:.1f}%<br>Ret: %{y:.1f}%<extra></extra>',
  } as any;

  return (
    <div className="p-8 max-w-6xl">
      <SectionTitle num="§ 11" title="Portfolio Construction" sub="Equal-weight allocation across deployable strategies" />

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Portfolio Return', val: ew ? pct(ew.return) : '—', color: 'text-green' },
          { label: 'Portfolio Vol',    val: ew ? pct(ew.vol) : '—',    color: 'text-[#e6edf3]' },
          { label: 'Portfolio Sharpe', val: ew ? fmt(ew.sharpe) : '—', color: ew && ew.sharpe > 1 ? 'text-green' : 'text-yellow' },
        ].map(({ label, val, color }) => (
          <Card key={label} className="text-center">
            <div className={`text-2xl font-bold ${color}`}>{val}</div>
            <div className="text-muted text-[10px] uppercase tracking-wider mt-1">{label}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <Card className="p-3">
          <div className="text-xs text-muted uppercase tracking-wider mb-2">Allocation Weights</div>
          <Plot data={[pieTrace]} layout={{ ...LAYOUT, height: 300 } as any} config={{ displayModeBar: false, responsive: true }} style={{ width: '100%' }} />
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted uppercase tracking-wider mb-2">Risk-Return (deployable universe)</div>
          <Plot
            data={[scatterTrace]}
            layout={{ ...LAYOUT, height: 300, xaxis: { title: 'Ann Vol %', gridcolor: '#21262d', color: '#8b949e' }, yaxis: { title: 'Ann Return %', gridcolor: '#21262d', color: '#8b949e' }, hovermode: 'closest' } as any}
            config={{ displayModeBar: false, responsive: true }}
            style={{ width: '100%' }}
          />
        </Card>
      </div>

      <Card className="p-3 mb-6">
        <div className="text-xs text-muted uppercase tracking-wider mb-2">Weight Distribution</div>
        <Plot
          data={[barTrace]}
          layout={{ ...LAYOUT, height: 220, xaxis: { tickangle: -30, tickfont: { size: 9 }, gridcolor: '#21262d', color: '#8b949e' }, yaxis: { title: 'Weight %', gridcolor: '#21262d', color: '#8b949e' } } as any}
          config={{ displayModeBar: false, responsive: true }}
          style={{ width: '100%' }}
        />
      </Card>

      {/* Strategy table */}
      <SectionTitle num="§ Constituents" title="Portfolio Strategies" />
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#1c2128]">
                {['Strategy','Symbol','Category','Sharpe','Return','Max DD','Inst Score','Weight','Verdict'].map(h => (
                  <th key={h} className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {strats.map((s, i) => (
                <tr key={i} className="border-b border-border/40 hover:bg-white/5 transition-colors">
                  <td className="px-3 py-2 text-[#e6edf3] max-w-[140px] truncate">{s.name}</td>
                  <td className="px-3 py-2 font-bold text-accent">{s.symbol}</td>
                  <td className="px-3 py-2 text-muted text-[10px]">{s.category}</td>
                  <td className={`px-3 py-2 font-bold ${colorClass(s.sharpe ?? 0)}`}>{fmt(s.sharpe ?? 0)}</td>
                  <td className={`px-3 py-2 ${colorClass(s.ann_return ?? 0)}`}>{pct(s.ann_return ?? 0)}</td>
                  <td className="px-3 py-2 text-red">{pct(s.max_drawdown ?? 0)}</td>
                  <td className="px-3 py-2 font-bold">{fmt(s.inst_score ?? 0, 3)}</td>
                  <td className="px-3 py-2 font-bold text-accent">{((ew?.weights?.[i] ?? 1/n)*100).toFixed(1)}%</td>
                  <td className="px-3 py-2"><VerdictBadge verdict={(s as any).verdict ?? 'watch'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
