# Features and controls

Lightning Minesweeper can assist manual play with visual hints or operate the board automatically. Installing the script does not start automatic play; the start button controls that separately.

## Live hint overlay

Enable **Live hints**, the first checkbox, and open a tile. The solver marks deductions on the current visible board while you continue playing manually.

| Marker | Meaning | Manual action |
| --- | --- | --- |
| Green solid outline | A cell proved safe by the current deductions | Open it; remove any existing player flag first |
| Red dashed outline | A cell inferred to be a mine and not already flagged | Flag it or leave it covered |
| Orange dotted outline | The selected probability-based candidate | Read the risk estimate in the status text before deciding |

The orange suggestion appears when probability analysis supplies a candidate and the current deductions do not supply a safe move. Its status includes the mine probability and identifies exact enumeration or sampling. A probability-based suggestion is not the same as a deterministic safe-cell marker.

The overlay is pointer-transparent, so clicks reach the board. It follows scrolling and resizing and scales with the visible board. Disable Live hints to hide the overlay; automatic solving is controlled independently.

## Control order

The current script uses Chinese labels. The following table translates the controls in their on-screen order without changing the released source.

| Position | English name | Behavior |
| --- | --- | --- |
| Checkbox 1 | Live hints | Show or hide the overlay; enabled on a fresh page load |
| Checkbox 2 | Automatic flags | During autoplay, flag cells proved to be mines |
| Checkbox 3 | Probability guesses | Allow probability-based choices when no deterministic safe move is available |
| Checkbox 4 | Fast mode | Use batched safe actions with low-latency scheduling when the target is zero |
| Numeric field | Whole-game target in seconds | Zero means maximum speed; a positive value adds pacing based on estimated remaining work |
| Button | Start / stop automatic solving | Start autoplay or stop an active run |
| Status text | Deductions and current action | Show hint counts, candidate risk, running state, and stop reason |
| Timer line | Elapsed time | Show seconds and milliseconds, with a completed result retained |

Automatic flags, probability guesses, and fast mode are remembered using userscript-manager storage. Live hints starts enabled and the target field starts at zero on a new page load.

## Typical ways to use it

### Manual play with hints

Leave autoplay stopped, enable Live hints, and open cells yourself. Use the green/red markers to guide the next move. Probability suggestions are available when Probability guesses is enabled.

### Fast automatic play

Enable Fast mode, set the target to zero, and start. Choose whether the solver should place flags. Safe moves from a snapshot are executed in a batch, with tile-state checks that skip cells already opened by a cascade.

### Deterministic-only automatic play

Disable Probability guesses before starting. The solver executes available deterministic actions and stops when it has no new deterministic move. This control changes move selection; it is separate from the hint-overlay switch.

### Paced play

Enter a positive target time. The script estimates remaining work and schedules waits between moves. The target is a pacing input, not a guarantee of an exact finishing time.

## Manual takeover and new games

The button stops autoplay. Detected native mouse/touch board input also stops it, leaving the player in control. Restarting or rebuilding the board clears the relevant solver state. Common site keyboard actions are observed by the adapter.

The solver treats player flags as unknowns rather than guaranteed facts. When autoplay needs to open a flagged cell proved safe, it can remove the mistaken flag first. The site's automatic flag display on victory is separate from the script's Automatic flags setting.

## Independent timer

Timing is available for manual and automatic play. It resets for a new game and retains the end result. If a game was already underway when the script loaded, it reports that the origin was not recorded instead of inventing one.

The released timer measures input-event boundaries. Its live display and frozen result are explained in [TIMING.md](TIMING.md).
