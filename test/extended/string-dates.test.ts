import { generateCursor } from "../../src";
import type { SQL } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { PgDialect, date, pgTable, serial, timestamp } from "drizzle-orm/pg-core";
import { MySqlDialect, datetime, int, mysqlTable } from "drizzle-orm/mysql-core";
import * as sqliteCore from "drizzle-orm/sqlite-core";
import { integer, sqliteTable } from "drizzle-orm/sqlite-core";

// drizzle 0.x exports `SQLiteSyncDialect` (its `SQLiteDialect` is abstract); 1.0 only `SQLiteDialect`.
const SQLiteRenderDialect = ("SQLiteSyncDialect" in sqliteCore
  ? sqliteCore.SQLiteSyncDialect
  : (sqliteCore as { SQLiteDialect: unknown }).SQLiteDialect) as new () => {
  sqlToQuery(sql: SQL): { sql: string; params: unknown[] };
};

/**
 * Issue #6: a last row that went through JSON (API response, server action, tRPC without
 * superjson…) carries dates as ISO strings. Rendering `cursor.where(row)` used to throw
 * `value.toISOString is not a function` for date-mode columns, because drizzle maps the param
 * with the column's `mapToDriverValue`. These tests render the SQL (where drizzle maps params),
 * which is what the existing date tests did not do.
 */

const createdAt = new Date("2024-03-05T10:20:30.123Z");
const jsonRoundTrip = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const pgUsers = pgTable("users", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").notNull(),
  createdAtString: timestamp("created_at_string", { mode: "string" }).notNull(),
  day: date("day", { mode: "date" }).notNull(),
});

const render = {
  pg: (where: SQL | undefined) => new PgDialect().sqlToQuery(where!),
  mysql: (where: SQL | undefined) => new MySqlDialect().sqlToQuery(where!),
  sqlite: (where: SQL | undefined) => new SQLiteRenderDialect().sqlToQuery(where!),
};

describe("string dates in the last row (issue #6)", () => {
  test("pg timestamp: string date renders the same query as a Date", () => {
    const cursor = generateCursor({
      cursors: [{ key: "createdAt", schema: pgUsers.createdAt, order: "DESC" }],
      primaryCursor: { key: "id", schema: pgUsers.id, order: "DESC" },
    });
    const row = { id: 3, createdAt };

    const fromString = render.pg(cursor.where(jsonRoundTrip(row)));
    expect(fromString).toEqual(render.pg(cursor.where(row)));
    expect(fromString.params).toContain(createdAt.toISOString());
  });

  test("pg date (mode: date): string date is converted too", () => {
    const cursor = generateCursor({
      cursors: [{ key: "day", schema: pgUsers.day }],
      primaryCursor: { key: "id", schema: pgUsers.id },
    });
    const row = { id: 3, day: createdAt };

    expect(render.pg(cursor.where(jsonRoundTrip(row)))).toEqual(render.pg(cursor.where(row)));
  });

  test("mysql datetime: string date renders the same query as a Date", () => {
    const users = mysqlTable("users", { id: int("id").primaryKey(), createdAt: datetime("created_at").notNull() });
    const cursor = generateCursor({
      cursors: [{ key: "createdAt", schema: users.createdAt }],
      primaryCursor: { key: "id", schema: users.id },
    });
    const row = { id: 3, createdAt };

    expect(render.mysql(cursor.where(jsonRoundTrip(row)))).toEqual(render.mysql(cursor.where(row)));
  });

  test("sqlite integer timestamp: string date renders the same query as a Date", () => {
    const users = sqliteTable("users", {
      id: integer("id").primaryKey(),
      createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    });
    const cursor = generateCursor({
      cursors: [{ key: "createdAt", schema: users.createdAt }],
      primaryCursor: { key: "id", schema: users.id },
    });
    const row = { id: 3, createdAt };

    expect(render.sqlite(cursor.where(jsonRoundTrip(row)))).toEqual(render.sqlite(cursor.where(row)));
  });

  test("string-mode columns keep their string value", () => {
    const cursor = generateCursor({
      cursors: [{ key: "createdAtString", schema: pgUsers.createdAtString }],
      primaryCursor: { key: "id", schema: pgUsers.id },
    });
    const value = "2024-03-05 10:20:30.123";

    expect(render.pg(cursor.where({ id: 3, createdAtString: value })).params).toContain(value);
  });

  test("non-date strings on a date column are passed through untouched", () => {
    const cursor = generateCursor({
      cursors: [{ key: "createdAt", schema: pgUsers.createdAt }],
      primaryCursor: { key: "id", schema: pgUsers.id },
    });

    const where = cursor.relations.where({ id: 3, createdAt: "not a date" });
    expect(where.OR?.[0]).toEqual({ createdAt: { gt: "not a date" } });
  });

  test("relations.where (RQB v2) gets Date values back", () => {
    const cursor = generateCursor({
      cursors: [{ key: "createdAt", schema: pgUsers.createdAt, order: "DESC" }],
      primaryCursor: { key: "id", schema: pgUsers.id, order: "DESC" },
    });

    const where = cursor.relations.where(jsonRoundTrip({ id: 3, createdAt }));
    expect(where).toEqual({
      OR: [{ createdAt: { lt: createdAt } }, { createdAt: { eq: createdAt }, id: { lt: 3 } }],
    });
    expect(where.OR?.[0]?.createdAt).toEqual({ lt: expect.any(Date) });
  });
});
