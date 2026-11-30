# test:parity

**FAIL**: 15 problem(s), 90 s.

Ran: chrome (the reference) Chrome/158.0.8127.88 at 1×; webkit PlaywrightWebKit/27.2 (Playwright 1.65.1, Apple's port, window server capture) at 1×.

On: macOS 26.7.2, arm64, runner image macos26 20261123.0526.1.

Not run (--browsers): safari, firefox. This is not the gate's verdict.

A case passes when the browser's glass is no further from Chrome's than Chrome's own glass is over a picture of that browser's page without glass, drawn through an SVG filter that changes nothing (the ideal), plus mean 1, rim 2, outliers 0.5, in every measure. The floor is that page against Chrome's, in the same box, and fails the case only past 20 (a wrong capture). Each cell: mean / rim / outliers.

## Problems

- webkit at 1×: bevel1: mean 99.17 > ideal 0.00 + 1, rim 98.07 > ideal 0.02 + 2, outliers 86.51 > ideal 0.00 + 0.5
- webkit at 1×: bevel2: mean 21.63 > ideal 1.35 + 1, rim 22.99 > ideal 1.24 + 2, outliers 20.77 > ideal 0.00 + 0.5
- webkit at 1×: bevel3: mean 44.77 > ideal 0.27 + 1, rim 41.76 > ideal 0.22 + 2, outliers 45.79 > ideal 0.00 + 0.5
- webkit at 1×: bevel4: mean 66.74 > ideal 1.64 + 1, rim 66.73 > ideal 0.07 + 2, outliers 100.00 > ideal 1.25 + 0.5
- webkit at 1×: clear: mean 26.00 > ideal 2.36 + 1, rim 32.06 > ideal 3.10 + 2, outliers 26.56 > ideal 0.00 + 0.5
- webkit at 1×: cleardark: mean 26.53 > ideal 0.01 + 1, rim 44.42 > ideal 0.01 + 2, outliers 27.68 > ideal 0.00 + 0.5
- webkit at 1×: fringe: mean 73.38 > ideal 0.26 + 1, rim 69.58 > ideal 0.24 + 2, outliers 80.86 > ideal 0.00 + 0.5
- webkit at 1×: colour: mean 27.58 > ideal 2.11 + 1, rim 31.61 > ideal 2.70 + 2, outliers 33.64 > ideal 0.00 + 0.5
- webkit at 1×: opacity: mean 111.95 > ideal 0.00 + 1, rim 115.96 > ideal 0.00 + 2, outliers 85.95 > ideal 0.00 + 0.5
- webkit at 1×: capsule: mean 66.74 > ideal 11.25 + 1, rim 65.82 > ideal 11.89 + 2, outliers 98.76 > ideal 15.60 + 0.5
- webkit at 1×: circle: mean 26.82 > ideal 1.15 + 1, rim 27.13 > ideal 1.16 + 2, outliers 27.40 > ideal 0.00 + 0.5
- webkit at 1×: squircle: mean 78.70 > ideal 1.55 + 1, rim 81.61 > ideal 1.67 + 2, outliers 48.81 > ideal 0.00 + 0.5
- webkit at 1×: unsmoothed: mean 28.80 > ideal 4.99 + 1, rim 31.00 > ideal 2.76 + 2, outliers 32.99 > ideal 4.38 + 0.5
- webkit at 1×: surface: mean 22.33 > ideal 1.11 + 1, rim 26.39 > ideal 1.19 + 2, outliers 21.02 > ideal 0.00 + 0.5
- webkit at 1×: overlay: mean 10.91 > ideal 0.16 + 1, rim 9.16 > ideal 0.20 + 2, outliers 15.82 > ideal 0.00 + 0.5

## webkit at 1×

| case | glass | ideal | floor | |
|---|---|---|---|---|
| bevel0 | 3.40 / 2.46 / 2.30% | 3.30 / 2.34 / 2.30% | 3.92 / 0.52 / 3.84% | ok |
| bevel1 | 99.17 / 98.07 / 86.51% | 0.00 / 0.02 / 0.00% | 0.18 / 0.22 / 0.00% | **fail** (mean, rim, outliers) |
| bevel2 | 21.63 / 22.99 / 20.77% | 1.35 / 1.24 / 0.00% | 4.52 / 4.53 / 0.36% | **fail** (mean, rim, outliers) |
| bevel3 | 44.77 / 41.76 / 45.79% | 0.27 / 0.22 / 0.00% | 0.33 / 0.33 / 0.00% | **fail** (mean, rim, outliers) |
| bevel4 | 66.74 / 66.73 / 100.00% | 1.64 / 0.07 / 1.25% | 2.92 / 0.30 / 1.95% | **fail** (mean, rim, outliers) |
| regular | 0.64 / 0.70 / 0.00% | 0.45 / 0.43 / 0.00% | 4.90 / 0.60 / 0.35% | ok |
| regulardark | 1.11 / 1.14 / 0.00% | 0.94 / 0.85 / 0.00% | 5.32 / 3.76 / 5.43% | ok |
| clear | 26.00 / 32.06 / 26.56% | 2.36 / 3.10 / 0.00% | 5.27 / 6.14 / 0.42% | **fail** (mean, rim, outliers) |
| cleardark | 26.53 / 44.42 / 27.68% | 0.01 / 0.01 / 0.00% | 0.19 / 0.23 / 0.00% | **fail** (mean, rim, outliers) |
| fringe | 73.38 / 69.58 / 80.86% | 0.26 / 0.24 / 0.00% | 0.25 / 0.22 / 0.00% | **fail** (mean, rim, outliers) |
| frost | 1.30 / 1.18 / 0.00% | 0.87 / 0.65 / 0.00% | 3.29 / 0.40 / 2.91% | ok |
| colour | 27.58 / 31.61 / 33.64% | 2.11 / 2.70 / 0.00% | 5.16 / 6.61 / 0.45% | **fail** (mean, rim, outliers) |
| opacity | 111.95 / 115.96 / 85.95% | 0.00 / 0.00 / 0.00% | 0.17 / 0.18 / 0.00% | **fail** (mean, rim, outliers) |
| strength | 1.98 / 0.42 / 0.40% | 1.92 / 0.35 / 0.37% | 4.35 / 11.47 / 4.42% | ok |
| capsule | 66.74 / 65.82 / 98.76% | 11.25 / 11.89 / 15.60% | 4.41 / 0.06 / 2.99% | **fail** (mean, rim, outliers) |
| circle | 26.82 / 27.13 / 27.40% | 1.15 / 1.16 / 0.00% | 4.95 / 6.71 / 0.52% | **fail** (mean, rim, outliers) |
| squircle | 78.70 / 81.61 / 48.81% | 1.55 / 1.67 / 0.00% | 2.57 / 1.67 / 0.16% | **fail** (mean, rim, outliers) |
| path | 3.07 / 2.37 / 2.00% | 2.96 / 2.25 / 1.99% | 4.57 / 2.35 / 4.38% | ok |
| unsmoothed | 28.80 / 31.00 / 32.99% | 4.99 / 2.76 / 4.38% | 2.96 / 0.29 / 1.98% | **fail** (mean, rim, outliers) |
| surface | 22.33 / 26.39 / 21.02% | 1.11 / 1.19 / 0.00% | 4.86 / 6.06 / 0.42% | **fail** (mean, rim, outliers) |
| overlay | 10.91 / 9.16 / 15.82% | 0.16 / 0.20 / 0.00% | 2.06 / 2.26 / 1.16% | **fail** (mean, rim, outliers) |

## The overlay's form

| browser | typed | clicks | submitted | |
|---|---|---|---|---|
| chrome at 1× | ada@example.com | 1 | ada@example.com | ok |
| webkit at 1× | ada@example.com | 1 | ada@example.com | ok |
