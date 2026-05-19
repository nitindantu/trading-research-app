import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Card, VerdictBadge, MiniBar, Spinner, SectionTitle, fmt, pct, colorClass } from '../components/ui';
import { Search, SlidersHorizontal, ChevronUp, ChevronDown } from 'lucide-react';

type SortKey = 'inst_score' | 'sharpe' | 'sortino' | 'ann_return' | 'max_drawdown' | 'num_trades' | 'sqn' | 'p_value';

export default function Strategies() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [symbol, setSymbol] = useState('');
  const [verdict, setVerdict] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('inst_score');
  const [sortDir, setSortDir] = useState<1 | -1>(-1);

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
    ?.filter(s => !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.symbol.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sortDir * ((b[sortKey] ?? 0) - (a[sortKey] ?? 0)));

  const SortIcon = ({ k }: { k: SortKey }) => sortKey === k
    ? (sortDir === -1 ? <ChevronDown size={11} className="inline text-accent" /> : <ChevronUp size={11} className="inline text-accent" />)
    : null;

  const cols: { key: SortKey | null; label: string }[] = [
    { key: null, label: '#' },
    { key: null, label: 'Strategy' },
    { key: null, label: 'Symbol' },
    { key: null, label: 'Cat' },
    { key: 'sharpe', label: 'Sharpe' },
    { key: 'sortino', label: 'Sortino' },
    { key: 'ann_return', label: 'Return' },
    { key: 'max_drawdown', label: 'Max DD' },
    { key: 'num_trades', label: 'Trades' },
    { key: 'sqn', label: 'SQN' },
    { key: 'p_value', label: 'p-val' },
    { key: 'inst_score', label: 'Score' },
    { key: null, label: 'Verdict' },
  ];

  return (
    <div className="p-8 max-w-7xl">
      <SectionTitle num="§ Strategy Universe" title="Full Leaderboard" sub={`${filtered?.length ?? '—'} strategies · Click any row for full tearsheet`} />

      {/* Filters */}
      <Card className="mb-5 flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2 flex-1 min-w-[180px]">
          <Search size={13} className="text-muted" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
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
            onChange={e => set(e.target.value)}
            className="bg-bg border border-border text-xs text-[#e6edf3] rounded px-2 py-1.5 outline-none"
          >
            <option value="">{placeholder}</option>
            {opts.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        ))}
        <button
          onClick={() => { setSearch(''); setCategory(''); setSymbol(''); setVerdict(''); }}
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
                  {cols.map(({ key, label }) => (
                    <th
                      key={label}
                      onClick={() => key && toggleSort(key)}
                      className={`text-left px-3 py-2.5 text-muted text-[10px] uppercase tracking-wider font-normal whitespace-nowrap ${key ? 'cursor-pointer hover:text-[#e6edf3]' : ''}`}
                    >
                      {label} {key && <SortIcon k={key} />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered?.map((s, i) => (
                  <tr
                    key={s.result_id}
                    onClick={() => navigate(`/strategies/${s.result_id}`)}
                    className="border-b border-border/40 hover:bg-white/5 cursor-pointer transition-colors"
                  >
                    <td className="px-3 py-2 text-muted">{i+1}</td>
                    <td className="px-3 py-2 text-[#e6edf3] max-w-[160px] truncate">{s.name}</td>
                    <td className="px-3 py-2 font-bold text-accent">{s.symbol}</td>
                    <td className="px-3 py-2 text-[10px] text-muted">{s.category}</td>
                    <td className={`px-3 py-2 font-bold ${colorClass(s.sharpe)}`}>{fmt(s.sharpe)}</td>
                    <td className={`px-3 py-2 ${colorClass(s.sortino)}`}>{fmt(s.sortino)}</td>
                    <td className={`px-3 py-2 ${colorClass(s.ann_return)}`}>{pct(s.ann_return)}</td>
                    <td className="px-3 py-2 text-red">{pct(s.max_drawdown)}</td>
                    <td className="px-3 py-2">{s.num_trades}</td>
                    <td className="px-3 py-2">{fmt(s.sqn, 2)}</td>
                    <td className="px-3 py-2 text-muted text-[10px]">{fmt(s.p_value)} <span className="text-accent">{s.sig_stars}</span></td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{fmt(s.inst_score, 3)}</span>
                        <MiniBar value={s.inst_score} color={s.inst_score>=0.6?'#3fb950':s.inst_score>=0.4?'#d29922':'#f85149'} />
                      </div>
                    </td>
                    <td className="px-3 py-2"><VerdictBadge verdict={s.verdict} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
