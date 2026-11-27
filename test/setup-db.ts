import path from 'node:path';
import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { createDB } from 'mysql-memory-server';
import mysql from 'mysql2/promise';

export interface TestDb {
  /** mysql:// connection URL for the throwaway database (migrations already applied). */
  url: string;
  stop(): Promise<void>;
}

/**
 * Starts an in-memory MySQL (downloaded on first use), applies the drizzle migrations
 * and returns its connection URL. Call `stop()` when the suite is done.
 */
export async function startTestDb(): Promise<TestDb> {
  const server = await createDB({ version: '8.4.x', dbName: 'academy_test', logLevel: 'ERROR' });
  const url = `mysql://${server.username}@127.0.0.1:${server.port}/${server.dbName}`;

  const conn = await mysql.createConnection(url);
  try {
    await migrate(drizzle(conn), { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  } finally {
    await conn.end();
  }

  return { url, stop: () => server.stop() };
}
