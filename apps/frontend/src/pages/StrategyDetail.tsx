import { useParams, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, Strategy } from '../api';
import { Card, VerdictBadge, MiniBar, Spinner, SectionTitle, fmt, pct, colorClass } from '../components/ui';
import SimulationChart from '../components/SimulationChart';
import { ArrowLeft, SlidersHorizontal, ChevronDown, ChevronUp } from 'lucide-react';
import Plot from 'react-plotly.js';

const DARK = '#0d1117';
const CARD = '#161b22';
const PLOT_LAYOUT: Partial<Plotly.Layout> = {
  paper_bgcolor: CARD, plot_bgcolor: DARK,
  font: { family: "'Courier New', monospace", color: '#e6edf3', size: 11 },
  margin: { l: 50, r: 20, t: 30, b: 40 },
  xaxis: { gridcolor: '#21262d', zerolinecolor: '#30363d', color: '#8b949e' },
  yaxis: { gridcolor: '#21262d', zerolinecolor: '#30363d', color: '#8b949e' },
};

function MetricCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-bg border border-border rounded-lg px-3 py-2.5">
      <div className={`text-base font-bold ${color || 'text-accent'}`}>{value}</div>
      <div className="text-[9px] text-muted uppercase tracking-wider mt-0.5">{label}</div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <div className="text-muted text-[10px] uppercase tracking-widest mb-2 pb-1 border-b border-border">{title}</div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">{children}</div>
    </div>
  );
}

// Common param names in strategies — sliders let users test sensitivity
const COMMON_PARAMS = [
  { key: 'rsi_period', label: 'RSI Period', min: 5, max: 50, step: 1, default: 14 },
  { key: 'fast_period', label: 'Fast MA', min: 5, max: 50, step: 1, default: 10 },
  { key: 'slow_period', label: 'Slow MA', min: 20, max: 200, step: 5, default: 50 },
  { key: 'atr_mult', label: 'ATR Mult', min: 0.5, max: 5, step: 0.5, default: 2 },
];

function ParamSliders({ resultId }: { resultId: string }) {
  const [open, setOpen] = useState(false);
  const [params, setParams] = useState<Record<string, number>>({});
  const [overrideStr, setOverrideStr] = useState('');

  const overrides = Object.keys(params).length > 0 ? JSON.stringify(params) : undefined;

  const { data: sim, isLoading } = useQuery({
    queryKey: ['simulation', resultId, overrideStr],
    queryFn: () => api.simulation(resultId, overrideStr || undefined),
    staleTime: Infinity,
    enabled: !!overrideStr,
  });

  const apply = () => {
    setOverrideStr(JSON.stringify(params));
  };

  return (
    <div className="mb-6 bg-card border border-border rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center justify-between w-full px-4 py-3 hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={13} className="text-accent" />
          <span className="text-xs font-bold text-[#e6edf3] uppercase tracking-wider">Parameter Sensitivity</span>
          <span className="text-[10px] text-muted ml-1">— tweak params and re-run simulation</span>
        </div>
        {open ? <ChevronUp size={13} className="text-muted" /> : <ChevronDown size={13} className="text-muted" />}
      </button>
      {open && (
        <div className="px-4 pb-4 border-t border-border">
          <div className="grid grid-cols-2 gap-4 mt-3 sm:grid-cols-4">
            {COMMON_PARAMS.map(p => (
              <div key={p.key}>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-muted">{p.label}</span>
                  <span className="text-accent font-bold">{params[p.key] ?? p.default}</span>
                </div>
                <input
                  type="range" min={p.min} max={p.max} step={p.step}
                  value={params[p.key] ?? p.default}
                  onChange={e => setParams(prev => ({ ...prev, [p.key]: Number(e.target.value) }))}
                  className="w-full accent-[#58a6ff]"
                />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3 mt-3">
            <button
              onClick={apply}
              className="px-4 py-1.5 rounded bg-accent/10 border border-accent/30 text-accent text-xs hover:bg-accent/20 transition-colors"
            >
              Re-run Simulation
            </button>
            <button
              onClick={() => { setParams({}); setOverrideStr(''); }}
              className="text-xs text-muted hover:text-red transition-colors"
            >
              Reset
            </button>
            {isLoading && <span className="text-[10px] text-muted animate-pulse">running…</span>}
            {sim && !sim.error && !isLoading && overrideStr && (
              <span className="text-[10px] text-green">Final equity: {sim.equity?.at(-1)?.toFixed(1) ?? '—'}</span>
            )}
            {sim?.error && <span className="text-[10px] text-red">{sim.error}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function StrategyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: s, isLoading } = useQuery({
    queryKey: ['strategy', id],
    queryFn: () => api.strategy(id!),
    enabled: !!id,
  });

  if (isLoading) return <div className="p-8"><Spinner /></div>;
  if (!s || 'error' in s) return <div className="p-8 text-red">Strategy not found.</div>;

  // Radar chart data
  const radarMetrics = ['robustness','consistency','scalability','inst_score'].map(k => (s as any)[k] ?? 0);
  const radarLabels  = ['Robustness','Consistency','Scalability','Inst Score'];

  const radarTrace: Plotly.Data = {
    type: 'scatterpolar',
    r: [...radarMetrics, radarMetrics[0]],
    theta: [...radarLabels, radarLabels[0]],
    fill: 'toself',
    fillcolor: 'rgba(88,166,255,0.15)',
    line: { color: '#58a6ff', width: 2 },
    name: 'Score Profile',
  } as any;

  // Score bar chart
  const scoreTrace: Plotly.Data = {
    type: 'bar',
    x: ['Robustness','Consistency','Scalability','Overfit Risk (inv)','Inst Score'],
    y: [s.robustness, s.consistency, s.scalability, 1-s.overfit_risk, s.inst_score],
    marker: { color: ['#3fb950','#58a6ff','#d29922','#f85149','#bc8cff'], opacity: 0.85 },
  } as any;

  return (
    <div className="p-8 max-w-6xl">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-muted hover:text-[#e6edf3] text-xs mb-6 transition-colors"
      >
        <ArrowLeft size={13} /> Back to Strategies
      </button>

      {/* Header */}
      <div className="mb-6">
        <div className="flex items-start gap-4 flex-wrap">
          <div className="flex-1">
            <h1 className="text-xl font-bold text-[#e6edf3] tracking-wide">{s.name}</h1>
            <div className="text-muted text-xs mt-1">{s.symbol} · {s.category} · Author: {s.author || '—'}</div>
          </div>
          <div className="flex items-center gap-3">
            <VerdictBadge verdict={s.verdict} />
            <div className="text-right">
              <div className="text-2xl font-bold text-accent">{fmt(s.inst_score, 3)}</div>
              <div className="text-[10px] text-muted uppercase tracking-wider">Inst Score</div>
            </div>
          </div>
        </div>

        {/* Score bars */}
        <div className="grid grid-cols-4 gap-3 mt-4">
          {[
            { label: 'Robustness',   val: s.robustness,   color: '#3fb950' },
            { label: 'Consistency',  val: s.consistency,  color: '#58a6ff' },
            { label: 'Scalability',  val: s.scalability,  color: '#d29922' },
            { label: 'Overfit Risk', val: s.overfit_risk, color: '#f85149' },
          ].map(({ label, val, color }) => (
            <div key={label} className="bg-card border border-border rounded-lg p-3">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted">{label}</span>
                <span style={{ color }} className="font-bold">{(val*100).toFixed(0)}%</span>
              </div>
              <MiniBar value={val} color={color} />
            </div>
          ))}
        </div>
      </div>

      {/* Simulation */}
      <div className="mb-6">
        <SimulationChart resultId={s.result_id} strategyName={s.name} />
      </div>

      {/* Parameter Sensitivity */}
      <ParamSliders resultId={s.result_id} />

      {/* Score charts */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <Card className="p-3">
          <div className="text-xs text-muted uppercase tracking-wider mb-2">Score Profile</div>
          <Plot
            data={[radarTrace]}
            layout={{ ...PLOT_LAYOUT, polar: { radialaxis: { visible: true, range: [0,1], color: '#30363d' }, angularaxis: { color: '#8b949e' } }, height: 260, margin: { l:20,r:20,t:20,b:20 } } as any}
            config={{ displayModeBar: false, responsive: true }}
            style={{ width: '100%' }}
          />
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted uppercase tracking-wider mb-2">Score Components</div>
          <Plot
            data={[scoreTrace]}
            layout={{ ...PLOT_LAYOUT, height: 260, yaxis: { ...PLOT_LAYOUT.yaxis, range: [0,1] } } as any}
            config={{ displayModeBar: false, responsive: true }}
            style={{ width: '100%' }}
          />
        </Card>
      </div>

      {/* All Metrics */}
      <SectionTitle num="§ Full Tearsheet" title="All Institutional Metrics" />

      <Group title="Risk-Adjusted Returns">
        <MetricCard label="Sharpe"     value={fmt(s.sharpe)}   color={colorClass(s.sharpe)} />
        <MetricCard label="Sortino"    value={fmt(s.sortino)}  color={colorClass(s.sortino)} />
        <MetricCard label="Calmar"     value={fmt(s.calmar)}   color={colorClass(s.calmar)} />
        <MetricCard label="Omega"      value={fmt(s.omega)} />
        <MetricCard label="Sterling"   value={fmt(s.sterling_ratio)} />
        <MetricCard label="Burke"      value={fmt(s.burke_ratio)} />
        <MetricCard label="Serenity"   value={fmt(s.serenity_ratio)} />
        <MetricCard label="Pain Ratio" value={fmt(s.pain_ratio)} />
        <MetricCard label="Gain/Pain"  value={fmt(s.gain_to_pain)} />
        <MetricCard label="K-Ratio"    value={s.k_ratio.toExponential(2)} />
      </Group>

      <Group title="Returns">
        <MetricCard label="Ann Return"  value={pct(s.ann_return)}  color={colorClass(s.ann_return)} />
        <MetricCard label="Total Return" value={pct(s.total_return)} color={colorClass(s.total_return)} />
        <MetricCard label="Ann Vol"      value={pct(s.ann_volatility)} />
      </Group>

      <Group title="Drawdown">
        <MetricCard label="Max DD"      value={pct(s.max_drawdown)} color="text-red" />
        <MetricCard label="Avg DD"      value={pct(s.avg_drawdown)} color="text-red" />
        <MetricCard label="Max DD Bars" value={String(s.max_dd_duration_bars)} />
        <MetricCard label="Ulcer Index" value={fmt(s.ulcer_index)} />
        <MetricCard label="Pain Index"  value={fmt(s.pain_index)} />
        <MetricCard label="Recovery"    value={fmt(s.recovery_factor)} color={colorClass(s.recovery_factor)} />
      </Group>

      <Group title="Tail Risk">
        <MetricCard label="VaR 95%"  value={pct(s.var_95)}  color="text-red" />
        <MetricCard label="CVaR 95%" value={pct(s.cvar_95)} color="text-red" />
        <MetricCard label="Skewness" value={fmt(s.skewness)} />
        <MetricCard label="Kurtosis" value={fmt(s.kurtosis)} />
      </Group>

      <Group title="Trade Statistics">
        <MetricCard label="Total Trades"   value={String(s.num_trades)} />
        <MetricCard label="Wins"           value={String(s.num_wins)} color="text-green" />
        <MetricCard label="Losses"         value={String(s.num_losses)} color="text-red" />
        <MetricCard label="Win Rate"       value={pct(s.win_rate)} color={colorClass(s.win_rate - 0.5)} />
        <MetricCard label="Avg Win"        value={pct(s.avg_win)} color="text-green" />
        <MetricCard label="Avg Loss"       value={pct(s.avg_loss)} color="text-red" />
        <MetricCard label="Profit Factor"  value={fmt(s.profit_factor)} color={colorClass(s.profit_factor - 1)} />
        <MetricCard label="Expectancy"     value={pct(s.expectancy)} color={colorClass(s.expectancy)} />
        <MetricCard label="Payoff Ratio"   value={fmt(s.payoff_ratio)} />
        <MetricCard label="Max Consec W"   value={String(s.max_consec_wins)} />
        <MetricCard label="Max Consec L"   value={String(s.max_consec_losses)} />
      </Group>

      <Group title="Statistical Edge">
        <MetricCard label="SQN"     value={`${fmt(s.sqn, 2)} ${s.sqn >= 5 ? '🔥' : s.sqn >= 2.5 ? '✓' : ''}`} color={colorClass(s.sqn)} />
        <MetricCard label="PROM"    value={fmt(s.prom)} color={colorClass(s.prom)} />
        <MetricCard label="t-Stat"  value={fmt(s.t_stat, 2)} />
        <MetricCard label="p-Value" value={`${fmt(s.p_value)} ${s.sig_stars}`} color={s.p_value < 0.05 ? 'text-green' : s.p_value < 0.10 ? 'text-yellow' : 'text-muted'} />
      </Group>

      <Group title="Monthly Analytics">
        <MetricCard label="% Pos Months"    value={`${s.pct_positive_months.toFixed(1)}%`} />
        <MetricCard label="Best Month"      value={`${(s.best_month_pct).toFixed(1)}%`} color="text-green" />
        <MetricCard label="Worst Month"     value={`${(s.worst_month_pct).toFixed(1)}%`} color="text-red" />
        <MetricCard label="Avg Up Month"    value={`${(s.avg_up_month_pct).toFixed(1)}%`} color="text-green" />
        <MetricCard label="Avg Down Month"  value={`${(s.avg_down_month_pct).toFixed(1)}%`} color="text-red" />
        <MetricCard label="Roll SR 12M Avg" value={fmt(s.rolling_sharpe_12m_avg)} color={colorClass(s.rolling_sharpe_12m_avg)} />
        <MetricCard label="Roll SR 12M Min" value={fmt(s.rolling_sharpe_12m_min)} color={colorClass(s.rolling_sharpe_12m_min)} />
      </Group>

      <Group title="Benchmark-Relative">
        <MetricCard label="Alpha"    value={pct(s.alpha)} color={colorClass(s.alpha)} />
        <MetricCard label="Beta"     value={fmt(s.beta)} />
        <MetricCard label="Treynor"  value={fmt(s.treynor_ratio)} />
        <MetricCard label="Info Ratio" value={fmt(s.information_ratio)} />
        <MetricCard label="Track Err"  value={pct(s.tracking_error)} />
      </Group>
    </div>
  );
}
