# drizzle-cursor

Cursor-based pagination library for Drizzle ORM.

## Tooling

- **Package manager**: pnpm
- **Build**: tsup (CJS + ESM + DTS)
- **Test**: vitest
- **Lint**: tsc (type checking only)
- **Versioning**: changelogen (conventional commits)

## Scripts

- `pnpm run test` — run tests (vitest)
- `pnpm run lint` — type check (tsc)
- `pnpm run build` — build library (tsup)
- `pnpm run release` — bump version, update changelog, commit, tag, push (CI publishes)
- `pnpm run changelog` — preview changelog from commits

## Publishing

Uses changelogen + tag-based CI publish:

```sh
# Quick release
pnpm run lint && pnpm exec vitest run && pnpm run build && pnpm run release
```

This will:
1. Bump version in package.json based on conventional commits
2. Update CHANGELOG.md
3. Create a git commit + tag (e.g. v0.7.1)
4. Push to main with tag
5. CI publish.yml triggers on v* tag → builds, publishes to npm (trusted publishing/OIDC), and
   creates the GitHub Release

Always keep `--no-github` on changelogen (it's in the `release` script): otherwise it opens a
browser "new release" page, and publishing it tags the *pre-release* commit and triggers a doomed
publish of the old version. `pnpm run test` is vitest in watch mode; use `pnpm exec vitest run`.

Keep `repository.url` in package.json pointing at `github.com/xantiagoma/drizzle-cursor`:
`npm publish --provenance` fails with E422 if it doesn't match the repo that built the package.

## Commit Convention

```
feat: new feature        → minor bump
fix: bug fix             → patch bump
feat!: breaking change   → major bump (minor in 0.x)
chore: maintenance       → no bump but in changelog
```

## Project Structure

```
src/
  index.ts               — barrel export
  generateCursor.ts      — main cursor generation logic
  types.ts               — TypeScript types
  parse.ts               — cursor parsing
  serialize.ts           — cursor serialization
  utils.ts               — encoder/decoder/parser/serializer
test/
  generateCursor.test.ts — main tests
  relations-helper.test.ts
test-fixtures/
  drizzle-v0/            — compatibility tests with drizzle 0.x
  drizzle-v1/            — compatibility tests with drizzle 1.x
```

## Key Patterns

- `generateCursor(config, options?)` returns cursor with `.where()`, `.orderBy`, `.serialize()`, `.parse()`
- Supports query-builder, RQB v1, and RQB v2 APIs
- Custom serialization via parser/serializer/encoder/decoder options
- SQL expression cursors via `sql` field instead of `schema`
- Peer dependency `drizzle-orm >=0.33.0 <2 || >=1.0.0-0 <2`. The second half is required:
  semver ranges skip prereleases unless a comparator shares their `major.minor.patch`, so without
  it `1.0.0-beta.x` / `1.0.0-rc.x` fail the peer check (npm ERESOLVE). `>=0.33.0-0 <2` does NOT work.
- `cursor.relations.where()` returns `{}` (not `undefined`) on the first page — drizzle
  `>= 1.0.0-rc.5` throws on `findMany({ where: undefined })`.

## Drizzle versions in tests

- Root devDependency `drizzle-orm` (latest stable) is what `pnpm run lint` type-checks against.
- CI `unit-matrix` runs vitest on the peer floor (`0.33.0`), latest stable, and the `rc` dist-tag.
- `test-fixtures/drizzle-v1` pins an **exact** RC version. Drizzle publishes commit builds like
  `1.0.0-rc.5-ab785fc`, which semver sorts *above* `1.0.0-rc.6` (alphanumeric > numeric
  identifier), so a `^1.0.0-rc.x` range resolves to a random commit build.
- The pnpm lockfile is v9: run pnpm via `corepack pnpm@9 …` if your global pnpm is newer.
