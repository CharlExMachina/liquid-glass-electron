# test:parity

**FAIL**: 21 problem(s), 179 s.

Ran: chrome (the reference) Chrome/158.0.8127.88 at 1×; safari Safari/27.2 (GPU drawing partly off, 11 of 13 keys) at 1×; firefox Firefox/160.0.1 at 1×.

On: macOS 26.7.2, arm64, runner image macos26 20261123.0526.1.

Every required browser ran.

A case passes when the browser's glass is no further from Chrome's than Chrome's own glass is over a picture of that browser's page without glass, drawn through an SVG filter that changes nothing (the ideal), plus mean 1, rim 2, outliers 0.5, in every measure. The floor is that page against Chrome's, in the same box, and fails the case only past 20 (a wrong capture). Each cell: mean / rim / outliers.

## Problems

- safari at 1×: bevel0: mean 41.57 > ideal 3.30 + 1, rim 33.81 > ideal 2.34 + 2, outliers 37.65 > ideal 2.30 + 0.5
- safari at 1×: bevel1: mean 107.78 > ideal 0.00 + 1, rim 96.76 > ideal 0.02 + 2, outliers 72.25 > ideal 0.00 + 0.5
- safari at 1×: bevel2: mean 21.64 > ideal 1.35 + 1, rim 29.31 > ideal 1.24 + 2, outliers 22.06 > ideal 0.00 + 0.5
- safari at 1×: bevel3: mean 34.60 > ideal 0.27 + 1, rim 62.54 > ideal 0.22 + 2, outliers 27.08 > ideal 0.00 + 0.5
- safari at 1×: bevel4: mean 33.68 > ideal 1.64 + 1, rim 56.31 > ideal 0.07 + 2, outliers 34.88 > ideal 1.25 + 0.5
- safari at 1×: regular: mean 46.87 > ideal 0.45 + 1, rim 54.60 > ideal 0.43 + 2, outliers 63.93 > ideal 0.00 + 0.5
- safari at 1×: regulardark: mean 44.36 > ideal 0.94 + 1, rim 46.31 > ideal 0.85 + 2, outliers 65.44 > ideal 0.00 + 0.5
- safari at 1×: clear: mean 95.39 > ideal 2.09 + 1, rim 93.03 > ideal 2.93 + 2, outliers 99.68 > ideal 0.00 + 0.5
- safari at 1×: cleardark: mean 88.54 > ideal 0.01 + 1, rim 71.49 > ideal 0.01 + 2, outliers 61.38 > ideal 0.00 + 0.5
- safari at 1×: fringe: mean 86.19 > ideal 0.26 + 1, rim 82.00 > ideal 0.24 + 2, outliers 72.01 > ideal 0.00 + 0.5
- safari at 1×: frost: mean 20.66 > ideal 0.87 + 1, rim 10.80 > ideal 0.65 + 2, outliers 24.87 > ideal 0.00 + 0.5
- safari at 1×: colour: mean 36.45 > ideal 2.11 + 1, rim 40.10 > ideal 2.70 + 2, outliers 44.23 > ideal 0.00 + 0.5
- safari at 1×: opacity: mean 58.24 > ideal 0.00 + 1, rim 60.18 > ideal 0.00 + 2, outliers 64.74 > ideal 0.00 + 0.5
- safari at 1×: strength: mean 45.73 > ideal 1.96 + 1, rim 28.91 > ideal 0.49 + 2, outliers 44.22 > ideal 0.37 + 0.5
- safari at 1×: capsule: mean 32.73 > ideal 11.25 + 1, rim 43.72 > ideal 11.89 + 2, outliers 32.46 > ideal 15.60 + 0.5
- safari at 1×: circle: mean 28.87 > ideal 1.15 + 1, rim 30.25 > ideal 1.16 + 2, outliers 31.75 > ideal 0.00 + 0.5
- safari at 1×: squircle: mean 67.94 > ideal 1.56 + 1, rim 74.03 > ideal 1.67 + 2, outliers 68.09 > ideal 0.00 + 0.5
- safari at 1×: path: mean 39.32 > ideal 2.96 + 1, rim 38.02 > ideal 2.25 + 2, outliers 42.44 > ideal 1.99 + 0.5
- safari at 1×: unsmoothed: mean 39.01 > ideal 4.99 + 1, rim 40.16 > ideal 2.76 + 2, outliers 42.84 > ideal 4.38 + 0.5
- safari at 1×: surface: mean 79.07 > ideal 1.11 + 1, rim 86.01 > ideal 1.19 + 2, outliers 99.84 > ideal 0.00 + 0.5
- safari at 1×: overlay: mean 27.13 > ideal 0.16 + 1, rim 28.00 > ideal 0.20 + 2, outliers 43.93 > ideal 0.00 + 0.5

## safari at 1×

| case | glass | ideal | floor | |
|---|---|---|---|---|
| bevel0 | 41.57 / 33.81 / 37.65% | 3.30 / 2.34 / 2.30% | 4.02 / 1.18 / 3.84% | **fail** (mean, rim, outliers) |
| bevel1 | 107.78 / 96.76 / 72.25% | 0.00 / 0.02 / 0.00% | 0.01 / 0.07 / 0.00% | **fail** (mean, rim, outliers) |
| bevel2 | 21.64 / 29.31 / 22.06% | 1.35 / 1.24 / 0.00% | 4.42 / 4.47 / 0.37% | **fail** (mean, rim, outliers) |
| bevel3 | 34.60 / 62.54 / 27.08% | 0.27 / 0.22 / 0.00% | 0.35 / 0.31 / 0.00% | **fail** (mean, rim, outliers) |
| bevel4 | 33.68 / 56.31 / 34.88% | 1.64 / 0.07 / 1.25% | 3.01 / 0.55 / 1.95% | **fail** (mean, rim, outliers) |
| regular | 46.87 / 54.60 / 63.93% | 0.45 / 0.43 / 0.00% | 5.69 / 0.64 / 0.94% | **fail** (mean, rim, outliers) |
| regulardark | 44.36 / 46.31 / 65.44% | 0.94 / 0.85 / 0.00% | 5.30 / 3.75 / 5.43% | **fail** (mean, rim, outliers) |
| clear | 95.39 / 93.03 / 99.68% | 2.09 / 2.93 / 0.00% | 5.77 / 7.70 / 0.81% | **fail** (mean, rim, outliers) |
| cleardark | 88.54 / 71.49 / 61.38% | 0.01 / 0.01 / 0.00% | 0.03 / 0.11 / 0.00% | **fail** (mean, rim, outliers) |
| fringe | 86.19 / 82.00 / 72.01% | 0.26 / 0.24 / 0.00% | 0.21 / 0.14 / 0.00% | **fail** (mean, rim, outliers) |
| frost | 20.66 / 10.80 / 24.87% | 0.87 / 0.65 / 0.00% | 3.27 / 0.38 / 2.92% | **fail** (mean, rim, outliers) |
| colour | 36.45 / 40.10 / 44.23% | 2.11 / 2.70 / 0.00% | 5.48 / 7.88 / 0.70% | **fail** (mean, rim, outliers) |
| opacity | 58.24 / 60.18 / 64.74% | 0.00 / 0.00 / 0.00% | 0.00 / 0.00 / 0.00% | **fail** (mean, rim, outliers) |
| strength | 45.73 / 28.91 / 44.22% | 1.96 / 0.49 / 0.37% | 4.52 / 12.25 / 4.42% | **fail** (mean, rim, outliers) |
| capsule | 32.73 / 43.72 / 32.46% | 11.25 / 11.89 / 15.60% | 4.41 / 0.05 / 2.99% | **fail** (mean, rim, outliers) |
| circle | 28.87 / 30.25 / 31.75% | 1.15 / 1.16 / 0.00% | 4.76 / 6.69 / 0.52% | **fail** (mean, rim, outliers) |
| squircle | 67.94 / 74.03 / 68.09% | 1.56 / 1.67 / 0.00% | 2.81 / 1.62 / 0.37% | **fail** (mean, rim, outliers) |
| path | 39.32 / 38.02 / 42.44% | 2.96 / 2.25 / 1.99% | 4.54 / 2.32 / 4.40% | **fail** (mean, rim, outliers) |
| unsmoothed | 39.01 / 40.16 / 42.84% | 4.99 / 2.76 / 4.38% | 3.05 / 0.55 / 1.98% | **fail** (mean, rim, outliers) |
| surface | 79.07 / 86.01 / 99.84% | 1.11 / 1.19 / 0.00% | 4.97 / 6.90 / 0.56% | **fail** (mean, rim, outliers) |
| overlay | 27.13 / 28.00 / 43.93% | 0.16 / 0.20 / 0.00% | 2.16 / 2.38 / 1.23% | **fail** (mean, rim, outliers) |

## firefox at 1×

| case | glass | ideal | floor | |
|---|---|---|---|---|
| bevel0 | 4.31 / 2.04 / 4.31% | 4.10 / 1.82 / 4.32% | 6.12 / 1.35 / 5.97% | ok |
| bevel1 | 0.16 / 0.23 / 0.00% | 0.00 / 0.02 / 0.00% | 0.01 / 0.05 / 0.00% | ok |
| bevel2 | 1.16 / 1.27 / 0.00% | 0.93 / 0.84 / 0.00% | 3.90 / 3.78 / 0.12% | ok |
| bevel3 | 0.42 / 0.39 / 0.00% | 0.14 / 0.09 / 0.00% | 0.19 / 0.14 / 0.00% | ok |
| bevel4 | 1.48 / 0.07 / 1.22% | 1.44 / 0.06 / 1.23% | 2.58 / 0.20 / 1.70% | ok |
| regular | 0.59 / 0.71 / 0.00% | 0.33 / 0.32 / 0.00% | 4.17 / 0.41 / 0.12% | ok |
| regulardark | 1.31 / 1.45 / 0.00% | 0.76 / 0.59 / 0.00% | 9.31 / 3.27 / 9.32% | ok |
| clear | 1.15 / 1.41 / 0.00% | 1.04 / 1.23 / 0.00% | 4.50 / 5.14 / 0.15% | ok |
| cleardark | 0.29 / 0.40 / 0.00% | 0.01 / 0.01 / 0.00% | 0.02 / 0.07 / 0.00% | ok |
| fringe | 0.30 / 0.32 / 0.00% | 0.13 / 0.12 / 0.00% | 0.13 / 0.10 / 0.00% | ok |
| frost | 1.38 / 1.25 / 0.00% | 1.03 / 0.88 / 0.00% | 6.31 / 0.26 / 6.06% | ok |
| colour | 1.49 / 2.00 / 0.06% | 1.26 / 1.42 / 0.00% | 4.42 / 5.52 / 0.15% | ok |
| opacity | 0.18 / 0.30 / 0.00% | 0.00 / 0.00 / 0.00% | 0.00 / 0.00 / 0.00% | ok |
| strength | 2.83 / 1.86 / 2.00% | 2.42 / 0.70 / 1.98% | 7.58 / 20.54 / 7.52% | ok |
| capsule | 10.70 / 11.43 / 15.43% | 10.70 / 11.42 / 15.46% | 4.20 / 0.00 / 2.87% | ok |
| circle | 1.15 / 1.24 / 0.00% | 0.95 / 0.98 / 0.00% | 4.27 / 5.63 / 0.19% | ok |
| squircle | 0.88 / 0.97 / 0.00% | 0.71 / 0.76 / 0.00% | 2.10 / 1.39 / 0.06% | ok |
| path | 8.15 / 3.78 / 10.77% | 7.89 / 3.49 / 10.93% | 10.81 / 4.76 / 10.49% | ok |
| unsmoothed | 4.54 / 2.52 / 3.82% | 4.53 / 2.50 / 3.82% | 2.62 / 0.20 / 1.73% | ok |
| surface | 0.95 / 1.14 / 0.00% | 0.71 / 0.67 / 0.00% | 4.19 / 5.16 / 0.14% | ok |
| overlay | 0.57 / 0.74 / 0.00% | 0.14 / 0.17 / 0.00% | 2.74 / 2.61 / 1.74% | ok |

## The overlay's form

| browser | typed | clicks | submitted | |
|---|---|---|---|---|
| chrome at 1× | ada@example.com | 1 | ada@example.com | ok |
| safari at 1× | ada@example.com | 1 | ada@example.com | ok |
| firefox at 1× | ada@example.com | 1 | ada@example.com | ok |
