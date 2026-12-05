import { generateCursor, parse, serialize } from "../src";
import type { Cursor, CursorConfig } from "../src";
import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { PgDialect, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { describe, expect, test } from "vitest";

// Issue #19: composite primary keys as `primaryCursor: [...]`.

const memberships = pgTable("memberships", {
  orgId: integer("org_id").notNull(),
  userId: integer("user_id").notNull(),
  createdAt: timestamp("created_at").notNull(),
});

const users = pgTable("users", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull(),
  createdAt: timestamp("created_at").notNull(),
});

const render = (where: SQL | undefined) => new PgDialect().sqlToQuery(where!);
const createdAt = new Date("2024-03-05T10:20:30.123Z");
const row = { orgId: 2, userId: 7, createdAt };

describe("composite primaryCursor (array)", () => {
  const composite = generateCursor({
    cursors: [{ key: "createdAt", schema: memberships.createdAt, order: "DESC" }],
    primaryCursor: [
      { key: "orgId", schema: memberships.orgId },
      { key: "userId", schema: memberships.userId },
    ],
  });
  // The pre-#19 workaround: extra primary key parts moved into `cursors`.
  const workaround = generateCursor({
    cursors: [
      { key: "createdAt", schema: memberships.createdAt, order: "DESC" },
      { key: "orgId", schema: memberships.orgId },
    ],
    primaryCursor: { key: "userId", schema: memberships.userId },
  });

  test("orderBy and where match the cursors-array workaround", () => {
    expect(render(sql.join(composite.orderBy, sql`, `))).toEqual(
      render(sql.join(workaround.orderBy, sql`, `)),
    );
    expect(render(composite.where(row))).toEqual(render(workaround.where(row)));
    expect(composite.where()).toBeUndefined();
  });

  test("relations helpers match the workaround", () => {
    expect(composite.relations.orderBy).toEqual(workaround.relations.orderBy);
    expect(composite.relations.where(row)).toEqual(workaround.relations.where(row));
    expect(composite.relations.where()).toEqual({});
  });

  test("filters on every primary key part, in order", () => {
    const { sql: text, params } = render(composite.where(row));
    expect(text).toContain('"org_id"');
    expect(text).toContain('"user_id"');
    expect(params).toEqual(expect.arrayContaining([2, 7]));
  });

  test("tokens round-trip every primary key part", () => {
    const token = composite.serialize({ ...row, extra: "ignored" });
    expect(composite.parse(token)).toEqual(row);
    expect(render(composite.where(token))).toEqual(render(composite.where(row)));
  });

  test("standalone serialize/parse accept the array form", () => {
    const config: CursorConfig = {
      primaryCursor: [
        { key: "orgId", schema: memberships.orgId },
        { key: "userId", schema: memberships.userId },
      ],
    };
    expect(parse(config, serialize(config, row))).toEqual({ orgId: 2, userId: 7 });
  });

  test("a single-element array behaves like a single cursor", () => {
    const single = generateCursor({ primaryCursor: { key: "id", schema: users.id } });
    const array = generateCursor({ primaryCursor: [{ key: "id", schema: users.id }] });
    expect(render(array.where({ id: 3 }))).toEqual(render(single.where({ id: 3 })));
    expect(array.serialize({ id: 3 })).toEqual(single.serialize({ id: 3 }));
  });

  test("readonly (as const) arrays are accepted", () => {
    const primaryCursor = [
      { key: "orgId", schema: memberships.orgId },
      { key: "userId", schema: memberships.userId },
    ] as const;
    expect(generateCursor({ primaryCursor }).orderBy).toHaveLength(2);
  });

  test("an empty array is a type error, and still throws at runtime (plain JS callers)", () => {
    // @ts-expect-error primaryCursor needs at least one cursor
    expect(() => generateCursor({ primaryCursor: [] })).toThrow(/non-empty array/);
  });

  test("type: the array must be non-empty (checked by `pnpm run lint`)", () => {
    const orgId = { key: "orgId", schema: memberships.orgId };
    const userId = { key: "userId", schema: memberships.userId };

    // A list built in a variable widens to `Cursor[]`, which may be empty: use `as const`…
    const widened = [orgId, userId];
    // @ts-expect-error `{...}[]` is not known to be non-empty
    expect(() => generateCursor({ primaryCursor: widened })).not.toThrow();
    const asConst = [orgId, userId] as const;
    expect(generateCursor({ primaryCursor: asConst }).orderBy).toHaveLength(2);

    // …or annotate it as a non-empty tuple.
    const annotated: [Cursor, ...Cursor[]] = [orgId, userId];
    expect(generateCursor({ primaryCursor: annotated }).orderBy).toHaveLength(2);
  });

  test("a SQL cursor inside the array makes relations.orderBy a callback (type and value)", () => {
    const cursor = generateCursor({
      primaryCursor: [
        { key: "orgId", sql: sql<number>`${memberships.orgId}` },
        { key: "userId", schema: memberships.userId },
      ],
    });
    // Compile-time: assignable only when ConfigHasSqlCursor sees the SQL cursor in the array.
    const orderBy: () => SQL[] = cursor.relations.orderBy;
    expect(orderBy()).toHaveLength(2);
  });
});

describe("single primaryCursor stays backwards compatible", () => {
  test("token is byte-for-byte what 0.7.4 produced", () => {
    const cursor = generateCursor({
      primaryCursor: { key: "id", schema: users.id },
      cursors: [
        { key: "slug", schema: users.slug },
        { key: "createdAt", schema: users.createdAt, order: "DESC" },
      ],
    });
    // Captured from drizzle-cursor 0.7.4 before #19.
    const token =
      "eyJpZCI6Nywic2x1ZyI6InNsdWctMDciLCJjcmVhdGVkQXQiOiIyMDI0LTAzLTA1VDEwOjIwOjMwLjEyM1oifQ==";

    expect(cursor.serialize({ id: 7, slug: "slug-07", createdAt, extra: "ignored" })).toBe(token);
    expect(cursor.parse(token)).toEqual({ id: 7, slug: "slug-07", createdAt });
  });
});
