# Contributing

Thanks for contributing to `drizzle-cursor`.

## Issues and PRs

- Submit issues with a minimal reproducible example
- PRs are welcome

## Release workflow

Uses [changelogen](https://github.com/unjs/changelogen) — auto-generates changelog from conventional commits.

### Publish a release

```sh
# 1. Make sure everything passes
pnpm run lint && pnpm exec vitest run && pnpm run build

# 2. Release: bumps version, updates CHANGELOG.md, commits, tags, and pushes
pnpm run release
```

The pushed `v*` tag triggers `publish.yml`, which publishes to npm **and creates the GitHub Release**
(`gh release create --generate-notes`) — nothing to do by hand.

`pnpm run release` passes `--no-github` to changelogen on purpose: without it, and with no
`GITHUB_TOKEN`/`GH_TOKEN` in the environment (`gh` keeps its token in the keychain), changelogen opens a
"new release" page in the browser. Clicking Publish there creates the tag on the current `main`
*before* the release commit is pushed, which triggers a publish of the old version (npm rejects it).

### npm authentication (trusted publishing)

Publishing uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC) — there is
**no `NPM_TOKEN` secret**. GitHub Actions mints a short-lived OIDC token, so nothing can expire.

One-time setup on npm (needed again only if the repo or workflow file is renamed):

```sh
npm trust github drizzle-cursor --repo xantiagoma/drizzle-cursor --file publish.yml --allow-publish
```

Recent npm versions require a permission flag: `--allow-publish` lets this workflow run `npm publish`
(`--allow-stage-publish` is only for npm's staged-publish flow, which this repo doesn't use).

or via npmjs.com → the `drizzle-cursor` package → **Settings** → **Trusted Publisher** → GitHub Actions
(repo `xantiagoma/drizzle-cursor`, workflow `publish.yml`). This needs npm >= 11.5.1, which Node 24 ships
(the workflow runs on Node 24).

### Re-publish an existing tag

If a publish run fails after the tag was already pushed, re-run it without re-tagging:

```sh
gh workflow run publish.yml -f tag=v0.7.2
```

### Quick one-liner

```sh
pnpm run lint && pnpm exec vitest run && pnpm run build && pnpm run release
```

### Commit message format

```
feat: add feature        → minor bump
fix: fix bug             → patch bump
feat!: breaking change   → major bump (or minor in 0.x)
```
