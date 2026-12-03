# Changelog

## 3.1.0.3 — Independent timer

- Add a separate event-to-event timer using `performance.now()`.
- Retain the final measured result and reset it for a new game.
- Support manual openings followed by automatic solving.
- Preserve the 3.1.0.2 solver and execution source; only version metadata and the appended timer change.

## 3.1.0.2 — Userscript sandbox compatibility

- Remove `view: window` from synthetic mouse event initialization, avoiding WindowProxy conversion failures in isolated userscript environments.
- Preserve the reasoning/probability core and the paired mouse-down/mouse-up input path.

## 3.1.0.1 — English-site adaptation

- Adapt original 3.1.0 to the visible DOM board on minesweeperonline.com.
- Handle question marks, flags, scale changes, game results, restarts, and large custom-board counters.
- Keep toolbar width stable during status changes.

## 3.1.0 — Original author release

- Canvas-based Chinese-site version previously published by Yuchang Kou.
- Batched proven-safe actions, visible-board probability analysis, and low-latency scheduling.

Experimental 3.1.0.4 work is not included in this release.
