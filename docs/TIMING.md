# Timing method in release 3.1.0.3

## What the reported timer measures

The timer is appended independently of the solver. Its clock is `performance.now()`, a browser monotonic clock. The origin is the first opening input event (mouse-up/touch-end), confirmed when the page starts. Each applicable board input updates the last-action timestamp. When the observer recognizes win/loss state, the frozen result uses that stored last-action timestamp minus the stored origin.

**Definition: first opening input event to the final input event producing the game result.** This includes intermediate reasoning, scheduling, and actions. It excludes processing after the final input, final physical screen presentation, and score-dialog waiting. It is not a timestamp taken synchronously at the final DOM reveal.

## Live display versus frozen result

The live label is scheduled to refresh every 100 ms. Busy synchronous work can delay that refresh by more than 100 ms. A modal score dialog can then leave an older displayed value on screen. Closing it allows the completion callback to paint the stored final result; that change does not itself imply that dialog waiting was counted.

Use the result carrying the terminal win/loss label for a frozen record. Preserve an in-dialog value as `score_dialog_display` when that is the only recorded display state.

In the supplied recording, game 1 shows 129.6 ms while its dialog is open, and 208.9 ms after the result freezes. Game 3 similarly shows 110.3 ms and later 122.7 ms. Game 6 ends with a 106.3 ms dialog display; its final frozen value is not visible in the supplied clip.

## Reading the video correctly

The fractional millisecond values in the video are two display states of this project's custom timer. They are not readings from two independent clocks. The target website's own visible timer uses whole seconds. The review package contains the author's original supplied video file, with its original bytes and playback speed preserved.

## Controlled checks

The timer tests compare its final value with independently captured input timestamps, verify that it remains frozen, and hold a blocking score prompt for 400 ms. Separate diagnostic checks held a prompt for approximately 1.2 seconds and confirmed that the stored input interval excluded that wait.

The precision of `performance.now()` is browser-dependent. Decimal formatting describes the displayed resolution, not guaranteed hardware timing accuracy. A game already in progress when the script loads is marked untracked rather than assigned a reconstructed precise origin.

## Review status

This package includes the tested 3.1.0.3 timing design. A later experimental synchronous-completion timer was not completed or approved and is excluded. The executable in this package is not changed to that experimental design.
