/**
 * Reads a JSON column value as the driver returned it. MySQL 8 hands back parsed JSON, but MariaDB
 * (production, ruling R7) stores JSON as LONGTEXT and returns a string, and Drizzle's mysql `json()`
 * column does not parse it. Callers validate the shape of the result themselves.
 */
export function readJsonColumn(value: unknown): unknown {
  if (typeof value === 'string') return JSON.parse(value);
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) return JSON.parse(value.toString('utf8'));
  return value;
}
