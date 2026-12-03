# Fast Minesweeper Bots: Expert Web Benchmarks

Reviewed on 2026-12-03. Scope: actual webpage-operating solvers for 30×16/99 Expert Minesweeper. Human play and offline solver throughput are outside the comparison.

## Lowest reported result located

The author's reported 81.1 ms successful Expert result is the lowest successful webpage-run value found among the applicable published timing reports located in this search. This is a comparison of published self-timed values. Clock sources, execution paths, and reporting formats are recorded below so each figure can be read in its original context.

| Project | Reported Expert timing | Source |
| --- | --- | --- |
| This project | Fastest 81.1 ms; mean winning 121.7 ms | [Author data](../data/expert-30.csv) |
| Bigerthan / Python Playwright | Approximately 2–3 s; record 2 s | [README](https://github.com/Bigerthan/Fast-Minesweeper-Bot-Python-Playwright), [records](https://github.com/Bigerthan/Fast-Minesweeper-Bot-Python-Playwright/blob/main/Records_and_Winrates.md) |
| Kruk-m0 / MinesweeperSolver | Fastest Expert 4 s | [README](https://github.com/Kruk-m0/MinesweeperSolver) |
| Fren2804 / Minesweeper-AI | Approximately 10 s | [README](https://github.com/Fren2804/Minesweeper-AI) |
| yhoo0007 / Minesweeper-Solver | Approximately 50 s | [README](https://github.com/yhoo0007/Minesweeper-Solver) |

Bigerthan's [Explanation.md](https://github.com/Bigerthan/Fast-Minesweeper-Bot-Python-Playwright/blob/main/Explanation.md) explicitly describes using the website's integer score. Different display resolutions, samples, hardware and boundaries are retained in the source descriptions; no controlled speedup ratio is asserted.

## Additional candidates, assessed explicitly

- [Bernton/SweeperSolver_2](https://github.com/Bernton/SweeperSolver_2/blob/master/bench/RESULTS.md), section 19: 1,000 Expert browser games, 55.3% wins, about 2.8 games/s (roughly 357 ms per attempt). This is consecutive-play throughput including browser waits, not a fastest successful game. Its statement that solving plus clicking would allow about 19 games/s is a potential-rate estimate, not a recorded 52.6 ms Expert webpage win. Section 22 includes a 110 ms timing regression example whose difficulty and outcome are not specified.
- The same project's 19.79 ms CPU benchmark and other Node virtual-game results are excluded from webpage ranking.
- [joeyuh/minebot](https://github.com/joeyuh/minebot): 25 s on the website, difficulty unspecified.
- [shisameer/auto_minesweeper](https://github.com/shisameer/auto_minesweeper): 1 s explicitly on Beginner, not Expert.
- [nsfxdyj/minesweeper-bot](https://github.com/nsfxdyj/minesweeper-bot): documented Beginner/Intermediate timings, no matching Expert time located.
- [SamuelSoNChino/Minesweeper-Solver](https://github.com/SamuelSoNChino/Minesweeper-Solver): webpage automation and turbo mode, no matching Expert timing table located.
- [MrDaDaDo/Auto-Minesweeper](https://github.com/MrDaDaDo/Auto-Minesweeper): browser game with AI; its published win rates are simulation results, no applicable webpage timing located.
- [ljdoig/Minesweeper](https://github.com/ljdoig/Minesweeper): approximately 50 ms per simulated game, excluded from webpage timing.

Projects without published Expert timing are retained as candidates for future matched-condition evaluation.

## Search coverage

Queries covered `minesweeper bot`, `minesweeper solver`, `minesweeperonline.com`, `minesweeper tampermonkey`, `minesweeper fastest`, `minesweeper milliseconds`, `minesweeper userscript`, and Chinese-language automatic-solver terms. The discovery set also incorporated the original release's repository index.

- 327 candidate repositories; 275 READMEs successfully retrieved.
- 69 additional documents retrieved from 20 selected projects. These overlap the README set and are not 69 additional independent competitors.
- Bing searches and a 100-story Hacker News query supplied additional leads.
- Greasy Fork and Sleazy Fork returned 403, OpenUserJS returned 503, and Google/DuckDuckGo served challenge pages. One GitHub query hit a rate limit. These failures are not counted as content reviews.

[The inventory](../data/public-search-inventory.json) records retrieval outcomes and source URLs. Third-party bots were not installed or re-benchmarked. The search is bounded and cannot establish an unrestricted universal record; the claim remains limited to the comparable published reports actually located.
