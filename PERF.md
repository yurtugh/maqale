# Maqale performance

- Goal — lower the interaction cost of repeated layout work and searching large libraries.
- Workloads — Electron on Apple Silicon in an isolated, visible window. A 20-page Uyghur draft, a 500-item synthetic library, and a simulated ImageGen wait.
- Targets — under 16 ms per arrow nudge and under 50 ms for search input. Keep the animated indicator responsive.
- Invariants — preserve full text, section ordering, gallery, print geometry, undo, exports, backups and display resolution. Do not migrate user data.
- Starting point — 0.4.1, commit 9450881. Full relayout on position changes, re-created thumbnail grids, entire shelf replacement on input, continuously repainted background positions.

## 0.5.0 results

Two runs of five iterations per build on the same Apple Silicon Mac, in A-B-B-A order, using the same build assets. The isolated Electron window used the default display. The fixture repeats Airborne twelve times (14,712 body characters, 20 pages). Times include synchronous DOM layout, exclude final paint, disk completion and network services. Use node tests/perf.cjs to repeat.

| Operation | 0.4.1 median | 0.5.0 median |
| --- | ---: | ---: |
| Nudge one selected text block | 397 ms | 5.5 ms |
| Cover → Inside round trip | 125.5 ms | 33 ms |
| Apply an interior layout | 390 ms | 224 ms |

Earlier single runs varied with machine load (184 → 3 ms for the nudge). The main win comes from updating changed blocks in the measured page, visible spread and thumbnail while keeping page checks live. Print materializes separately at export. Rendered all 21 pages of five PDF fixtures at 1,123 pixels on the long edge. Results matched the prior output pixel for pixel.

In separate five-input broad-search trials over 500 synthetic records, the median changed from 63 ms to 14–18 ms. Renderer reload times varied and sometimes increased. Initial IndexedDB loading still reads full records including image data. No storage migration was performed. The card cache is confined to a single search session and checks the article fields before reusing indexed text.

In a simulated generation wait, a 2.5 s main-thread trace recorded 534 ms of work for the old background animation, 2 ms with no movement and 29 ms with the transform animation. Use node tests/progress.cjs. The animation stays enabled except under reduced motion. This measures renderer work, not total power consumption.
