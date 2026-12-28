# Playlist Forge — Development workflow

## Source of truth

- Use this repository as the single source of truth for code. Start from the current `main` and its history; do not exchange ZIP files for routine development.
- Preserve approved architecture, scope, UI/UX and security decisions. Read `README.md`, `docs/architecture/overview.md`, `CHANGELOG.md` and the relevant validation documents before changing a feature.
- Use Spanish for user-facing project updates. Keep the interface bilingual (ES/EN), responsive and accessible.

## Changes and verification

- Work on a dedicated branch for each task. Keep changes small, reviewable and documented. Open a pull request; do not merge to `main` or publish without José's approval.
- Run `npm ci`, `npm run check` and, where a browser is available, `npm run test:e2e`. Check the GitHub Actions results for the exact proposed commit. Report tests actually executed separately from simulations, previous runs and checks that are unavailable.
- Never commit secrets, local environment files, access tokens or user data. Preserve existing production restrictions; do not enable public OAuth or Setlist.fm without the required approvals and validation. Keep the project free of unapproved costs.
- Avoid broad rewrites that obscure a regression. Add a targeted failing regression test before correcting a reproducible defect. Do not mark an incident resolved until the relevant verification succeeds.

## Current recovery priority (2026-12-28)

- Baseline: `main` commit `1ca88130be3e0388f704794ac54d52bf83881e72`, version 0.5.0 (stage 5.9, not approved for closure).
- GitHub Actions run 52267974838 succeeded, including `npm run check` and Playwright E2E; this is evidence for automated checks, not a real Spotify account test.
- Reported outstanding incident: playlists created during the user's real test contain no songs. Investigate matching, confirmed URIs, insertion responses and final verification without assuming the root cause. Use mocked API regression tests first; never print tokens or create real playlists without explicit authorization. A real user test may still be necessary.
- Setlist.fm remains blocked and production Spotify access remains disabled under the approved constraints. Do not change these to simplify testing.
- Prioritize restoring the existing behavior and confirming the real Spotify result before adding features or closing phase 5.
