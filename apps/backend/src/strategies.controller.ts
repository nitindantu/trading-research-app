import { Controller, Get, Param, Query } from '@nestjs/common';
import { execFile } from 'child_process';
import * as path from 'path';
import { query } from './db';

const RESEARCH_DIR = path.resolve(__dirname, '../../../..', 'trading-research');
const SIMULATE_PY  = path.join(RESEARCH_DIR, 'simulate.py');

function runSimulation(resultId: string): Promise<any> {
  return new Promise((resolve, reject) => {
    execFile('python3', [SIMULATE_PY, resultId], { cwd: RESEARCH_DIR, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      try { resolve(JSON.parse(stdout)); }
      catch (e) { reject(new Error('Parse failed: ' + stdout.slice(0, 300))); }
    });
  });
}

const STRATEGY_SQL = `
  SELECT
    b.id AS result_id, c.id AS strategy_id, s.id AS script_id,
    s.title, c.name, c.category, b.symbol,
    b.sharpe, b.sortino, b.calmar, b.omega,
    b.sterling_ratio, b.burke_ratio, b.serenity_ratio,
    b.pain_ratio, b.gain_to_pain, b.k_ratio,
    b.alpha, b.beta, b.treynor_ratio, b.information_ratio, b.tracking_error,
    b.total_return, b.ann_return, b.ann_volatility,
    b.max_drawdown, b.avg_drawdown, b.max_dd_duration_bars,
    b.recovery_factor, b.ulcer_index, b.pain_index,
    b.var_95, b.cvar_95, b.skewness, b.kurtosis,
    b.pct_positive_months, b.best_month_pct, b.worst_month_pct,
    b.avg_up_month_pct, b.avg_down_month_pct,
    b.rolling_sharpe_12m_avg, b.rolling_sharpe_12m_min,
    b.num_trades, b.num_wins, b.num_losses, b.win_rate,
    b.avg_win, b.avg_loss, b.largest_win, b.largest_loss,
    b.profit_factor, b.expectancy, b.payoff_ratio,
    b.max_consec_wins, b.max_consec_losses,
    b.sqn, b.prom, b.t_stat, b.p_value,
    b.oos_sharpe, b.robustness_score,
    s.author, s.likes,
    b.tested_at
  FROM backtest_results b
  JOIN converted_strategies c ON b.strategy_id = c.id
  JOIN scraped_scripts s ON c.script_id = s.id
  WHERE b.total_return IS NOT NULL
`;

function computeScores(rows: any[]) {
  return rows.map(r => {
    const tradePenalty = 1 - Math.exp(-r.num_trades / 30);
    const smoothPenalty = Math.abs(r.sharpe) > 2.5 ? 0.3 : 0;
    const overfitRisk = Math.min(1, Math.max(0,
      (1 - tradePenalty) * 0.5 + smoothPenalty + (r.p_value > 0.10 ? 0.2 : 0)
    ));
    const robustness = Math.min(1, Math.max(0,
      (r.rolling_sharpe_12m_min > 0 ? 0.20 : 0) +
      Math.min(1, r.pct_positive_months / 100) * 0.15 +
      Math.min(1, r.num_trades / 100) * 0.15 +
      (1 - Math.min(1, r.p_value)) * 0.20 +
      Math.min(1, Math.max(0, r.sharpe / 3)) * 0.15 +
      (Math.abs(r.max_drawdown) < 0.30 ? 0.15 : 0)
    ));
    const consistency = Math.min(1, Math.max(0,
      Math.min(1, Math.max(0, (r.rolling_sharpe_12m_min + 2) / 4)) * 0.30 +
      Math.min(1, r.pct_positive_months / 100) * 0.25 +
      (1 - overfitRisk) * 0.25 +
      Math.min(1, Math.max(0, r.sqn / 5)) * 0.20
    ));
    const scalability = Math.min(1, Math.max(0,
      Math.min(1, r.num_trades / 100) * 0.40 +
      (1 - Math.min(1, Math.abs(r.max_drawdown))) * 0.30 +
      (r.ann_volatility < 0.25 ? 0.30 : 0)
    ));
    const instScore = Math.min(1, Math.max(0,
      Math.min(1, Math.max(0, r.sharpe / 5)) * 0.20 +
      robustness * 0.25 +
      consistency * 0.20 +
      scalability * 0.15 +
      0.05 +
      (1 - overfitRisk) * 0.10
    ));
    const sigStars = r.p_value < 0.01 ? '***' : r.p_value < 0.05 ? '**' : r.p_value < 0.10 ? '*' : 'ns';
    const verdict = instScore >= 0.6 ? 'deploy' : instScore >= 0.4 ? 'watch' : instScore >= 0.2 ? 'caution' : 'reject';
    return { ...r, overfit_risk: overfitRisk, robustness, consistency, scalability, inst_score: instScore, sig_stars: sigStars, verdict };
  });
}

@Controller('api')
export class StrategiesController {

  @Get('strategies')
  async getStrategies(
    @Query('category') category?: string,
    @Query('symbol') symbol?: string,
    @Query('verdict') verdict?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: string,
    @Query('limit') limit?: string,
  ) {
    let sql = STRATEGY_SQL + ' ORDER BY b.sharpe DESC';
    const rows = await query(sql);
    let scored = computeScores(rows);

    if (category) scored = scored.filter(r => r.category === category);
    if (symbol)   scored = scored.filter(r => r.symbol === symbol);
    if (verdict)  scored = scored.filter(r => r.verdict === verdict);

    const sortKey = sort || 'inst_score';
    const dir = order === 'asc' ? 1 : -1;
    scored.sort((a, b) => dir * ((b[sortKey] ?? 0) - (a[sortKey] ?? 0)));

    if (limit) scored = scored.slice(0, parseInt(limit));
    return scored;
  }

  @Get('strategies/:id')
  async getStrategy(@Param('id') id: string) {
    const rows = await query(STRATEGY_SQL + ` AND b.id = ?`, [id]);
    if (!rows.length) return { error: 'Not found' };
    return computeScores(rows)[0];
  }

  @Get('stats')
  async getStats() {
    const [counts] = await query(`
      SELECT
        COUNT(*) AS total,
        MAX(sharpe) AS best_sharpe,
        AVG(sharpe) AS avg_sharpe,
        COUNT(DISTINCT symbol) AS symbols,
        (SELECT COUNT(DISTINCT category) FROM converted_strategies c2
         JOIN backtest_results b2 ON c2.id = b2.strategy_id) AS categories
      FROM backtest_results WHERE total_return IS NOT NULL
    `);
    const rows = await query(STRATEGY_SQL);
    const scored = computeScores(rows);
    const deployable = scored.filter(r => r.verdict === 'deploy').length;
    const significant = scored.filter(r => r.p_value < 0.10).length;
    const avgRobustness = scored.reduce((s, r) => s + r.robustness, 0) / scored.length;
    const avgOverfit = scored.reduce((s, r) => s + r.overfit_risk, 0) / scored.length;
    return { ...counts, deployable, significant, avg_robustness: avgRobustness, avg_overfit: avgOverfit };
  }

  @Get('filters')
  async getFilters() {
    const categories = await query(`SELECT DISTINCT category FROM converted_strategies ORDER BY category`);
    const symbols = await query(`SELECT DISTINCT symbol FROM backtest_results ORDER BY symbol`);
    return {
      categories: categories.map(r => r.category),
      symbols: symbols.map(r => r.symbol),
      verdicts: ['deploy', 'watch', 'caution', 'reject'],
    };
  }

  @Get('portfolio')
  async getPortfolio() {
    const rows = await query(STRATEGY_SQL + ` AND b.sharpe > 0.5 AND b.p_value < 0.15 AND b.total_return > 0`);
    const scored = computeScores(rows);
    const n = scored.length;
    if (n === 0) return { strategies: [], max_sharpe: null, risk_parity: null };

    const rets = scored.map(r => r.ann_return);
    const vols = scored.map(r => Math.max(r.ann_volatility, 0.01));
    const eqW = scored.map(() => 1 / n);

    const portRet = (w: number[]) => w.reduce((s, wi, i) => s + wi * rets[i], 0);
    const portVol = (w: number[]) => Math.sqrt(w.reduce((s, wi, i) => s + wi * wi * vols[i] * vols[i], 0));
    const sr = (w: number[]) => portRet(w) / (portVol(w) + 1e-9);

    return {
      strategies: scored.map(r => ({
        name: r.name, symbol: r.symbol, category: r.category,
        sharpe: r.sharpe, ann_return: r.ann_return, max_drawdown: r.max_drawdown,
        inst_score: r.inst_score, verdict: r.verdict,
      })),
      equal_weight: {
        weights: eqW,
        return: portRet(eqW),
        vol: portVol(eqW),
        sharpe: sr(eqW),
      },
    };
  }

  @Get('strategies/:id/simulation')
  async getSimulation(@Param('id') id: string) {
    return runSimulation(id);
  }

  @Get('scraper/stats')
  async getScraperStats() {
    const [scraped] = await query(`SELECT COUNT(*) AS n FROM scraped_scripts`);
    const [converted] = await query(`SELECT COUNT(*) AS n FROM converted_strategies`);
    const [backtested] = await query(`SELECT COUNT(*) AS n FROM backtest_results`);
    return {
      scraped: scraped.n, converted: converted.n, backtested: backtested.n,
    };
  }
}
