import type { SQL } from "drizzle-orm";

export type TableCursor = { order?: "ASC" | "DESC"; key: string; schema: unknown };
export type SQLCursor = { order?: "ASC" | "DESC"; key: string; sql: SQL };
export type Cursor = TableCursor | SQLCursor;

export type RelationsOrderBy = Record<string, "asc" | "desc">;
export type RelationsWhere = {
  RAW?: (table: unknown) => SQL;
  [key: string]: unknown;
};

/**
 * C is an optional parameter for user-facing type annotations
 * (e.g. `CursorConfig<SQLCursor>`).
 *
 * generateCursor uses the non-parameterised form `CursorConfig` (= CursorConfig<Cursor>)
 * as its constraint so TypeScript infers C as the full config literal type, not as a
 * unified cursor type — which would fail when different columns are used as cursors.
 */
export type CursorConfig<C extends Cursor = Cursor> = {
  /**
   * The unique tiebreaker that makes the sort deterministic — usually the primary key.
   * For a composite primary key pass its columns in order, e.g.
   * `[{ key: "orgId", schema: t.orgId }, { key: "id", schema: t.id }]`.
   * The list must be non-empty: build it inline, or with `as const` / `[Cursor, ...Cursor[]]` if
   * you assemble it in a variable (a plain `Cursor[]` may be empty, so it is rejected).
   */
  primaryCursor: C | readonly [C, ...C[]];
  cursors?: Array<C>;
};
