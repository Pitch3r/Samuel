import "server-only";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { databaseUrl } from "@/lib/env";

/*
 * MySQL / MariaDB access (Hostinger's database). Each record is stored as a
 * JSON document in a `doc` column, with the fields used for lookups copied
 * into indexed columns beside it. The tables are created automatically on
 * first use, under a lock so two server processes never race.
 */

export type Conn = Pool | PoolConnection;
type Value = string | number | null;

const shared = globalThis as typeof globalThis & { __prmsPool?: Pool; __prmsSchema?: Promise<void> };

export function pool(): Pool {
  if (shared.__prmsPool) return shared.__prmsPool;
  const uri = databaseUrl();
  if (!uri) throw new Error("DATABASE_URL is not set. See README, section 3.");
  shared.__prmsPool = mysql.createPool({
    uri,
    connectionLimit: Number(process.env.DB_POOL_SIZE ?? 5),
    waitForConnections: true,
    enableKeepAlive: true,
    charset: "utf8mb4",
    timezone: "Z",
    dateStrings: true,
  });
  return shared.__prmsPool;
}

const SCHEMA_VERSION = 1;

/*
 * Tables with their extra columns and indexes. Every table also has `id` and
 * `doc`. Ids and lookup columns compare exactly (binary), so "ABC" never
 * matches "abc" and accents are never folded together.
 */
const KEY = "VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin";
const TABLES: Record<string, string[]> = {
  users: [
    "email VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL",
    "role VARCHAR(16) NOT NULL",
    "password_hash VARCHAR(255) NULL",
    "UNIQUE KEY users_email (email)",
  ],
  categories: [],
  clients: [],
  assignments: [
    "status VARCHAR(20) NOT NULL",
    `client_id ${KEY} NULL`,
    `category_id ${KEY} NOT NULL`,
    "KEY assignments_client (client_id)",
    "KEY assignments_category (category_id)",
  ],
  assignment_assignees: [`uid ${KEY} NOT NULL`, "KEY assignment_assignees_uid (uid)"],
  assignment_updates: [`assignment_id ${KEY} NOT NULL`, "KEY assignment_updates_assignment (assignment_id)"],
  assignment_files: [`assignment_id ${KEY} NOT NULL`, "KEY assignment_files_assignment (assignment_id)"],
  time_logs: [
    `uid ${KEY} NOT NULL`,
    `assignment_id ${KEY} NULL`,
    "date CHAR(10) CHARACTER SET ascii NOT NULL",
    "KEY time_logs_uid (uid)",
    "KEY time_logs_date (date)",
    "KEY time_logs_assignment (assignment_id)",
  ],
  work_reports: [`uid ${KEY} NOT NULL`, "KEY work_reports_uid (uid)"],
  attendance: [`uid ${KEY} NOT NULL`, "date CHAR(10) CHARACTER SET ascii NOT NULL", "KEY attendance_uid (uid)", "KEY attendance_date (date)"],
  devices: [],
  sessions: [
    `uid ${KEY} NOT NULL`,
    "ended_at VARCHAR(32) CHARACTER SET ascii NULL",
    "expires_at VARCHAR(32) CHARACTER SET ascii NOT NULL",
    "KEY sessions_uid (uid)",
    "KEY sessions_open (ended_at)",
  ],
  login_events: ["at VARCHAR(32) CHARACTER SET ascii NOT NULL", "KEY login_events_at (at)"],
  settings: [],
  notifications: [`uid ${KEY} NOT NULL`, "is_read TINYINT(1) NOT NULL DEFAULT 0", "KEY notifications_uid (uid, is_read)"],
  activity: [
    "at VARCHAR(32) CHARACTER SET ascii NOT NULL",
    `entity_id ${KEY} NOT NULL`,
    `actor_id ${KEY} NOT NULL`,
    "KEY activity_at (at)",
    "KEY activity_entity (entity_id)",
    "KEY activity_actor (actor_id)",
  ],
  announcements: [],
  counters: [],
  rate_limits: ["hits INT NOT NULL", "window_start BIGINT NOT NULL", "expires_at BIGINT NOT NULL", "KEY rate_limits_expires (expires_at)"],
};

async function migrate() {
  const conn = await pool().getConnection();
  try {
    await conn.query("SELECT GET_LOCK('prms_schema', 60)");
    await conn.query("CREATE TABLE IF NOT EXISTS schema_version (id TINYINT PRIMARY KEY, version INT NOT NULL) ENGINE=InnoDB");
    const [rows] = await conn.query<RowDataPacket[]>("SELECT version FROM schema_version WHERE id = 1");
    const current = (rows[0]?.version as number | undefined) ?? 0;
    if (current < SCHEMA_VERSION) {
      for (const [name, columns] of Object.entries(TABLES)) {
        // assignment_assignees has no document: one row per person on an assignment.
        const base =
          name === "assignment_assignees"
            ? [`assignment_id ${KEY} NOT NULL`, "PRIMARY KEY (assignment_id, uid)"]
            : [`id ${KEY} NOT NULL PRIMARY KEY`, "doc LONGTEXT NOT NULL"];
        const definition = name === "assignment_assignees" ? [base[0]!, ...columns, base[1]!] : [...base, ...columns];
        await conn.query(
          `CREATE TABLE IF NOT EXISTS \`${name}\` (${definition.join(", ")}) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        );
      }
      await conn.query("INSERT INTO schema_version (id, version) VALUES (1, ?) ON DUPLICATE KEY UPDATE version = VALUES(version)", [SCHEMA_VERSION]);
    }
  } finally {
    await conn.query("SELECT RELEASE_LOCK('prms_schema')").catch(() => undefined);
    conn.release();
  }
}

/** Creates the tables the first time the database is used by this process. */
export async function ready() {
  shared.__prmsSchema ??= migrate().catch((error) => {
    shared.__prmsSchema = undefined;
    throw error;
  });
  await shared.__prmsSchema;
}

export async function query<T extends RowDataPacket[] | ResultSetHeader = RowDataPacket[]>(sql: string, params: unknown[] = [], conn?: Conn) {
  await ready();
  const [result] = await (conn ?? pool()).query<T>(sql, params);
  return result;
}

const DEADLOCK = 1213;

/**
 * Runs work in one transaction; it is rolled back if anything throws. When
 * the database picks this transaction as a deadlock victim, the work is run
 * again (up to three times), so the callback must only touch the database.
 */
export async function inTransaction<R>(work: (conn: PoolConnection) => Promise<R>): Promise<R> {
  await ready();
  for (let attempt = 1; ; attempt++) {
    const conn = await pool().getConnection();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback().catch(() => undefined);
      if ((error as { errno?: number }).errno === DEADLOCK && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 40));
        continue;
      }
      throw error;
    } finally {
      conn.release();
    }
  }
}

/* ------------------------------------------------------------------ document tables */

export interface Table<T extends { id: string }> {
  name: string;
  /** Indexed columns copied from the document on every write. */
  columns?: (doc: T) => Record<string, Value>;
}

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

function ident(name: string) {
  if (!IDENTIFIER.test(name)) throw new Error(`Invalid column name: ${name}`);
  return `\`${name}\``;
}

/** Turns rows selected as (id, doc) into documents. */
export function docsFrom<T extends { id: string }>(rows: RowDataPacket[]): T[] {
  return rows.map((row) => parse<T>(row));
}

function parse<T extends { id: string }>(row: RowDataPacket): T {
  const doc = typeof row.doc === "string" ? JSON.parse(row.doc) : row.doc;
  return { ...(doc as Omit<T, "id">), id: String(row.id) } as T;
}

function serialise<T extends { id: string }>(doc: T) {
  const { id: _id, ...rest } = doc;
  void _id;
  return JSON.stringify(rest);
}

type Where = Record<string, Value | Value[] | { gte?: Value; lte?: Value }>;

function whereClause(where: Where = {}) {
  const parts: string[] = [];
  const params: unknown[] = [];
  for (const [column, value] of Object.entries(where)) {
    if (Array.isArray(value)) {
      if (!value.length) {
        parts.push("FALSE");
        continue;
      }
      parts.push(`${ident(column)} IN (${value.map(() => "?").join(", ")})`);
      params.push(...value);
    } else if (value === null) {
      parts.push(`${ident(column)} IS NULL`);
    } else if (typeof value === "object") {
      if (value.gte !== undefined) {
        parts.push(`${ident(column)} >= ?`);
        params.push(value.gte);
      }
      if (value.lte !== undefined) {
        parts.push(`${ident(column)} <= ?`);
        params.push(value.lte);
      }
    } else {
      parts.push(`${ident(column)} = ?`);
      params.push(value);
    }
  }
  return { sql: parts.length ? ` WHERE ${parts.join(" AND ")}` : "", params };
}

export async function getDoc<T extends { id: string }>(table: Table<T>, id: string, opts: { conn?: Conn; lock?: boolean } = {}) {
  if (!id) return null;
  const rows = await query(`SELECT id, doc FROM ${ident(table.name)} WHERE id = ?${opts.lock ? " FOR UPDATE" : ""}`, [id], opts.conn);
  return rows[0] ? parse<T>(rows[0]) : null;
}

export async function findDocs<T extends { id: string }>(
  table: Table<T>,
  where: Where = {},
  opts: { orderBy?: string; desc?: boolean; limit?: number; conn?: Conn; lock?: boolean } = {},
) {
  const clause = whereClause(where);
  const order = opts.orderBy ? ` ORDER BY ${ident(opts.orderBy)} ${opts.desc ? "DESC" : "ASC"}` : "";
  const limit = opts.limit ? ` LIMIT ${Math.max(1, Math.floor(opts.limit))}` : "";
  const rows = await query(`SELECT id, doc FROM ${ident(table.name)}${clause.sql}${order}${limit}${opts.lock ? " FOR UPDATE" : ""}`, clause.params, opts.conn);
  return rows.map((row) => parse<T>(row));
}

export async function countDocs<T extends { id: string }>(table: Table<T>, where: Where = {}, conn?: Conn) {
  const clause = whereClause(where);
  const rows = await query(`SELECT COUNT(*) AS total FROM ${ident(table.name)}${clause.sql}`, clause.params, conn);
  return Number(rows[0]?.total ?? 0);
}

/**
 * Inserts a new document. Unlike saveDoc it never replaces an existing row,
 * so a clash on any unique key (such as an email address) raises ER_DUP_ENTRY.
 */
export async function insertDoc<T extends { id: string }>(table: Table<T>, doc: T, conn?: Conn, extra: Record<string, Value> = {}) {
  const columns = { doc: serialise(doc), ...(table.columns?.(doc) ?? {}), ...extra };
  const names = Object.keys(columns);
  await query<ResultSetHeader>(
    `INSERT INTO ${ident(table.name)} (id, ${names.map(ident).join(", ")}) VALUES (?, ${names.map(() => "?").join(", ")})`,
    [doc.id, ...Object.values(columns)],
    conn,
  );
  return doc;
}

/** Inserts or replaces a whole document (by id). Never use it to create rows with other unique keys. */
export async function saveDoc<T extends { id: string }>(table: Table<T>, doc: T, conn?: Conn) {
  const columns = { doc: serialise(doc), ...(table.columns?.(doc) ?? {}) };
  const names = Object.keys(columns);
  const values = Object.values(columns);
  await query<ResultSetHeader>(
    `INSERT INTO ${ident(table.name)} (id, ${names.map(ident).join(", ")}) VALUES (?, ${names.map(() => "?").join(", ")})
     ON DUPLICATE KEY UPDATE ${names.map((name) => `${ident(name)} = VALUES(${ident(name)})`).join(", ")}`,
    [doc.id, ...values],
    conn,
  );
  return doc;
}

/**
 * Merges a patch into a document and returns the result, or null when the
 * document does not exist. Inside a transaction pass its connection; on its
 * own it takes a row lock in a transaction of its own.
 */
export async function updateDoc<T extends { id: string }>(
  table: Table<T>,
  id: string,
  patch: Partial<T> | ((current: T) => Partial<T>),
  conn?: PoolConnection,
): Promise<T | null> {
  const run = async (tx: PoolConnection) => {
    const current = await getDoc(table, id, { conn: tx, lock: true });
    if (!current) return null;
    const next = { ...current, ...(typeof patch === "function" ? patch(current) : patch), id } as T;
    await saveDoc(table, next, tx);
    return next;
  };
  return conn ? run(conn) : inTransaction(run);
}

export async function deleteDoc<T extends { id: string }>(table: Table<T>, id: string, conn?: Conn) {
  await query<ResultSetHeader>(`DELETE FROM ${ident(table.name)} WHERE id = ?`, [id], conn);
}

export async function deleteDocs<T extends { id: string }>(table: Table<T>, where: Where, conn?: Conn) {
  const clause = whereClause(where);
  if (!clause.sql) throw new Error("Refusing to delete every row of a table.");
  await query<ResultSetHeader>(`DELETE FROM ${ident(table.name)}${clause.sql}`, clause.params, conn);
}

/** Closes the pool (scripts and tests). */
export async function closePool() {
  await shared.__prmsPool?.end();
  shared.__prmsPool = undefined;
  shared.__prmsSchema = undefined;
}
