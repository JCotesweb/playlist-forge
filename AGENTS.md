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

## Current development status (2026-12-28)

- Baseline: main commit `39f321665a816b540fca9d37ad2d3c7a51198dbf`, version 0.5.0 (stage 5.9). CI run 52335339667 passed npm ci, check and Playwright E2E; José verified real playlist creation (3/3 ordered songs). Incident #2 is closed.
- Approved scope: request public playlists only, using playlist-modify-public; no private mode, privacy repair or visibility requirement. Verify ownership, non-collaboration, empty initial content, snapshots, exact ordered tracks; never replay an uncertain write.
- Stage 5.10: final branding, help/privacy in ES/EN and documentation; record tests, seek José's approval before closing phase 5.
- Setlist.fm remains blocked and production Spotify access remains disabled under the approved constraints. Do not change these to simplify testing. Publication, license of the project code, review of hosting/origin and privacy, brand availability, real device and accessibility checks remain pending before publication.
