import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Card, Spinner, SectionTitle } from '../components/ui';
import { Database, GitBranch, BarChart2, RefreshCw, Play, Square, Terminal } from 'lucide-react';

const PIPELINE_CMDS = [
  { label: 'Full Pipeline',  cmd: '',          desc: 'scrape + convert + backtest' },
  { label: 'Scrape Only',    cmd: 'scrape',    desc: 'fetch new TradingView scripts' },
  { label: 'Convert Only',   cmd: 'convert',   desc: 'Pine Script → Python' },
  { label: 'Backtest Only',  cmd: 'backtest',  desc: 'run backtests on strategies' },
];

function useSSE(url: string | null, onLine: (line: string) => void) {
  const esRef = useRef<EventSource | null>(null);
  const [running, setRunning] = useState(false);

  const start = useCallback(() => {
    if (!url || esRef.current) return;
    setRunning(true);
    const es = new EventSource(url);
    esRef.current = es;
    es.onmessage = e => {
      try { const { line } = JSON.parse(e.data); onLine(line); } catch {}
    };
    es.onerror = () => { es.close(); esRef.current = null; setRunning(false); };
  }, [url, onLine]);

  const stop = useCallback(() => {
    esRef.current?.close();
    esRef.current = null;
    setRunning(false);
  }, []);

  useEffect(() => () => { esRef.current?.close(); }, []);

  return { running, start, stop };
}

export default function Pipeline() {
  const { data: stats, isLoading, refetch } = useQuery({ queryKey: ['scraper-stats'], queryFn: api.scraperStats, refetchInterval: 10_000 });
  const { data: uStats } = useQuery({ queryKey: ['stats'], queryFn: api.stats });
  const [selectedCmd, setSelectedCmd] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const logRef = useRef<HTMLDivElement>(null);

  const sseUrl = `/api/pipeline/logs${selectedCmd ? `?cmd=${encodeURIComponent(selectedCmd)}` : ''}`;

  const appendLine = useCallback((line: string) => {
    setLogs(l => [...l.slice(-500), line]);
  }, []);

  const { running, start, stop } = useSSE(null, appendLine);

  const startPipeline = () => {
    setLogs([`[start] Running: python run_pipeline.py ${selectedCmd}`.trim()]);
    const es = new EventSource(sseUrl);
    const esRef = { current: es };
    es.onmessage = e => {
      try { const { line } = JSON.parse(e.data); appendLine(line); } catch {}
    };
    es.onerror = () => { es.close(); };
  };

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  const stages = [
    { icon: Database,  label: 'Scraped Scripts',     val: stats?.scraped ?? 0,    max: 200,                     color: '#58a6ff', desc: 'Pine Script strategies scraped from TradingView' },
    { icon: GitBranch, label: 'Converted to Python', val: stats?.converted ?? 0,  max: stats?.scraped ?? 200,   color: '#3fb950', desc: 'Parsed and converted to vectorbt-compatible Python' },
    { icon: BarChart2, label: 'Backtested',          val: stats?.backtested ?? 0, max: stats?.converted ?? 200, color: '#d29922', desc: 'Backtested across symbols with institutional metrics' },
  ];

  const funnel = [
    { label: 'Scraped → Converted',      rate: stats ? (stats.converted/Math.max(1,stats.scraped)*100).toFixed(0)+'%' : '—' },
    { label: 'Converted → Backtested',   rate: stats ? (stats.backtested/Math.max(1,stats.converted)*100).toFixed(0)+'%' : '—' },
    { label: 'Backtested → Deployable',  rate: uStats ? (uStats.deployable/Math.max(1,uStats.total)*100).toFixed(0)+'%' : '—' },
  ];

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <SectionTitle num="§ Pipeline" title="Research Pipeline" sub="Autonomous scrape → convert → backtest loop" />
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

          {/* Run Pipeline UI */}
          <SectionTitle num="§ Control" title="Run Pipeline" />
          <Card className="mb-4">
            <div className="flex flex-wrap gap-2 mb-4">
              {PIPELINE_CMDS.map(({ label, cmd, desc }) => (
                <button
                  key={cmd}
                  onClick={() => setSelectedCmd(cmd)}
                  className={`px-3 py-2 rounded text-xs border transition-colors ${selectedCmd === cmd ? 'border-accent text-accent bg-accent/10' : 'border-border text-muted hover:border-accent/50 hover:text-[#e6edf3]'}`}
                >
                  <div className="font-bold">{label}</div>
                  <div className="text-[10px] opacity-70">{desc}</div>
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                onClick={startPipeline}
                className="flex items-center gap-1.5 px-4 py-2 rounded bg-green/10 border border-green/30 text-green text-xs hover:bg-green/20 transition-colors"
              >
                <Play size={12} /> Run {selectedCmd ? `(${selectedCmd})` : '(full)'}
              </button>
            </div>
          </Card>

          {/* Live log viewer */}
          {logs.length > 0 && (
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-2">
                <Terminal size={12} className="text-muted" />
                <span className="text-muted text-[10px] uppercase tracking-wider">Live Output</span>
                <button onClick={() => setLogs([])} className="ml-auto text-[10px] text-muted hover:text-red">Clear</button>
              </div>
              <div
                ref={logRef}
                className="bg-bg border border-border rounded-lg p-3 font-mono text-[11px] h-64 overflow-y-auto space-y-0.5"
              >
                {logs.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.startsWith('[done]') ? 'text-green' :
                      line.startsWith('[stderr]') || line.includes('Error') ? 'text-red' :
                      line.startsWith('[start]') ? 'text-accent' : 'text-[#e6edf3]'
                    }
                  >
                    {line}
                  </div>
                ))}
                {logs.at(-1)?.startsWith('[done]') !== true && (
                  <div className="text-accent animate-pulse">▌</div>
                )}
              </div>
            </div>
          )}

          {/* Universe health */}
          <SectionTitle num="§ Universe" title="Alpha Universe Health" />
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: 'Total Strategies',   val: uStats?.total ?? '—',                color: 'text-accent' },
              { label: 'Deployable (≥0.60)', val: uStats?.deployable ?? '—',           color: 'text-green' },
              { label: 'Statistically Sig.', val: uStats?.significant ?? '—',          color: 'text-accent' },
              { label: 'Best Sharpe',        val: uStats?.best_sharpe?.toFixed(3) ?? '—', color: 'text-green' },
            ].map(({ label, val, color }) => (
              <Card key={label} className="flex justify-between items-center">
                <span className="text-muted text-xs">{label}</span>
                <span className={`font-bold text-lg ${color}`}>{val}</span>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
