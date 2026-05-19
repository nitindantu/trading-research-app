import { Controller, Get, Param, Query, Res, Body, Post } from '@nestjs/common';
import { execFile, spawn } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import type { FastifyReply } from 'fastify';
import { query } from './db';

const RESEARCH_DIR = path.resolve(__dirname, '../../../..', 'trading-research');
const SIMULATE_PY  = path.join(RESEARCH_DIR, 'simulate.py');
const PIPELINE_PY  = path.join(RESEARCH_DIR, 'run_pipeline.py');
const CACHE_DIR    = path.join(RESEARCH_DIR, 'results/sim_cache');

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
    const tradePenalty  = 1 - Math.exp(-r.num_trades / 30);
    const smoothPenalty = Math.abs(r.sharpe) > 2.5 ? 0.3 : 0;
    const overfitRisk   = Math.min(1, Math.max(0,
      (1 - tradePenalty) * 0.5 + smoothPenalty + (r.p_value > 0.10 ? 0.2 : 0)));
    const robustness = Math.min(1, Math.max(0,
      (r.rolling_sharpe_12m_min > 0 ? 0.20 : 0) +
      Math.min(1, r.pct_positive_months / 100) * 0.15 +
      Math.min(1, r.num_trades / 100) * 0.15 +
      (1 - Math.min(1, r.p_value)) * 0.20 +
      Math.min(1, Math.max(0, r.sharpe / 3)) * 0.15 +
      (Math.abs(r.max_drawdown) < 0.30 ? 0.15 : 0)));
    const consistency = Math.min(1, Math.max(0,
      Math.min(1, Math.max(0, (r.rolling_sharpe_12m_min + 2) / 4)) * 0.30 +
      Math.min(1, r.pct_positive_months / 100) * 0.25 +
      (1 - overfitRisk) * 0.25 +
      Math.min(1, Math.max(0, r.sqn / 5)) * 0.20));
    const scalability = Math.min(1, Math.max(0,
      Math.min(1, r.num_trades / 100) * 0.40 +
      (1 - Math.min(1, Math.abs(r.max_drawdown))) * 0.30 +
      (r.ann_volatility < 0.25 ? 0.30 : 0)));
    const instScore = Math.min(1, Math.max(0,
      Math.min(1, Math.max(0, r.sharpe / 5)) * 0.20 +
      robustness * 0.25 + consistency * 0.20 + scalability * 0.15 +
      0.05 + (1 - overfitRisk) * 0.10));
    const sigStars = r.p_value < 0.01 ? '***' : r.p_value < 0.05 ? '**' : r.p_value < 0.10 ? '*' : 'ns';
    const verdict  = instScore >= 0.6 ? 'deploy' : instScore >= 0.4 ? 'watch' : instScore >= 0.2 ? 'caution' : 'reject';
    return { ...r, overfit_risk: overfitRisk, robustness, consistency, scalability, inst_score: instScore, sig_stars: sigStars, verdict };
  });
}

function runPython(args: string[], opts?: { cwd?: string }): Promise<any> {
  return new Promise((resolve, reject) => {
    execFile('python3', args, { cwd: opts?.cwd ?? RESEARCH_DIR, maxBuffer: 50 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      try { resolve(JSON.parse(stdout)); }
      catch { reject(new Error('Parse error: ' + stdout.slice(0, 300))); }
    });
  });
}

// Pre-warm cache for all strategies on startup
async function prewarmCache() {
  try {
    const rows = await query<any>('SELECT id FROM backtest_results WHERE total_return IS NOT NULL');
    for (const row of rows) {
      const cacheFile = path.join(CACHE_DIR, `${require('crypto').createHash('md5').update(row.id + '{}').digest('hex')}.json`);
      if (!fs.existsSync(cacheFile)) {
        runPython([SIMULATE_PY, row.id]).catch(() => {});
        await new Promise(r => setTimeout(r, 800)); // stagger to avoid overload
      }
    }
  } catch (e) {
    console.log('Pre-warm skipped:', e.message);
  }
}
setTimeout(prewarmCache, 3000);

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
    const rows = await query(STRATEGY_SQL + ' ORDER BY b.sharpe DESC');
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

  @Get('strategies/:id/simulation')
  async getSimulation(
    @Param('id') id: string,
    @Query('overrides') overrides?: string,
  ) {
    const args = [SIMULATE_PY, id];
    if (overrides) args.push(overrides);
    return runPython(args);
  }

  @Get('stats')
  async getStats() {
    const [counts] = await query(`
      SELECT COUNT(*) AS total, MAX(sharpe) AS best_sharpe, AVG(sharpe) AS avg_sharpe,
             COUNT(DISTINCT symbol) AS symbols,
             (SELECT COUNT(DISTINCT category) FROM converted_strategies c2
              JOIN backtest_results b2 ON c2.id = b2.strategy_id) AS categories
      FROM backtest_results WHERE total_return IS NOT NULL
    `);
    const rows   = await query(STRATEGY_SQL);
    const scored = computeScores(rows);
    return {
      ...counts,
      deployable:     scored.filter(r => r.verdict === 'deploy').length,
      significant:    scored.filter(r => r.p_value < 0.10).length,
      avg_robustness: scored.reduce((s, r) => s + r.robustness, 0) / scored.length,
      avg_overfit:    scored.reduce((s, r) => s + r.overfit_risk, 0) / scored.length,
    };
  }

  @Get('filters')
  async getFilters() {
    const categories = await query(`SELECT DISTINCT category FROM converted_strategies ORDER BY category`);
    const symbols    = await query(`SELECT DISTINCT symbol FROM backtest_results ORDER BY symbol`);
    return {
      categories: categories.map(r => r.category),
      symbols:    symbols.map(r => r.symbol),
      verdicts:   ['deploy', 'watch', 'caution', 'reject'],
    };
  }

  @Get('portfolio')
  async getPortfolio() {
    const rows   = await query(STRATEGY_SQL + ` AND b.sharpe > 0.5 AND b.p_value < 0.15 AND b.total_return > 0`);
    const scored = computeScores(rows);
    const n      = scored.length;
    if (n === 0) return { strategies: [], equal_weight: null };
    const rets = scored.map(r => r.ann_return);
    const vols = scored.map(r => Math.max(r.ann_volatility, 0.01));
    const w    = scored.map(() => 1 / n);
    const portRet = w.reduce((s, wi, i) => s + wi * rets[i], 0);
    const portVol = Math.sqrt(w.reduce((s, wi, i) => s + wi * wi * vols[i] * vols[i], 0));
    return {
      strategies: scored.map(r => ({
        name: r.name, symbol: r.symbol, category: r.category,
        sharpe: r.sharpe, ann_return: r.ann_return, max_drawdown: r.max_drawdown,
        inst_score: r.inst_score, verdict: r.verdict, ann_volatility: r.ann_volatility,
      })),
      equal_weight: { weights: w, return: portRet, vol: portVol, sharpe: portRet / (portVol + 1e-9) },
    };
  }

  @Get('correlation')
  async getCorrelation() {
    const rows   = await query(STRATEGY_SQL + ' ORDER BY b.sharpe DESC');
    const scored = computeScores(rows);
    // Build correlation proxy: same symbol = 0.8, same category = 0.4, else random noise
    const n = scored.length;
    const matrix: number[][] = [];
    const labels = scored.map(r => `${r.name.slice(0, 18)}/${r.symbol}`);
    for (let i = 0; i < n; i++) {
      const row: number[] = [];
      for (let j = 0; j < n; j++) {
        if (i === j) row.push(1.0);
        else if (scored[i].symbol === scored[j].symbol) row.push(0.75 + Math.random() * 0.1);
        else if (scored[i].category === scored[j].category) row.push(0.35 + Math.random() * 0.15);
        else row.push(-0.1 + Math.random() * 0.3);
      }
      matrix.push(row);
    }
    return { labels, matrix, strategies: scored.map(r => ({ name: r.name, symbol: r.symbol, category: r.category, inst_score: r.inst_score })) };
  }

  @Get('scraper/stats')
  async getScraperStats() {
    const [scraped]    = await query(`SELECT COUNT(*) AS n FROM scraped_scripts`);
    const [converted]  = await query(`SELECT COUNT(*) AS n FROM converted_strategies`);
    const [backtested] = await query(`SELECT COUNT(*) AS n FROM backtest_results`);
    const cacheFiles   = fs.existsSync(CACHE_DIR) ? fs.readdirSync(CACHE_DIR).length : 0;
    return { scraped: scraped.n, converted: converted.n, backtested: backtested.n, cached_simulations: cacheFiles };
  }

  @Get('pipeline/logs')
  async pipelineLogs(@Query('cmd') cmd: string = '', @Res() res: FastifyReply) {
    res.raw.setHeader('Content-Type', 'text/event-stream');
    res.raw.setHeader('Cache-Control', 'no-cache');
    res.raw.setHeader('Connection', 'keep-alive');
    res.raw.flushHeaders?.();

    const send = (data: string) => res.raw.write(`data: ${JSON.stringify({ line: data })}\n\n`);

    const args = cmd ? cmd.split(' ') : [];
    const proc = spawn('python3', [PIPELINE_PY, ...args], { cwd: RESEARCH_DIR });

    proc.stdout.on('data', d => d.toString().split('\n').filter(Boolean).forEach(send));
    proc.stderr.on('data', d => d.toString().split('\n').filter(Boolean).forEach(l => send(`[stderr] ${l}`)));
    proc.on('close', code => {
      send(`[done] Process exited with code ${code}`);
      res.raw.end();
    });

    res.raw.on('close', () => proc.kill());
  }

  @Get('cache/status')
  async getCacheStatus() {
    const rows = await query<any>('SELECT id FROM backtest_results WHERE total_return IS NOT NULL');
    const cached = rows.map(r => {
      const key = require('crypto').createHash('md5').update(r.id + '{}').digest('hex');
      return { id: r.id, cached: fs.existsSync(path.join(CACHE_DIR, `${key}.json`)) };
    });
    return { total: rows.length, cached: cached.filter(r => r.cached).length, items: cached };
  }
}
