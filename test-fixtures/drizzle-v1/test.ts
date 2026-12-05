import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import type { PgliteClient } from "drizzle-orm/pglite";
import { integer, pgTable, text } from "drizzle-orm/pg-core";
import { defineRelations, sql } from "drizzle-orm";
import type { CursorConfig } from "drizzle-cursor";
import { generateCursor } from "drizzle-cursor";

const users = pgTable("users", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull(),
});

const items = pgTable("items", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  firstName: text("first_name").notNull(),
  rank: integer("rank").notNull(),
});

const memberships = pgTable("memberships", {
  orgId: integer("org_id").notNull(),
  userId: integer("user_id").notNull(),
});

const relations = defineRelations({ users, items, memberships }, (r) => ({}));

async function main() {
  const client = new PGlite() as PgliteClient;
  const db = drizzle({ client, relations });

  await db.execute(
    sql`create table users (id integer generated always as identity primary key, slug text not null);`,
  );

  for (let i = 1; i <= 20; i++) {
    await db
      .insert(users)
      .values({ slug: `slug-${String(i).padStart(2, "0")}` });
  }

  const cursor = generateCursor({
    primaryCursor: { key: "id", schema: users.id, order: "ASC" },
    cursors: [{ key: "slug", schema: users.slug, order: "ASC" }],
  });

  /*****************
   * QUERY BUILDER *
   *****************/

  const queryBuilderPage1 = await db
    .select({ id: users.id, slug: users.slug })
    .from(users)
    .orderBy(...cursor.orderBy)
    .where(cursor.where())
    .limit(5);

  assert.equal(queryBuilderPage1.length, 5);
  assert.equal(queryBuilderPage1[0]?.slug, "slug-01");

  const queryBuilderPage2 = await db
    .select({ id: users.id, slug: users.slug })
    .from(users)
    .orderBy(...cursor.orderBy)
    .where(cursor.where(cursor.serialize(queryBuilderPage1.at(-1))))
    .limit(5);

  assert.equal(queryBuilderPage2.length, 5);
  assert.equal(queryBuilderPage2[0]?.slug, "slug-06");

  /*****************************************************************
   * QUERY V2 (db.query)                                           *
   * RQB v1 (db._query) was removed in drizzle-orm 1.0.0-rc.x —    *
   * see "Drizzle 1.0 RC and db._query" in the README.             *
   *****************************************************************/

  const queryV2Page1 = await db.query.users.findMany({
    orderBy: cursor.relations.orderBy,
    where: cursor.relations.where(),
    limit: 5,
  });

  assert.equal(queryV2Page1.length, 5);
  assert.equal(queryV2Page1[0].slug, "slug-01");

  const queryV2Page2 = await db.query.users.findMany({
    orderBy: cursor.relations.orderBy,
    where: cursor.relations.where(queryV2Page1.at(-1)),
    limit: 5,
  });

  assert.equal(queryV2Page2.length, 5);
  assert.equal(queryV2Page2[0]?.slug, "slug-06");

  /**********************
   * SQL EXPRESSION CURSOR
   * Table: items(id, firstName, rank)
   * Sort: rank::text || '-' || upper(firstName) ASC, then id ASC
   **********************/

  await db.execute(
    sql`create table items (id integer generated always as identity primary key, first_name text not null, rank integer not null);`,
  );

  // Insert order matters for id assignment
  // rank=2 "alpha" → id=1, rank=1 "beta" → id=2, rank=3 "gamma" → id=3
  // rank=1 "delta" → id=4, rank=2 "epsilon" → id=5, rank=3 "zeta" → id=6
  for (const row of [
    { firstName: "alpha", rank: 2 },
    { firstName: "beta", rank: 1 },
    { firstName: "gamma", rank: 3 },
    { firstName: "delta", rank: 1 },
    { firstName: "epsilon", rank: 2 },
    { firstName: "zeta", rank: 3 },
  ]) {
    await db.insert(items).values(row);
  }

  // SQL expression: rank || '-' || upper(firstName)
  // Sorted: "1-BETA","1-DELTA","2-ALPHA","2-EPSILON","3-GAMMA","3-ZETA"
  const rankUpperName = sql<string>`${items.rank}::text || '-' || upper(${items.firstName})`;
  const sqlCursor = generateCursor({
    primaryCursor: { key: "id", schema: items.id, order: "ASC" },
    cursors: [{ key: "rankUpperName", sql: rankUpperName, order: "ASC" }],
  });

  /*****************
   * QUERY BUILDER  *
   *****************/

  const sqlQbPage1 = await db
    .select({ id: items.id, firstName: items.firstName, rank: items.rank, rankUpperName })
    .from(items)
    .orderBy(...sqlCursor.orderBy)
    .where(sqlCursor.where())
    .limit(3);

  assert.equal(sqlQbPage1.length, 3);
  assert.equal(sqlQbPage1[0]?.firstName, "beta");
  assert.equal(sqlQbPage1[1]?.firstName, "delta");
  assert.equal(sqlQbPage1[2]?.firstName, "alpha");

  const sqlQbPage2 = await db
    .select({ id: items.id, firstName: items.firstName, rank: items.rank, rankUpperName })
    .from(items)
    .orderBy(...sqlCursor.orderBy)
    .where(sqlCursor.where(sqlCursor.serialize(sqlQbPage1.at(-1))))
    .limit(3);

  assert.equal(sqlQbPage2.length, 3);
  assert.equal(sqlQbPage2[0]?.firstName, "epsilon");
  assert.equal(sqlQbPage2[1]?.firstName, "gamma");
  assert.equal(sqlQbPage2[2]?.firstName, "zeta");

  // relations.orderBy is a function when SQL cursors are present
  assert.equal(typeof sqlCursor.relations.orderBy, "function");

  /*************************************************
   * COMPOSITE PRIMARY CURSOR (issue #19)          *
   * primaryCursor: [orgId, userId]; walk all pages *
   *************************************************/

  await db.execute(
    sql`create table memberships (org_id integer not null, user_id integer not null, primary key (org_id, user_id));`,
  );
  // Insert out of order so the result order comes from the cursor, not insertion.
  for (const orgId of [3, 1, 2]) {
    for (const userId of [4, 2, 3, 1]) {
      await db.insert(memberships).values({ orgId, userId });
    }
  }
  const expectedPairs = [1, 2, 3].flatMap((o) => [1, 2, 3, 4].map((u) => `${o}-${u}`));

  const pkCursor = generateCursor({
    primaryCursor: [
      { key: "orgId", schema: memberships.orgId },
      { key: "userId", schema: memberships.userId },
    ],
  });

  const qbPairs: string[] = [];
  let qbToken: string | null = null;
  for (let page = 0; page < 10; page++) {
    const rows = await db
      .select()
      .from(memberships)
      .orderBy(...pkCursor.orderBy)
      .where(pkCursor.where(qbToken))
      .limit(5);
    if (rows.length === 0) break;
    qbPairs.push(...rows.map((r) => `${r.orgId}-${r.userId}`));
    qbToken = pkCursor.serialize(rows.at(-1));
  }
  assert.deepEqual(qbPairs, expectedPairs);

  const rqbPairs: string[] = [];
  let rqbToken: string | null = null;
  for (let page = 0; page < 10; page++) {
    const rows = await db.query.memberships.findMany({
      orderBy: pkCursor.relations.orderBy,
      where: pkCursor.relations.where(rqbToken),
      limit: 5,
    });
    if (rows.length === 0) break;
    rqbPairs.push(...rows.map((r) => `${r.orgId}-${r.userId}`));
    rqbToken = pkCursor.serialize(rows.at(-1));
  }
  assert.deepEqual(rqbPairs, expectedPairs);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
