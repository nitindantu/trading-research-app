import * as duckdb from 'duckdb';
import * as path from 'path';

const DB_PATH = path.resolve(__dirname, '../../../..', 'trading-research/tradingview/alpha_db.duckdb');

let _db: duckdb.Database | null = null;

export function getDb(): duckdb.Database {
  if (!_db) {
    _db = new duckdb.Database(DB_PATH, { access_mode: 'READ_ONLY' });
  }
  return _db;
}

export function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const db = getDb();
    const conn = db.connect();
    conn.all(sql, ...params, (err: Error | null, rows: T[]) => {
      conn.close();
      if (err) reject(err);
      else resolve(rows);
    });
  });
}
