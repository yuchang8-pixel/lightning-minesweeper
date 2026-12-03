# Project provenance

**Author: Yuchang Kou.**

Yuchang Kou created and published the original 3.1.0 release and its English-site continuation as stages of the same project.

The author directed the requirements, batch-execution design goals, browser testing, and subsequent regional-coordination questions. AI tools assisted implementation and documentation. The project-specific engineering work centers on visible-board integration, batch execution, low-latency scheduling, and iteration against actual browser behavior.

## Preserved sources

- `legacy/3.1.0/minesweeper-cn-helper.fast.user.js`: original 3.1.0 bytes.
- `src/minesweeperonline-helper.fast.3.1.0.3.user.js`: current approved-to-review English-site implementation.
- Original legacy behavior tests are retained under `tests/legacy/`.
- The complete original release ZIP is a separate review/release asset.

`npm test` verifies source digests and exact equality of the reasoning/probability block. See `data/provenance.json` for hashes and `CHANGELOG.md` for the release sequence.
