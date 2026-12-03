# Lightning Minesweeper — Fast Expert Autoplay Bot

## 99 Mines. 81.1 ms Reported Best.

**Built for speed on the English Minesweeper website. Created and published by Yuchang Kou.**

**81.1 ms reported best · 121.7 ms average winning time · 114.6 ms median winning time**

Lightning Minesweeper is a fast **Minesweeper bot and solver** that turns visible board information into rapid, automated play on [minesweeperonline.com](https://minesweeperonline.com/). It reads the board, finds proven-safe moves, evaluates probability-based choices, and executes actions through the website's input system.

The performance idea is direct:

> **Read once. Reason once. Open a batch of proven-safe cells.**

The project continues **Yuchang Kou's original 3.1.0 release**. Both the original release and this English-site edition are the author's work. The new adapter brings the original reasoning core to the English website, with DOM-based board reading, paired mouse events, and an independent millisecond display.

[Chinese documentation](README.zh-CN.md) · [Features and controls](docs/FEATURES.md) · [Benchmark data](docs/BENCHMARKS.md) · [Public-source comparison](docs/PUBLIC_COMPARISON.md) · [Design](docs/DESIGN.md) · [Timing method](docs/TIMING.md)

## See the speed

[Watch six Expert games on the actual website](demo/expert-6-original.mp4)

![Expert-mode webpage demonstration](demo/expert-cover.png)

The original-speed recording shows six games, including three wins, with the board, controls, and millisecond display visible. The full 29.3-second file is included alongside its per-game observations.

## Performance at a glance

**Expert mode: 30 columns × 16 rows, 99 mines.**

| Metric | Recorded value |
| --- | ---: |
| Fastest winning time | **81.1 ms** |
| Mean winning time | **121.7 ms** |
| Median winning time | **114.6 ms** |
| Winning range | 81.1–169.5 ms |
| Attempts / wins | 30 / 16 |
| Sample win rate | 53.3% |

These are the author's reported webpage-run measurements. All 30 values and reproducible calculations are included in `data/expert-30.csv` and `data/expert-summary.json`. The six-game video is a separate demonstration. [Explore the results and measurement method](docs/BENCHMARKS.md).

## Expert web Minesweeper bots: published speed comparison

For readers searching for the **fastest Minesweeper bot**, these are published Expert results from programs that operate the English website, [minesweeperonline.com](https://minesweeperonline.com/).

| Webpage-operating project | Published Expert value | Clock / reporting format |
| --- | --- | --- |
| **Lightning Minesweeper** | **81.1 ms best win; 121.7 ms mean winning time** | Author-reported input-event interval using `performance.now()` |
| [Bigerthan / Playwright Bot](https://github.com/Bigerthan/Fast-Minesweeper-Bot-Python-Playwright) | 2 s record; approximately 2–3 s to solve | Website integer score and README report |
| [Kruk / MinesweeperSolver](https://github.com/Kruk-m0/MinesweeperSolver) | 4 s fastest Expert time | README record; precise clock boundary unspecified |
| [Fren2804 / Minesweeper-AI](https://github.com/Fren2804/Minesweeper-AI) | Approximately 10 s | README approximate solve time |
| [yhoo0007 / Minesweeper-Solver](https://github.com/yhoo0007/Minesweeper-Solver) | Approximately 50 s | README approximate solve time |

The table shows each project's original metric and clock source. The [full comparison](docs/PUBLIC_COMPARISON.md) includes browser-throughput results, source links, and the search inventory. The project's own measurements are documented in [Benchmark data](docs/BENCHMARKS.md).

## Speed comes from the whole pipeline

### One analysis, many useful actions

When a snapshot proves several cells safe, Lightning Minesweeper opens the batch before repeating the full board analysis. More of each inference result becomes immediate board progress.

### Less repeated work

Reading, reasoning, and scheduling are shared across a batch. Each target is rechecked before execution, so a cell already revealed by a cascade is skipped. This is the central execution idea developed in the author's original 3.1.0 project.

### Direct board reading

The English-site adapter decodes the page's visible cell states directly: numbers, covered cells, flags, and question marks. Visible clues and the public mine count feed the solver, while the site's existing input handlers execute each action.

### Low-latency rounds

Fast mode uses `MessageChannel` to connect inference rounds. Set the target time to **0** to use the fastest execution path. Proven-safe actions are batched; probability choices are followed by a fresh analysis of the updated board.

### A preserved reasoning engine

The 3.1.0 core combines constraint propagation, subset deductions, component enumeration, global mine-count weighting, log-space arithmetic, and budget-aware sampling. The English edition preserves that core byte for byte while optimizing its connection to the page.

## Features: play manually, get live hints, or let it solve

The script is both a visual assistant and an automatic player. You can use its hints while making your own moves, or start automatic solving with your preferred settings.

| Feature | What it does |
| --- | --- |
| **Live hints** | Marks proven-safe cells and inferred mines directly over the board after you open a cell. Works while automatic play is stopped. |
| **Color-coded overlay** | Green solid outlines identify proven-safe cells; red dashed outlines identify inferred mines that are not already flagged; orange dotted outlines show a probability-based candidate when one is available. |
| **Probability preview** | Shows the selected candidate's estimated mine probability and whether it came from exact enumeration or sampling. |
| **Optional automatic flags** | During automatic play, flags cells proved to be mines. Turn it off for flag-free solving. |
| **Optional probability guesses** | Enables a lowest-risk choice when the current deductions offer no safe move. Disable it to stop when no new deterministic move is available. |
| **Fast mode** | Batches proven-safe moves and uses low-latency scheduling when target time is zero. |
| **Adjustable target time** | Zero selects maximum speed; a positive target distributes waiting between moves. |
| **Start/stop and manual takeover** | Stop automatic play with the button. Detected manual board input also stops autoplay. |
| **Millisecond timer** | Tracks manual or automatic play, keeps the completed result visible, and resets for a new game. |
| **Remembered settings** | Saves the automatic-flag, probability-guess, and fast-mode preferences between visits. |

### Using the hint markers

Enable the first checkbox, **Live hints**, and open a cell manually. The overlay helps you choose the next move without starting the automatic player. If a green-marked cell has a player flag, remove the flag before opening it. Red markers represent solver deductions; orange markers show a probability-based suggestion, with its risk displayed in the status text.

The overlay follows board position and display scaling. See [Features and controls](docs/FEATURES.md) for the full control guide.

## Millisecond visibility

The independent timer uses `performance.now()` and displays seconds to three decimal places plus milliseconds. It follows manual play, automatic play, and transitions between the two; it retains a completed result and resets on a new game.

**Measurement boundary in 3.1.0.3: first opening input event to the final input event producing the result.** Stored event timestamps exclude score-dialog waiting. The [timing guide](docs/TIMING.md) explains the live display and final frozen value.

## Start an Expert run

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. Create a userscript and paste `src/minesweeperonline-helper.fast.3.1.0.3.user.js` into it.
3. Save, then open or refresh [minesweeperonline.com](https://minesweeperonline.com/).
4. Select Expert mode, enable **Fast mode** (the fourth checkbox), and set the numeric target to **0**.
5. Click the start button beside the target field.

The four checkboxes control live hints, automatic flags, probability guesses, and fast mode, in that order. Replace the existing English-site script when updating.

## Inspect and reproduce

- Complete 30-game data and summary calculations.
- Original six-game video and separate observed readings.
- Preserved 3.1.0 source and reasoning-block integrity checks.
- Adapter tests for visible states, flags, question marks, zoom, and new games.
- Isolated-world input compatibility and timing tests.
- Public-source research inventory with direct links.

Run `npm test` for the basic checks. Browser test setup and commands are in [VALIDATION.md](docs/VALIDATION.md).

## Next research direction

The author's regional-coordination proposal extends the same performance idea: combine progress from independent regions within a shared round. It is the next research step beyond the current proven-safe batching and sequential probability choices. [Read the design](docs/DESIGN.md).

## Author

**Created and published by Yuchang Kou.** The original 3.1.0 release and this English-site continuation are part of the same project, developed through the author's requirements, execution design, iteration, and browser testing.

Released under the **MIT License**. See `NOTICE.md` for project and third-party material attribution.
