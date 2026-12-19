import pg from 'pg';
import { config } from './config.js';

export const pool = new pg.Pool({ connectionString: config.pg });

let buffer = [];

export function enqueue(msg) {
  buffer.push(msg);
}

// Toplu insert: her mesajda ayrı INSERT yerine tamponu periyodik yazar.
export async function flush() {
  if (buffer.length === 0) return;
  const rows = buffer;
  buffer = [];
  try {
    await pool.query(
      `INSERT INTO positions (ts, vehicle_id, lon, lat, heading, speed)
       SELECT * FROM unnest($1::timestamptz[], $2::text[], $3::float8[],
                            $4::float8[], $5::real[], $6::real[])`,
      [
        rows.map((r) => r.ts),
        rows.map((r) => r.id),
        rows.map((r) => r.lon),
        rows.map((r) => r.lat),
        rows.map((r) => r.heading),
        rows.map((r) => r.speed),
      ],
    );
  } catch (e) {
    console.error('insert failed', e.message);
  }
}

export async function history({ from, to, stepSec }) {
  const { rows } = await pool.query(
    `SELECT vehicle_id AS id,
            time_bucket(make_interval(secs => $3), ts) AS t,
            last(lon, ts) AS lon,
            last(lat, ts) AS lat
       FROM positions
      WHERE ts >= $1 AND ts <= $2
      GROUP BY 1, 2
      ORDER BY 1, 2`,
    [from, to, stepSec],
  );
  return rows;
}
