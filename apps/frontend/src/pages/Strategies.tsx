import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api, Strategy } from '../api';
import { Card, VerdictBadge, MiniBar, Spinner, SectionTitle, fmt, pct, colorClass } from '../components/ui';
import { Search, SlidersHorizontal, ChevronUp, ChevronDown, Star, StarOff, Download, Columns } from 'lucide-react';

type SortKey = 'inst_score' | 'sharpe' | 'sortino' | 'ann_return' | 'max_drawdown' | 'num_trades' | 'sqn' | 'p_value';

const ALL_COLS = [
  { key: 'sharpe',       label: 'Sharpe' },
  { key: 'sortino',      label: 'Sortino' },
  { key: 'calmar',       label: 'Calmar' },
  { key: 'ann_return',   label: 'Return' },
  { key: 'total_return', label: 'Total Ret' },
  { key: 'ann_volatility', label: 'Vol' },
  { key: 'max_drawdown', label: 'Max DD' },
  { key: 'num_trades',   label: 'Trades' },
  { key: 'win_rate',     label: 'Win %' },
  { key: 'profit_factor',label: 'PF' },
  { key: 'sqn',          label: 'SQN' },
  { key: 'p_value',      label: 'p-val' },
  { key: 'inst_score',   label: 'Score' },
];

const DEFAULT_COLS = ['sharpe','sortino','ann_return','max_drawdown','num_trades','sqn','p_value','inst_score'];

function useWatchlist() {
  const [watchlist, setWatchlist] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem('watchlist') ?? '[]')); }
    catch { return new Set(); }
  });
  const toggle = useCallback((id: string) => {
    setWatchlist(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      localStorage.setItem('watchlist', JSON.stringify([...next]));
      return next;
    });
  }, []);
  return { watchlist, toggle };
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (!values.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const W = 60, H = 22;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${H - ((v - min) / range) * H}`).join(' ');
  return (
    <svg width={W} height={H} className="inline-block align-middle opacity-70">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

function exportCSV(rows: Strategy[], cols: string[]) {
  const headers = ['rank','name','symbol','category','verdict',...cols];
  const lines = rows.map((s, i) => [
    i+1, s.name, s.symbol, s.category, s.verdict,
    ...cols.map(c => (s as any)[c] ?? ''),
  ].join(','));
  const blob = new Blob([headers.join(',') + '\n' + lines.join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `strategies_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
}

export default function Strategies() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [symbol, setSymbol]   = useState('');
  const [verdict, setVerdict] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('inst_score');
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [showWatchlistOnly, setShowWatchlistOnly] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Set<string>>(new Set(DEFAULT_COLS));
  const [showColPicker, setShowColPicker] = useState(false);
  const [cursor, setCursor] = useState(0);
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([]);

  const { watchlist, toggle: toggleWatch } = useWatchlist();
  const { data: filters } = useQuery({ queryKey: ['filters'], queryFn: api.filters });
  const { data: strategies, isLoading } = useQuery({
    queryKey: ['strategies', category, symbol, verdict],
    queryFn: () => api.strategies({ category, symbol, verdict }),
  });

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => (d === -1 ? 1 : -1) as 1 | -1);
    else { setSortKey(key); setSortDir(-1); }
  };

  const filtered = strategies
    ?.filter(s =>
      (!search || s.name.toLowerCase().includes(search.toLowerCase()) || s.symbol.toLowerCase().includes(search.toLowerCase())) &&
      (!showWatchlistOnly || watchlist.has(s.result_id))
    )
    .sort((a, b) => sortDir * ((b[sortKey] ?? 0) - (a[sortKey] ?? 0)));

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!filtered?.length) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setCursor(c => Math.min(c + 1, filtered.length - 1));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setCursor(c => Math.max(c - 1, 0));
      } else if (e.key === 'Enter') {
        const s = filtered[cursor];
        if (s) navigate(`/strategies/${s.result_id}`);
      } else if (e.key === 'w') {
        const s = filtered[cursor];
        if (s) toggleWatch(s.result_id);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [filtered, cursor, navigate, toggleWatch]);

  useEffect(() => {
    rowRefs.current[cursor]?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const SortIcon = ({ k }: { k: SortKey }) => sortKey === k
    ? (sortDir === -1 ? <ChevronDown size={11} className="inline text-accent" /> : <ChevronUp size={11} className="inline text-accent" />)
    : null;

  const activeCols = ALL_COLS.filter(c => visibleCols.has(c.key));

  function renderCell(s: Strategy, key: string) {
    const v = (s as any)[key];
    if (v == null) return <td className="px-3 py-2 text-muted">—</td>;
    switch (key) {
      case 'sharpe':    return <td className={`px-3 py-2 font-bold ${colorClass(v)}`}>{fmt(v)}</td>;
      case 'sortino':   return <td className={`px-3 py-2 ${colorClass(v)}`}>{fmt(v)}</td>;
      case 'calmar':    return <td className={`px-3 py-2 ${colorClass(v)}`}>{fmt(v)}</td>;
      case 'ann_return':return <td className={`px-3 py-2 ${colorClass(v)}`}>{pct(v)}</td>;
      case 'total_return': return <td className={`px-3 py-2 ${colorClass(v)}`}>{pct(v)}</td>;
      case 'ann_volatility': return <td className="px-3 py-2 text-muted">{pct(v)}</td>;
      case 'max_drawdown': return <td className="px-3 py-2 text-red">{pct(v)}</td>;
      case 'num_trades': return <td className="px-3 py-2">{v}</td>;
      case 'win_rate':  return <td className={`px-3 py-2 ${colorClass(v - 0.5)}`}>{pct(v)}</td>;
      case 'profit_factor': return <td className={`px-3 py-2 ${colorClass(v - 1)}`}>{fmt(v)}</td>;
      case 'sqn':       return <td className="px-3 py-2">{fmt(v, 2)}</td>;
      case 'p_value':   return <td className="px-3 py-2 text-muted text-[10px]">{fmt(v)} <span className="text-accent">{s.sig_stars}</span></td>;
      case 'inst_score':return (
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="font-bold">{fmt(v, 3)}</span>
            <MiniBar value={v} color={v >= 0.6 ? '#3fb950' : v >= 0.4 ? '#d29922' : '#f85149'} />
          </div>
        </td>
      );
      default: return <td className="px-3 py-2">{typeof v === 'number' ? fmt(v) : v}</td>;
    }
  }

  return (
    <div className="p-8 max-w-7xl">
      <SectionTitle num="§ Strategy Universe" title="Full Leaderboard" sub={`${filtered?.length ?? '—'} strategies · j/k navigate · Enter open · w watchlist`} />

      {/* Filters */}
      <Card className="mb-5 flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2 flex-1 min-w-[180px]">
          <Search size={13} className="text-muted" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setCursor(0); }}
            placeholder="Search strategy or symbol…"
            className="bg-transparent text-xs text-[#e6edf3] outline-none w-full placeholder:text-muted"
          />
        </div>
        <SlidersHorizontal size={13} className="text-muted" />
        {[
          { val: category, set: setCategory, opts: filters?.categories ?? [], placeholder: 'All Categories' },
          { val: symbol,   set: setSymbol,   opts: filters?.symbols ?? [],     placeholder: 'All Symbols' },
          { val: verdict,  set: setVerdict,  opts: ['deploy','watch','caution','reject'], placeholder: 'All Verdicts' },
        ].map(({ val, set, opts, placeholder }) => (
          <select
            key={placeholder}
            value={val}
            onChange={e => { set(e.target.value); setCursor(0); }}
            className="bg-bg border border-border text-xs text-[#e6edf3] rounded px-2 py-1.5 outline-none"
          >
            <option value="">{placeholder}</option>
            {opts.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        ))}

        {/* Watchlist toggle */}
        <button
          onClick={() => setShowWatchlistOnly(v => !v)}
          className={`flex items-center gap-1.5 text-[10px] px-2.5 py-1.5 rounded border transition-colors ${showWatchlistOnly ? 'border-accent text-accent bg-accent/10' : 'border-border text-muted hover:text-accent'}`}
        >
          <Star size={11} /> Watchlist ({watchlist.size})
        </button>

        {/* Column picker */}
        <div className="relative">
          <button
            onClick={() => setShowColPicker(v => !v)}
            className="flex items-center gap-1.5 text-[10px] px-2.5 py-1.5 rounded border border-border text-muted hover:text-accent transition-colors"
          >
            <Columns size={11} /> Columns
          </button>
          {showColPicker && (
            <div className="absolute right-0 top-8 z-50 bg-[#161b22] border border-[#30363d] rounded-lg p-3 w-52 shadow-xl">
              <div className="text-[10px] text-muted uppercase tracking-wider mb-2">Toggle Columns</div>
              <div className="grid grid-cols-2 gap-1">
                {ALL_COLS.map(c => (
                  <label key={c.key} className="flex items-center gap-1.5 text-[11px] cursor-pointer hover:text-accent">
                    <input
                      type="checkbox"
                      checked={visibleCols.has(c.key)}
                      onChange={() => setVisibleCols(prev => {
                        const next = new Set(prev);
                        next.has(c.key) ? next.delete(c.key) : next.add(c.key);
                        return next;
                      })}
                      className="accent-[#58a6ff]"
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Export */}
        <button
          onClick={() => filtered && exportCSV(filtered, [...visibleCols])}
          className="flex items-center gap-1.5 text-[10px] px-2.5 py-1.5 rounded border border-border text-muted hover:text-accent transition-colors"
        >
          <Download size={11} /> CSV
        </button>

        <button
          onClick={() => { setSearch(''); setCategory(''); setSymbol(''); setVerdict(''); setShowWatchlistOnly(false); }}
          className="text-[10px] text-muted hover:text-red transition-colors"
        >
          Clear
        </button>
      </Card>

      {isLoading ? <Spinner /> : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-[#1c2128]">
                  <th className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal">#</th>
                  <th className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal"></th>
                  <th className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal">Strategy</th>
                  <th className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal">Symbol</th>
                  <th className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal">Cat</th>
                  {activeCols.map(({ key, label }) => (
                    <th
                      key={key}
                      onClick={() => ['sharpe','sortino','ann_return','max_drawdown','num_trades','sqn','p_value','inst_score'].includes(key) && toggleSort(key as SortKey)}
                      className={`text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal whitespace-nowrap ${['sharpe','sortino','ann_return','max_drawdown','num_trades','sqn','p_value','inst_score'].includes(key) ? 'cursor-pointer hover:text-[#e6edf3]' : ''}`}
                    >
                      {label} {['sharpe','sortino','ann_return','max_drawdown','num_trades','sqn','p_value','inst_score'].includes(key) && <SortIcon k={key as SortKey} />}
                    </th>
                  ))}
                  <th className="text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal">Verdict</th>
                </tr>
              </thead>
              <tbody>
                {filtered?.map((s, i) => (
                  <tr
                    key={s.result_id}
                    ref={el => rowRefs.current[i] = el}
                    onClick={() => navigate(`/strategies/${s.result_id}`)}
                    className={`border-b border-border/40 cursor-pointer transition-colors ${cursor === i ? 'bg-accent/10' : 'hover:bg-white/5'}`}
                  >
                    <td className="px-3 py-2 text-muted">{i+1}</td>
                    <td className="px-2 py-2" onClick={e => { e.stopPropagation(); toggleWatch(s.result_id); }}>
                      {watchlist.has(s.result_id)
                        ? <Star size={12} className="text-yellow-400 fill-yellow-400" />
                        : <StarOff size={12} className="text-muted hover:text-yellow-400" />}
                    </td>
                    <td className="px-3 py-2 text-[#e6edf3] max-w-[160px] truncate">{s.name}</td>
                    <td className="px-3 py-2 font-bold text-accent">{s.symbol}</td>
                    <td className="px-3 py-2 text-[10px] text-muted">{s.category}</td>
                    {activeCols.map(({ key }) => renderCell(s, key))}
                    <td className="px-3 py-2"><VerdictBadge verdict={s.verdict} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="mt-3 text-[10px] text-muted flex gap-6">
        <span><kbd className="bg-[#21262d] px-1 rounded">j/k</kbd> navigate</span>
        <span><kbd className="bg-[#21262d] px-1 rounded">Enter</kbd> open</span>
        <span><kbd className="bg-[#21262d] px-1 rounded">w</kbd> toggle watchlist</span>
        <span><kbd className="bg-[#21262d] px-1 rounded">/</kbd> search</span>
      </div>
    </div>
  );
}
