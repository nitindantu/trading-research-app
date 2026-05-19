import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Plot from 'react-plotly.js';
import { api } from '../api';
import { Card, SectionTitle, Spinner, fmt, pct, colorClass } from '../components/ui';
import { X, Plus } from 'lucide-react';

const COLORS = ['#58a6ff','#3fb950','#d29922','#f85149','#bc8cff','#79c0ff'];
const DARK = '#0d1117';
const CARD = '#161b22';

export default function Compare() {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  const { data: strategies } = useQuery({ queryKey: ['strategies'], queryFn: () => api.strategies() });

  const queries = selectedIds.map(id => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useQuery({ queryKey: ['simulation', id], queryFn: () => api.simulation(id), staleTime: Infinity, enabled: !!id });
  });

  const filtered = strategies?.filter(s =>
    search && (s.name.toLowerCase().includes(search.toLowerCase()) || s.symbol.toLowerCase().includes(search.toLowerCase())) &&
    !selectedIds.includes(s.result_id)
  ).slice(0, 8);

  const equityTraces: Plotly.Data[] = queries.flatMap((q, i) => {
    if (!q.data || q.data.error) return [];
    const s = strategies?.find(st => st.result_id === selectedIds[i]);
    return [{
      type: 'scatter', mode: 'lines',
      name: s?.name?.slice(0, 20) ?? selectedIds[i],
      x: q.data.dates, y: q.data.equity,
      line: { color: COLORS[i % COLORS.length], width: 2 },
    } as Plotly.Data];
  });

  const drawdownTraces: Plotly.Data[] = queries.flatMap((q, i) => {
    if (!q.data || q.data.error) return [];
    const s = strategies?.find(st => st.result_id === selectedIds[i]);
    return [{
      type: 'scatter', mode: 'lines',
      name: s?.name?.slice(0, 20) ?? selectedIds[i],
      x: q.data.dates, y: q.data.drawdown,
      line: { color: COLORS[i % COLORS.length], width: 1.5 },
    } as Plotly.Data];
  });

  const baseLayout: Partial<Plotly.Layout> = {
    paper_bgcolor: CARD, plot_bgcolor: DARK,
    font: { family: "'Courier New', monospace", color: '#e6edf3', size: 11 },
    xaxis: { gridcolor: '#21262d', color: '#8b949e' },
    yaxis: { gridcolor: '#21262d', color: '#8b949e' },
    legend: { bgcolor: 'rgba(0,0,0,0)', font: { size: 10 } },
    margin: { l: 55, r: 20, t: 30, b: 40 },
    hovermode: 'x unified',
  };

  return (
    <div className="p-8 max-w-7xl">
      <SectionTitle num="§ Compare" title="Strategy Overlay" sub="Select up to 6 strategies to compare equity curves and drawdown side by side" />

      {/* Strategy selector */}
      <Card className="mb-6">
        <div className="flex flex-wrap gap-2 mb-3">
          {selectedIds.map((id, i) => {
            const s = strategies?.find(st => st.result_id === id);
            return (
              <div key={id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border" style={{ borderColor: COLORS[i % COLORS.length], color: COLORS[i % COLORS.length] }}>
                <div className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                {s?.name?.slice(0, 24) ?? id}
                <button onClick={() => setSelectedIds(ids => ids.filter(x => x !== id))}><X size={10} /></button>
              </div>
            );
          })}
          {selectedIds.length < 6 && (
            <div className="relative">
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Add strategy…"
                className="bg-bg border border-border text-xs text-[#e6edf3] rounded px-2 py-1 outline-none placeholder:text-muted w-48"
              />
              {filtered && filtered.length > 0 && (
                <div className="absolute top-8 left-0 z-50 bg-[#161b22] border border-[#30363d] rounded-lg shadow-xl w-64 max-h-48 overflow-y-auto">
                  {filtered.map(s => (
                    <button
                      key={s.result_id}
                      onClick={() => { setSelectedIds(ids => [...ids, s.result_id]); setSearch(''); }}
                      className="flex items-center gap-2 w-full px-3 py-2 text-[11px] hover:bg-white/5 text-left"
                    >
                      <Plus size={10} className="text-accent flex-shrink-0" />
                      <span className="truncate">{s.name}</span>
                      <span className="text-muted text-[10px] ml-auto">{s.symbol}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        {selectedIds.length === 0 && (
          <div className="text-muted text-xs">Type a strategy name above to add it for comparison</div>
        )}
      </Card>

      {selectedIds.length > 0 && (
        <>
          {/* Charts */}
          <div className="grid grid-cols-1 gap-4 mb-6">
            <Card className="p-3">
              <div className="text-xs text-muted uppercase tracking-wider mb-2">Equity Curves (base 100)</div>
              <Plot
                data={equityTraces}
                layout={{ ...baseLayout, height: 380 } as any}
                config={{ displayModeBar: false, responsive: true }}
                style={{ width: '100%' }}
              />
            </Card>
            <Card className="p-3">
              <div className="text-xs text-muted uppercase tracking-wider mb-2">Drawdown Comparison</div>
              <Plot
                data={drawdownTraces}
                layout={{ ...baseLayout, height: 240 } as any}
                config={{ displayModeBar: false, responsive: true }}
                style={{ width: '100%' }}
              />
            </Card>
          </div>

          {/* Metric comparison table */}
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-[#1c2128]">
                    <th className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal">Metric</th>
                    {selectedIds.map((id, i) => {
                      const s = strategies?.find(st => st.result_id === id);
                      return (
                        <th key={id} className="text-left px-3 py-2.5 text-[10px] uppercase tracking-wider font-normal whitespace-nowrap" style={{ color: COLORS[i % COLORS.length] }}>
                          {s?.name?.slice(0, 18) ?? id}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: 'Sharpe',       key: 'sharpe',       fmt: (v: number) => ({ val: fmt(v), cls: colorClass(v) }) },
                    { label: 'Sortino',      key: 'sortino',      fmt: (v: number) => ({ val: fmt(v), cls: colorClass(v) }) },
                    { label: 'Ann Return',   key: 'ann_return',   fmt: (v: number) => ({ val: pct(v), cls: colorClass(v) }) },
                    { label: 'Max Drawdown', key: 'max_drawdown', fmt: (v: number) => ({ val: pct(v), cls: 'text-red' }) },
                    { label: 'Win Rate',     key: 'win_rate',     fmt: (v: number) => ({ val: pct(v), cls: colorClass(v - 0.5) }) },
                    { label: 'Profit Factor',key: 'profit_factor',fmt: (v: number) => ({ val: fmt(v), cls: colorClass(v - 1) }) },
                    { label: 'SQN',          key: 'sqn',          fmt: (v: number) => ({ val: fmt(v, 2), cls: colorClass(v) }) },
                    { label: 'Inst Score',   key: 'inst_score',   fmt: (v: number) => ({ val: fmt(v, 3), cls: colorClass(v - 0.4) }) },
                    { label: 'Verdict',      key: 'verdict',      fmt: (v: string) => ({ val: v, cls: v === 'deploy' ? 'text-green' : v === 'watch' ? 'text-yellow' : 'text-muted' }) },
                  ].map(row => (
                    <tr key={row.key} className="border-b border-border/40 hover:bg-white/5">
                      <td className="px-3 py-2 text-muted">{row.label}</td>
                      {selectedIds.map(id => {
                        const s = strategies?.find(st => st.result_id === id);
                        const val = s ? (s as any)[row.key] : null;
                        const { val: display, cls } = val != null ? (row.fmt as any)(val) : { val: '—', cls: 'text-muted' };
                        return <td key={id} className={`px-3 py-2 font-bold ${cls}`}>{display}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
