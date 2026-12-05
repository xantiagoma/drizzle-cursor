# drizzle-cursor

## v0.8.0

[compare changes](https://github.com/xantiagoma/drizzle-cursor/compare/v0.7.4...v0.8.0)

### 🚀 Enhancements

- Support composite primary keys in primaryCursor ([#42](https://github.com/xantiagoma/drizzle-cursor/pull/42))

### 🩹 Fixes

- Require at least one cursor in a primaryCursor array (type) ([#43](https://github.com/xantiagoma/drizzle-cursor/pull/43))

### ❤️ Contributors

- Santiago Montoya A. ([@xantiagoma](https://github.com/xantiagoma))

## v0.7.4

[compare changes](https://github.com/xantiagoma/drizzle-cursor/compare/v0.7.3...v0.7.4)

### 🩹 Fixes

- Accept ISO date strings in cursor.where() for date columns ([#41](https://github.com/xantiagoma/drizzle-cursor/pull/41))

### ❤️ Contributors

- Santiago Montoya A. ([@xantiagoma](https://github.com/xantiagoma))

## v0.7.3

[compare changes](https://github.com/xantiagoma/drizzle-cursor/compare/v0.7.2...v0.7.3)

### ⚠️ Upgrade notes

- Peer range is now `>=0.33.0 <2 || >=1.0.0-0 <2`, so `drizzle-orm@1.0.0-beta.x` / `1.0.0-rc.x` install without
  peer errors (#37).
- `cursor.relations.where()` returns `{}` instead of `undefined` on the first page (drizzle `>= 1.0.0-rc.5` throws on
  `findMany({ where: undefined })`). Its type is now `{ OR?: RelationsWhere[] }`: code that reads `.OR` directly needs
  `.OR?.`; passing the result to `findMany` is unchanged.
- Drizzle removed RQB v1 (`db._query`) in the 1.0 RCs. See the README for which version to pin if you still need it.

### 🩹 Fixes

- Update CI to pnpm 9 + node 22, remove local npm publish ([d6fcd6c](https://github.com/xantiagoma/drizzle-cursor/commit/d6fcd6c))
- Ignore scripts in CI install (better-sqlite3 build fails on node 22) ([be2236f](https://github.com/xantiagoma/drizzle-cursor/commit/be2236f))
- Suppress browser open on release (--no-open) ([11c44f3](https://github.com/xantiagoma/drizzle-cursor/commit/11c44f3))
- Skip GitHub Release if already exists ([eb6bbfa](https://github.com/xantiagoma/drizzle-cursor/commit/eb6bbfa))
- Support drizzle-orm 1.0 release candidates ([#40](https://github.com/xantiagoma/drizzle-cursor/pull/40))
- Add `repository`/`homepage`/`bugs` to package.json (required for npm provenance)

### 🤖 CI

- Publish to npm with trusted publishing (OIDC) ([#39](https://github.com/xantiagoma/drizzle-cursor/pull/39))

### ❤️ Contributors

- Santiago Montoya A. ([@xantiagoma](https://github.com/xantiagoma))
- Santiago Montoya ([@xantiagoma](https://github.com/xantiagoma))

## v0.7.2

[compare changes](https://github.com/xantiagoma/drizzle-cursor/compare/v0.7.1...v0.7.2)

### 🩹 Fixes

- Add files field to package.json to exclude tests from npm ([28bb2cc](https://github.com/xantiagoma/drizzle-cursor/commit/28bb2cc))

### ❤️ Contributors

- Santiago Montoya ([@xantiagoma](https://github.com/xantiagoma))

## v0.7.1

[compare changes](https://github.com/xantiagoma/drizzle-cursor/compare/drizzle-cursor@0.7.0...v0.7.1)

### 🏡 Chore

- Add logo, badges, and See Also section to README ([a9dfff8](https://github.com/xantiagoma/drizzle-cursor/commit/a9dfff8))
- Add changeset for logo/badges patch ([f325330](https://github.com/xantiagoma/drizzle-cursor/commit/f325330))
- Replace changesets with changelogen ([001b9ce](https://github.com/xantiagoma/drizzle-cursor/commit/001b9ce))

### ❤️ Contributors

- Santiago Montoya ([@xantiagoma](https://github.com/xantiagoma))

## 0.7.0

### Minor Changes

- Add SQL expression cursor support

  Allow raw Drizzle `sql` expressions as cursor values alongside table columns, enabling pagination by computed fields (e.g. `upper(name)`, concatenated strings, or any DB-evaluable expression).

  - `Cursor` is now a discriminated union of `TableCursor` (schema) and `SQLCursor` (sql) — both exported as named types
  - `CursorConfig<C>` is generic; cursor types are fully inferred at call sites with no manual annotations
  - `cursor.relations.orderBy` returns `() => SQL[]` when any cursor uses `sql`, automatically inferred via `ConfigHasSqlCursor<C>` conditional type
  - `cursor.relations.where()` builds `{ RAW: () => SQL }` conditions for SQL expression cursors

## 0.6.0

### Minor Changes

- 443e792: Add Drizzle v1 beta compatibility groundwork with dual-version test coverage, workspace fixtures, and CI matrix validation.

## 0.5.3

### Patch Changes

- Parse for Date/DateTime string

## 0.5.2

### Patch Changes

- Validate for Date/DateTime string

## 0.5.1

### Patch Changes

- fix null on date column (try 1)

## 0.5.0

### Minor Changes

- Update drizzle peer version and add pg test

## 0.4.1

### Patch Changes

- Update peerDependency to allow drizzle v0.30.x

## 0.4.0

### Minor Changes

- Add `options` to `generateCursor` so `decoder`, `encoder`, `parser`, `serializer`, `parse` and `serialize` can be customized enabling custom cursor tokens.

## 0.3.2

### Patch Changes

- add Licence to README

## 0.3.1

### Patch Changes

- Add documentation on README

## 0.3.0

### Minor Changes

- change parse/serialize to encode/decode Base UTF-8 with `Buffer` instead of built-in atob/btoa

## 0.2.1

### Patch Changes

- Add docs and date tests

## 0.2.0

### Minor Changes

- Update drizzle-orm and devDependencies, also add `db:seed` and fix test example.

## 0.1.0

### Minor Changes

- - Add `parse()`/`serialize()` function and `config.parse()`/`config.serialize()` methods to handle base64 tokens

  - Refactor `config.where` so intead of being an object is a clousure function which enables to use the same instance of `generateCursor()` accross multiple calls calling `.where()` without and with arguments.
  - Remove second argument from `generateCursor()` which is now used as the argument of `.where()`

## 0.0.3

### Patch Changes

- set "ASC" as default for Cursor.order

## 0.0.2

### Patch Changes

- Move drizzle-orm from dependencies to peerDependencies
