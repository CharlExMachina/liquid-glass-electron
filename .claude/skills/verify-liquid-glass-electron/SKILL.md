---
name: verify-liquid-glass-electron
description: Drive liquid-glass-electron the way its users see it and keep the evidence. Use to prove a change to the glass works, in Electron (Chromium's compositor) or in Safari and Firefox (the same filter over a live copy of the page).
---

# Verify liquid-glass-electron

The library draws glass on elements of a page. Its users see it in two places: an Electron (or Chrome) window, where
the compositor bends whatever is behind the glass, and Safari or Firefox, where the glass's filter bends a live copy
of the page behind it (the mirror). Both are checked by drawing real pages and comparing pixels. The feature map is in
[features/](features/README.md).

## Launch

```bash
pnpm install          # once; fetches Electron and esbuild
pnpm demo             # the gallery in Electron (builds dist/ first)
pnpm demo:web         # prints a localhost URL: the glass in any browser (builds dist/ first; Ctrl+C stops it)
```

Ready: the Electron window shows the gallery; for `demo:web`, the URL it prints answers and the bar on the page says
how the glass is bent ("bent from a live copy of the page" in Safari and Firefox, "bent by the compositor" in
Chromium).

## Doctor

```bash
pnpm typecheck && pnpm test     # types, and the optics, maps and options (node:test); no window needed
git status --short dist         # dist/ is committed: a change in src/ must come with its rebuilt dist/
```

`pnpm test:parity` drives Safari and Firefox through their own drivers, and the window server captures their
windows: run it unsandboxed, with Screen Recording permission for the terminal and "Allow remote automation" in
Safari's Developer settings (or `sudo safaridriver --enable`). Safari has one automation session at a time, so only
one parity run may be in flight on the machine.

## Drive

| What | Command | Passes when |
|---|---|---|
| The glass over live DOM in Chrome, Safari and Firefox, which must look the same (the gate) | `pnpm test:parity` | every case prints `ok`, then `PASS: test/parity/out/summary.md` |
| The harness itself, without Safari (local iteration; CI refuses it) | `pnpm test:parity --browsers=chrome,firefox` | as above; Chrome alone compares Chrome against a second Chrome at 1× and 2× |
| That those cases would catch wrong glass | `pnpm test:parity --self-check` | `PASS (self-check)`: every case caught Safari's and Firefox's glass bent half as much again |
| Chromium's glass against saved captures | `pnpm test:visual` | `all passed` (the baselines belong to the machine that wrote them: on another, write yours from `main` with `--update` first, then compare the branch) |
| The variants against macOS's own glass | `pnpm test:native` | on a Mac whose macOS version, display gamut and scale match `test/native/reference/index.json`; it stops otherwise |
| Cost per frame in Chrome, Safari and Firefox | `pnpm bench:web` | read the table it prints: frames per second and CPU per scene |

Each takes `--case=<name>` (or a browser, mode and scene list for the bench; see the top of each `run.mjs`).

## Evidence

- `test/parity/out/` (the self-check's: `out/self-check/`): per browser its page without glass; per case and browser
  Chrome's glass, the browser's, the ideal Chrome draws over that browser's page, and the differences; and
  `summary.md`, the run's verdict and table.
- `test/visual/out/`: captures of the cases that failed.
- `bench/web/results/<date>.md` and `.json`: the bench's table and rows.

These folders are rewritten by the next run and are not committed (but for the bench's results); copy what a report
needs.

## Cleanup

The runners close what they open: Electron's windows, Firefox (a profile of its own, deleted after), and Safari's
driver session and tab. `pnpm demo:web` runs until stopped.

## Upkeep

When a feature is added or its recipe changes, add or correct its file in `features/` and drive it once.
