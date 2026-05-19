# Trading Research Platform

Institutional-grade quantitative strategy research web app.

## Stack
- **Frontend**: React + Vite + TypeScript + Tailwind CSS + Radix UI + Plotly.js
- **Backend**: NestJS + Fastify serving DuckDB (reads from `trading-research/tradingview/alpha_db.duckdb`)

## Getting Started

```bash
npm install
npm run dev        # starts both backend :3001 and frontend :5173
```

Or separately:
```bash
npm run dev:backend    # http://localhost:3001
npm run dev:frontend   # http://localhost:5173
```

## Pages
| Route | Description |
|-------|-------------|
| `/` | Dashboard — KPIs, top 10 strategies, pipeline health |
| `/strategies` | Full leaderboard — sortable, filterable by category/symbol/verdict |
| `/strategies/:id` | Strategy detail — full institutional tearsheet + Plotly charts |
| `/portfolio` | Portfolio construction — equal weight allocation + risk-return scatter |
| `/pipeline` | Pipeline status — scrape → convert → backtest funnel |

## API Endpoints
```
GET /api/stats           — universe KPIs
GET /api/strategies      — all strategies (supports ?category= &symbol= &verdict= &sort= &limit=)
GET /api/strategies/:id  — single strategy full metrics
GET /api/filters         — available filter options
GET /api/portfolio       — portfolio construction
GET /api/scraper/stats   — pipeline counts
```

## Data Source
Reads from `../trading-research/tradingview/alpha_db.duckdb` (relative path).
Run `python run_pipeline.py` in the `trading-research` repo to populate data.
