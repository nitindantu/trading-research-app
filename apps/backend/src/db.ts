import { execFile } from 'child_process';
import * as path from 'path';

const DB_PATH = path.resolve(__dirname, '../../../..', 'trading-research/tradingview/alpha_db.duckdb');

const PYTHON_SCRIPT = `
import sys, json, duckdb
db = duckdb.connect(sys.argv[1], read_only=True)
sql  = sys.argv[2]
params = json.loads(sys.argv[3]) if len(sys.argv) > 3 else []
rows = db.execute(sql, params).fetchdf()
print(rows.to_json(orient='records', date_format='iso'))
`;

export function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  return new Promise((resolve, reject) => {
    execFile(
      'python3',
      ['-c', PYTHON_SCRIPT, DB_PATH, sql, JSON.stringify(params)],
      { maxBuffer: 50 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(stderr || err.message));
        try { resolve(JSON.parse(stdout)); }
        catch (e) { reject(new Error('JSON parse failed: ' + stdout.slice(0, 200))); }
      }
    );
  });
}
