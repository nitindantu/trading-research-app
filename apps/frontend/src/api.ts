const BASE = '/api';

async function get<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(BASE + path, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => v && url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export const api = {
  strategies: (params?: Record<string, string>) => get<Strategy[]>('/strategies', params),
  strategy:   (id: string)                       => get<Strategy>(`/strategies/${id}`),
  stats:      ()                                 => get<Stats>('/stats'),
  filters:    ()                                 => get<Filters>('/filters'),
  portfolio:  ()                                 => get<Portfolio>('/portfolio'),
  scraperStats:  ()                              => get<ScraperStats>('/scraper/stats'),
  simulation:    (id: string, overrides?: string) => get<SimulationData>(`/strategies/${id}/simulation`, overrides ? { overrides } : undefined),
  correlation:   ()                              => get<CorrelationData>('/correlation'),
};

export interface Strategy {
  result_id: string; strategy_id: string; script_id: string;
  title: string; name: string; category: string; symbol: string;
  sharpe: number; sortino: number; calmar: number; omega: number;
  sterling_ratio: number; burke_ratio: number; serenity_ratio: number;
  pain_ratio: number; gain_to_pain: number; k_ratio: number;
  alpha: number; beta: number; treynor_ratio: number;
  information_ratio: number; tracking_error: number;
  total_return: number; ann_return: number; ann_volatility: number;
  max_drawdown: number; avg_drawdown: number; max_dd_duration_bars: number;
  recovery_factor: number; ulcer_index: number; pain_index: number;
  var_95: number; cvar_95: number; skewness: number; kurtosis: number;
  pct_positive_months: number; best_month_pct: number; worst_month_pct: number;
  avg_up_month_pct: number; avg_down_month_pct: number;
  rolling_sharpe_12m_avg: number; rolling_sharpe_12m_min: number;
  num_trades: number; num_wins: number; num_losses: number; win_rate: number;
  avg_win: number; avg_loss: number; largest_win: number; largest_loss: number;
  profit_factor: number; expectancy: number; payoff_ratio: number;
  max_consec_wins: number; max_consec_losses: number;
  sqn: number; prom: number; t_stat: number; p_value: number;
  oos_sharpe: number; robustness_score: number;
  author: string; likes: number;
  // computed
  inst_score: number; robustness: number; consistency: number;
  scalability: number; overfit_risk: number;
  sig_stars: string; verdict: 'deploy' | 'watch' | 'caution' | 'reject';
}

export interface Stats {
  total: number; best_sharpe: number; avg_sharpe: number;
  symbols: number; categories: number;
  deployable: number; significant: number;
  avg_robustness: number; avg_overfit: number;
}

export interface Filters {
  categories: string[]; symbols: string[]; verdicts: string[];
}

export interface Portfolio {
  strategies: Partial<Strategy>[];
  equal_weight: { weights: number[]; return: number; vol: number; sharpe: number };
}

export interface ScraperStats {
  scraped: number; converted: number; backtested: number;
}

export interface SimulationData {
  symbol: string; class_name: string; oos_date: string;
  dates: string[]; equity: number[]; benchmark: number[];
  drawdown: number[]; signals: number[];
  trades: {
    entry_date: string; exit_date: string;
    entry_price: number; exit_price: number;
    direction: number; pnl: number;
    equity_at_entry: number; equity_at_exit: number;
  }[];
  monthly: { date: string; return: number }[];
  walk_forward?: {
    window: number; is_start: string; is_end: string;
    oos_start: string; oos_end: string;
    sharpe: number; ann_return: number; max_drawdown: number; final_equity: number;
  }[];
  monte_carlo?: {
    percentiles: { p5: number; p25: number; p50: number; p75: number; p95: number };
    prob_profit: number; prob_ruin_20: number; prob_ruin_40: number; prob_2x: number;
    median_final: number; paths_sample: number[][];
  };
  trade_calendar?: { date: string; pnl: number }[];
  error?: string;
}

export interface CorrelationData {
  labels: string[];
  matrix: number[][];
  strategies: { name: string; symbol: string; category: string; inst_score: number }[];
}

export const simulationCache = new Map<string, SimulationData>();
