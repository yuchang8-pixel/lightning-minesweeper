# Reported measurements

## English-site report

The author supplied 30 elapsed-time values for 30×16/99 Expert games, grouped into 16 wins and 14 losses. All values are preserved in [expert-30.csv](../data/expert-30.csv). Their exact arithmetic summary is [expert-summary.json](../data/expert-summary.json).

| Outcome | Count | Mean ms | Median ms | Minimum ms | Maximum ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Win | 16 | 121.7 | 114.6 | 81.1 | 169.5 |
| Loss | 14 | 133.1643 | 123.0 | 60.7 | 231.7 |
| All | 30 | 127.05 | 114.95 | 60.7 | 231.7 |

Sample win rate: 16/30 = 53.3%. These are author-reported website observations, not independently replayed seeds. Per-row live/frozen display state, trial sequence, random seeds, browser build and contemporaneous machine load were not supplied with the numbers. The CSV preserves that absence rather than inventing metadata. The timer's design is described in [TIMING.md](TIMING.md).

## Separate six-game recording

The [original video](../demo/expert-6-original.mp4) has 880 frames at 30 fps, approximately 29.33 seconds, at 2556×1144. The footage shows three wins and three losses. [Per-game observations](../data/video-6.csv) distinguish frozen results from score-dialog displays. The six games are not added to the 30-game report, and the clip is not presented as the recording of the 81.1 ms run.

| Game | Outcome | Frozen result ms | Dialog display ms |
| --- | --- | ---: | ---: |
| 1 | Win | 208.9 | 129.6 |
| 2 | Loss | 169.1 | — |
| 3 | Win | 122.7 | 110.3 |
| 4 | Loss | 174.5 | — |
| 5 | Loss | 239.9 | — |
| 6 | Win | Not visible | 106.3 |

The 106.3 ms value in game 6 is a video dialog display. The 106.3 ms loss in the separate 30-game report is a different record; identical numeric values do not establish that the records refer to the same game.

## Historical original-release data

The separate original 3.1.0 archive retains its historical Chinese-site measurements. Those rounded website times and rules are a separate dataset and are not merged into the English-site figures.

## Recompute

Run `npm test` for source integrity, data validation, legacy regression tests, and local documentation links. Browser integration tests are described in [VALIDATION.md](VALIDATION.md). Raw summary calculations can be regenerated with `node tools/summarize.cjs`.
