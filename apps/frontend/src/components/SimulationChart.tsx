import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Plot from 'react-plotly.js';
import { api, SimulationData } from '../api';
import { Spinner } from './ui';
import { TrendingUp, Activity, BarChart2, Calendar, GitBranch, Shuffle } from 'lucide-react';

const DARK = '#0d1117';
const CARD = '#161b22';
const BASE_LAYOUT: Partial<Plotly.Layout> = {
  paper_bgcolor: CARD,
  plot_bgcolor: DARK,
  font: { family: "'Courier New', monospace", color: '#e6edf3', size: 11 },
  xaxis: { gridcolor: '#21262d', zerolinecolor: '#30363d', color: '#8b949e', showspikes: true, spikecolor: '#58a6ff', spikethickness: 1 },
  yaxis: { gridcolor: '#21262d', zerolinecolor: '#30363d', color: '#8b949e' },
  legend: { bgcolor: 'rgba(0,0,0,0)', font: { size: 10 } },
  hovermode: 'x unified',
  hoverlabel: { bgcolor: '#161b22', bordercolor: '#30363d', font: { family: "'Courier New', monospace", size: 11 } },
  margin: { l: 55, r: 20, t: 30, b: 40 },
};

type Tab = 'equity' | 'drawdown' | 'trades' | 'monthly' | 'walkforward' | 'montecarlo';

function MonthlyHeatmap({ monthly }: { monthly: SimulationData['monthly'] }) {
  const years  = [...new Set(monthly.map(d => d.date.slice(0, 4)))].sort();
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const grid: (number | null)[][] = years.map(y =>
    months.map((_, mi) => {
      const key = `${y}-${String(mi + 1).padStart(2, '0')}`;
      return monthly.find(d => d.date === key)?.return ?? null;
    })
  );

  const zFlat = grid.flat().filter(v => v !== null) as number[];
  const absMax = Math.max(Math.abs(Math.min(...zFlat)), Math.abs(Math.max(...zFlat)), 5);

  const trace: Plotly.Data = {
    type: 'heatmap',
    z: grid,
    x: months,
    y: years,
    colorscale: [
      [0, '#f85149'], [0.35, '#f0883e'],
      [0.5, '#161b22'],
      [0.65, '#3fb950'], [1, '#26a641'],
    ],
    zmin: -absMax, zmax: absMax,
    text: grid.map(row => row.map(v => v !== null ? `${v > 0 ? '+' : ''}${v.toFixed(1)}%` : '')) as any,
    hovertemplate: '%{y} %{x}: <b>%{text}</b><extra></extra>',
    showscale: true,
    colorbar: { thickness: 10, title: '%', titlefont: { size: 10 }, tickfont: { size: 9 } },
  } as any;

  return (
    <Plot
      data={[trace]}
      layout={{
        ...BASE_LAYOUT,
        height: Math.max(240, years.length * 28 + 80),
        margin: { l: 55, r: 70, t: 20, b: 40 },
        yaxis: { ...BASE_LAYOUT.yaxis, autorange: 'reversed' },
        hovermode: 'closest',
      } as any}
      config={{ displayModeBar: false, responsive: true }}
      style={{ width: '100%' }}
    />
  );
}

function EquityChart({ sim }: { sim: SimulationData }) {
  const oosIdx = sim.dates.indexOf(
    sim.dates.find(d => d >= sim.oos_date) ?? sim.oos_date
  );

  const winners = sim.trades.filter(t => t.pnl > 0);
  const losers  = sim.trades.filter(t => t.pnl <= 0);

  const traces: Plotly.Data[] = [
    {
      type: 'scatter', mode: 'none', name: 'In-Sample',
      x: [...sim.dates.slice(0, oosIdx + 1), ...sim.dates.slice(0, oosIdx + 1).reverse()],
      y: [...sim.equity.slice(0, oosIdx + 1).map(() => Math.max(...sim.equity) * 1.05),
          ...sim.equity.slice(0, oosIdx + 1).map(() => Math.min(...sim.equity) * 0.95)],
      fill: 'toself', fillcolor: 'rgba(88,166,255,0.04)',
      hoverinfo: 'skip', showlegend: false,
    } as any,
    {
      type: 'scatter', mode: 'lines', name: `${sim.symbol} Buy & Hold`,
      x: sim.dates, y: sim.benchmark,
      line: { color: '#8b949e', width: 1.5, dash: 'dot' },
    },
    {
      type: 'scatter', mode: 'lines', name: 'Strategy',
      x: sim.dates, y: sim.equity,
      line: { color: '#58a6ff', width: 2 },
      fill: 'tozeroy', fillcolor: 'rgba(88,166,255,0.05)',
    },
    {
      type: 'scatter', mode: 'markers', name: 'Win',
      x: winners.map(t => t.exit_date),
      y: winners.map(t => t.equity_at_exit),
      marker: { color: '#3fb950', size: 6, symbol: 'circle', line: { color: '#0d1117', width: 1 } },
      hovertemplate: 'WIN +%{text}%<extra></extra>',
      text: winners.map(t => (t.pnl * 100).toFixed(2)),
    },
    {
      type: 'scatter', mode: 'markers', name: 'Loss',
      x: losers.map(t => t.exit_date),
      y: losers.map(t => t.equity_at_exit),
      marker: { color: '#f85149', size: 6, symbol: 'circle', line: { color: '#0d1117', width: 1 } },
      hovertemplate: 'LOSS %{text}%<extra></extra>',
      text: losers.map(t => (t.pnl * 100).toFixed(2)),
    },
  ];

  return (
    <Plot
      data={traces}
      layout={{
        ...BASE_LAYOUT, height: 400,
        yaxis: { ...BASE_LAYOUT.yaxis, title: 'Equity (base 100)' },
        shapes: [{ type: 'line', x0: sim.oos_date, x1: sim.oos_date, y0: 0, y1: 1, yref: 'paper', line: { color: '#d29922', dash: 'dash', width: 1.5 } }],
        annotations: [{ x: sim.oos_date, y: 1, yref: 'paper', text: '  OOS →', showarrow: false, font: { color: '#d29922', size: 10 }, xanchor: 'left' }],
      } as any}
      config={{ displayModeBar: true, displaylogo: false, modeBarButtonsToRemove: ['select2d','lasso2d','autoScale2d'], responsive: true }}
      style={{ width: '100%' }}
    />
  );
}

function DrawdownChart({ sim }: { sim: SimulationData }) {
  return (
    <Plot
      data={[{
        type: 'scatter', mode: 'lines', name: 'Drawdown',
        x: sim.dates, y: sim.drawdown,
        line: { color: '#f85149', width: 1.5 },
        fill: 'tozeroy', fillcolor: 'rgba(248,81,73,0.15)',
        hovertemplate: '%{x}: %{y:.2f}%<extra></extra>',
      }]}
      layout={{
        ...BASE_LAYOUT, height: 280,
        yaxis: { ...BASE_LAYOUT.yaxis, title: 'Drawdown %' },
        shapes: [
          { type: 'line', x0: sim.oos_date, x1: sim.oos_date, y0: 0, y1: 1, yref: 'paper', line: { color: '#d29922', dash: 'dash', width: 1.5 } },
          { type: 'line', x0: sim.dates[0], x1: sim.dates[sim.dates.length - 1], y0: -20, y1: -20, line: { color: '#f0883e', dash: 'dot', width: 1 } },
        ],
      } as any}
      config={{ displayModeBar: false, responsive: true }}
      style={{ width: '100%' }}
    />
  );
}

function TradesTable({ trades }: { trades: SimulationData['trades'] }) {
  const sorted = [...trades].sort((a, b) => new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime());
  return (
    <div className="overflow-x-auto max-h-80 overflow-y-auto">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-[#1c2128]">
          <tr>
            {['Entry Date','Exit Date','Direction','Entry $','Exit $','P&L %','Result'].map(h => (
              <th key={h} className="text-left px-3 py-2 text-muted text-[10px] uppercase tracking-wider font-normal whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((t, i) => (
            <tr key={i} className={`border-b border-border/40 ${t.pnl > 0 ? 'hover:bg-green/5' : 'hover:bg-red/5'}`}>
              <td className="px-3 py-1.5 text-muted">{t.entry_date}</td>
              <td className="px-3 py-1.5 text-muted">{t.exit_date}</td>
              <td className="px-3 py-1.5">
                <span className={t.direction === 1 ? 'text-green' : 'text-red'}>{t.direction === 1 ? '▲ Long' : '▼ Short'}</span>
              </td>
              <td className="px-3 py-1.5">${t.entry_price.toFixed(2)}</td>
              <td className="px-3 py-1.5">${t.exit_price.toFixed(2)}</td>
              <td className={`px-3 py-1.5 font-bold ${t.pnl >= 0 ? 'text-green' : 'text-red'}`}>
                {t.pnl >= 0 ? '+' : ''}{(t.pnl * 100).toFixed(2)}%
              </td>
              <td className="px-3 py-1.5">
                <span className={`text-[10px] font-bold ${t.pnl >= 0 ? 'text-green' : 'text-red'}`}>
                  {t.pnl >= 0 ? 'WIN' : 'LOSS'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WalkForwardChart({ wf }: { wf: NonNullable<SimulationData['walk_forward']> }) {
  if (!wf.length) return <div className="h-40 flex items-center justify-center text-muted text-xs">No walk-forward data</div>;

  const sharpeTrace: Plotly.Data = {
    type: 'bar',
    name: 'OOS Sharpe',
    x: wf.map(w => `W${w.window}`),
    y: wf.map(w => w.sharpe),
    marker: { color: wf.map(w => w.sharpe >= 0 ? '#3fb950' : '#f85149') },
    hovertemplate: 'Window %{x}<br>OOS Sharpe: %{y:.3f}<extra></extra>',
  } as any;

  const retTrace: Plotly.Data = {
    type: 'scatter', mode: 'lines+markers', name: 'OOS Ann Return',
    x: wf.map(w => `W${w.window}`),
    y: wf.map(w => w.ann_return * 100),
    yaxis: 'y2',
    line: { color: '#58a6ff', width: 2 },
    marker: { size: 6 },
    hovertemplate: '%{x}: %{y:.1f}%<extra></extra>',
  } as any;

  return (
    <div>
      <Plot
        data={[sharpeTrace, retTrace]}
        layout={{
          ...BASE_LAYOUT, height: 280,
          yaxis: { ...BASE_LAYOUT.yaxis, title: 'OOS Sharpe', zeroline: true, zerolinecolor: '#30363d' },
          yaxis2: { title: 'Ann Return %', overlaying: 'y', side: 'right', color: '#8b949e', gridcolor: 'transparent', zeroline: false },
          barmode: 'group',
        } as any}
        config={{ displayModeBar: false, responsive: true }}
        style={{ width: '100%' }}
      />
      <div className="overflow-x-auto mt-2">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border">
              {['Window','IS End','OOS Start','OOS End','Sharpe','Ann Ret','Max DD','Final Equity'].map(h => (
                <th key={h} className="text-left px-3 py-1.5 text-muted text-[10px] uppercase tracking-wider font-normal whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {wf.map(w => (
              <tr key={w.window} className="border-b border-border/40 hover:bg-white/5">
                <td className="px-3 py-1.5 text-accent">W{w.window}</td>
                <td className="px-3 py-1.5 text-muted">{w.is_end}</td>
                <td className="px-3 py-1.5 text-muted">{w.oos_start}</td>
                <td className="px-3 py-1.5 text-muted">{w.oos_end}</td>
                <td className={`px-3 py-1.5 font-bold ${w.sharpe >= 0 ? 'text-green' : 'text-red'}`}>{w.sharpe.toFixed(3)}</td>
                <td className={`px-3 py-1.5 ${w.ann_return >= 0 ? 'text-green' : 'text-red'}`}>{(w.ann_return*100).toFixed(1)}%</td>
                <td className="px-3 py-1.5 text-red">{(w.max_drawdown*100).toFixed(1)}%</td>
                <td className="px-3 py-1.5">{w.final_equity.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MonteCarloChart({ mc }: { mc: NonNullable<SimulationData['monte_carlo']> }) {
  if (!mc.percentiles) return <div className="h-40 flex items-center justify-center text-muted text-xs">No Monte Carlo data</div>;

  const paths = mc.paths_sample ?? [];
  const n = paths[0]?.length ?? 0;
  const xs = Array.from({ length: n }, (_, i) => i);

  const pathTraces: Plotly.Data[] = paths.slice(0, 8).map((path, i) => ({
    type: 'scatter', mode: 'lines', name: `Sim ${i+1}`,
    x: xs, y: path,
    line: { color: 'rgba(88,166,255,0.18)', width: 1 },
    showlegend: false,
    hoverinfo: 'skip',
  } as any));

  const p5  = paths.length ? Array(n).fill(mc.percentiles.p5)  : [];
  const p95 = paths.length ? Array(n).fill(mc.percentiles.p95) : [];

  const bandTrace: Plotly.Data = {
    type: 'scatter', mode: 'none', name: 'P5–P95',
    x: [...xs, ...xs.slice().reverse()],
    y: [...p95, ...p5.slice().reverse()],
    fill: 'toself', fillcolor: 'rgba(88,166,255,0.07)',
    hoverinfo: 'skip', showlegend: true,
  } as any;

  const medianTrace: Plotly.Data = {
    type: 'scatter', mode: 'lines', name: 'Median',
    x: xs, y: Array(n).fill(mc.median_final),
    line: { color: '#d29922', width: 2, dash: 'dash' },
  } as any;

  const startLine: Plotly.Data = {
    type: 'scatter', mode: 'lines', name: 'Start (100)',
    x: xs, y: Array(n).fill(100),
    line: { color: '#30363d', width: 1, dash: 'dot' },
    showlegend: false,
  } as any;

  return (
    <div>
      <Plot
        data={[...pathTraces, bandTrace, medianTrace, startLine]}
        layout={{
          ...BASE_LAYOUT, height: 300,
          yaxis: { ...BASE_LAYOUT.yaxis, title: 'Portfolio Value' },
          xaxis: { ...BASE_LAYOUT.xaxis, title: 'Trade #' },
        } as any}
        config={{ displayModeBar: false, responsive: true }}
        style={{ width: '100%' }}
      />
      <div className="grid grid-cols-4 gap-3 mt-3">
        {[
          { label: 'P5 (Worst)', val: `${mc.percentiles.p5.toFixed(1)}`, color: 'text-red' },
          { label: 'P50 (Median)', val: `${mc.percentiles.p50.toFixed(1)}`, color: 'text-accent' },
          { label: 'P95 (Best)', val: `${mc.percentiles.p95.toFixed(1)}`, color: 'text-green' },
          { label: 'Prob Profit', val: `${mc.prob_profit}%`, color: mc.prob_profit >= 60 ? 'text-green' : 'text-red' },
          { label: 'Prob 2×', val: `${mc.prob_2x}%`, color: 'text-accent' },
          { label: 'Ruin Risk 20%', val: `${mc.prob_ruin_20}%`, color: mc.prob_ruin_20 < 10 ? 'text-green' : 'text-red' },
          { label: 'Ruin Risk 40%', val: `${mc.prob_ruin_40}%`, color: mc.prob_ruin_40 < 5 ? 'text-green' : 'text-red' },
          { label: 'Final Median', val: `${mc.median_final.toFixed(1)}`, color: mc.median_final >= 100 ? 'text-green' : 'text-red' },
        ].map(({ label, val, color }) => (
          <div key={label} className="bg-bg border border-border rounded-lg px-3 py-2">
            <div className={`text-sm font-bold ${color}`}>{val}</div>
            <div className="text-[9px] text-muted uppercase tracking-wider mt-0.5">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface Props { resultId: string; strategyName: string; }

export default function SimulationChart({ resultId, strategyName }: Props) {
  const [tab, setTab] = useState<Tab>('equity');

  const { data: sim, isLoading, isError } = useQuery({
    queryKey: ['simulation', resultId],
    queryFn: () => api.simulation(resultId),
    staleTime: Infinity,
  });

  const tabs: { key: Tab; icon: typeof TrendingUp; label: string }[] = [
    { key: 'equity',       icon: TrendingUp,  label: 'Equity Curve' },
    { key: 'drawdown',     icon: Activity,    label: 'Drawdown' },
    { key: 'trades',       icon: BarChart2,   label: `Trades (${sim?.trades?.length ?? '…'})` },
    { key: 'monthly',      icon: Calendar,    label: 'Monthly Returns' },
    { key: 'walkforward',  icon: GitBranch,   label: `Walk-Forward (${sim?.walk_forward?.length ?? '…'})` },
    { key: 'montecarlo',   icon: Shuffle,     label: 'Monte Carlo' },
  ];

  const wins      = sim?.trades?.filter(t => t.pnl > 0).length ?? 0;
  const losses    = sim?.trades?.filter(t => t.pnl <= 0).length ?? 0;
  const totalPnl  = sim?.trades?.reduce((s, t) => s + t.pnl, 0) ?? 0;
  const finalEquity = sim?.equity?.at(-1) ?? 100;

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div>
          <div className="text-xs font-bold text-[#e6edf3] uppercase tracking-wider">{strategyName}</div>
          {sim && <div className="text-[10px] text-muted mt-0.5">{sim.symbol} · IS/OOS split at {sim.oos_date} · {sim.dates[0]} → {sim.dates.at(-1)}</div>}
        </div>
        {sim && (
          <div className="flex gap-4 text-right">
            <div><div className={`text-sm font-bold ${finalEquity >= 100 ? 'text-green' : 'text-red'}`}>{finalEquity.toFixed(1)}</div><div className="text-[9px] text-muted">Final Equity</div></div>
            <div><div className="text-sm font-bold text-green">{wins}</div><div className="text-[9px] text-muted">Wins</div></div>
            <div><div className="text-sm font-bold text-red">{losses}</div><div className="text-[9px] text-muted">Losses</div></div>
            <div><div className={`text-sm font-bold ${totalPnl >= 0 ? 'text-green' : 'text-red'}`}>{totalPnl >= 0 ? '+' : ''}{(totalPnl * 100).toFixed(1)}%</div><div className="text-[9px] text-muted">Total P&L</div></div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-border">
        {tabs.map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-[11px] transition-colors border-b-2 ${
              tab === key ? 'text-accent border-accent' : 'text-muted border-transparent hover:text-[#e6edf3]'
            }`}
          >
            <Icon size={11} />{label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-3">
        {isLoading && (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
            <div className="text-xs text-muted">Running simulation… fetching price data & replaying signals</div>
          </div>
        )}
        {isError && <div className="flex items-center justify-center h-40 text-red text-xs">Simulation failed — check console</div>}
        {sim?.error && <div className="flex items-center justify-center h-40 text-red text-xs">{sim.error}</div>}
        {sim && !sim.error && (
          <>
            {tab === 'equity'      && <EquityChart sim={sim} />}
            {tab === 'drawdown'    && <DrawdownChart sim={sim} />}
            {tab === 'trades'      && <TradesTable trades={sim.trades} />}
            {tab === 'monthly'     && <MonthlyHeatmap monthly={sim.monthly} />}
            {tab === 'walkforward' && <WalkForwardChart wf={sim.walk_forward ?? []} />}
            {tab === 'montecarlo'  && <MonteCarloChart mc={sim.monte_carlo ?? {} as any} />}
          </>
        )}
      </div>
    </div>
  );
}
