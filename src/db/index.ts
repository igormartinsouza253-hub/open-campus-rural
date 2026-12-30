import "server-only";

import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

let pool: Pool | undefined;
let directPool: Pool | undefined;
let database: NodePgDatabase<typeof schema> | undefined;

export function getPool() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL não configurada");
  pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 8_000,
    query_timeout: 15_000,
  });
  attachDatabasePool(pool);
  return pool;
}

export function getDirectPool() {
  if (directPool) return directPool;
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
  if (!connectionString) throw new Error("DATABASE_URL_UNPOOLED não configurada");
  directPool = new Pool({
    connectionString,
    max: 2,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 8_000,
    query_timeout: 15_000,
  });
  attachDatabasePool(directPool);
  return directPool;
}

export function getDb() {
  if (!database) database = drizzle({ client: getPool(), schema });
  return database;
}
