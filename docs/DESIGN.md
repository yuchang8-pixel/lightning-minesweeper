# Design: more useful actions per inference round

## Implemented pipeline

```mermaid
flowchart LR
    V[Visible DOM board] --> R[Read and validate cell states]
    R --> D[Clue constraints and subset deductions]
    D -->|Proven-safe actions| B[Recheck and execute safe batch]
    D -->|No safe action| P[Component probabilities and global mine count]
    P --> G[Choose one lowest-risk cell]
    B --> E[Website mouse events]
    G --> E
    E --> V
```

The original 3.1.0 and the English continuation belong to the same author. The English adapter replaces Canvas perception with exact visible DOM-state decoding while preserving the original solver functions.

## Batching and amortization

The engineering unit is a useful inference round. Once several actions are proven safe in a snapshot, repeating the entire board read and solve after each action wastes shared work. A batch reuses that inference result and verifies the current target cell before execution, skipping cascade-opened cells.

If shared reading and inference cost F supports K actions, its shared contribution is approximately F/K per action. Per-cell verification and website work still take time; this model motivates implementation choices rather than asserting a K-fold measured speedup.

## Reasoning

Each visible clue contributes a constraint over neighboring unknown cells. Zero/full constraints and subset differences produce deterministic deductions. Flags are not trusted as facts. The probability path enumerates feasible component layouts, combines their mine-count distributions with global mine information, and weights unconstrained cells combinatorially in log space. Time/node budgets and importance sampling provide a bounded fallback for complex components.

## Execution

The adapter sends both mouse-down and mouse-up events to the actual tile. Question-to-flag transitions and unflagging are handled through the website's existing event logic. Fast mode uses MessageChannel between inference rounds. Probability guesses remain one-at-a-time so each new observation updates the next decision.

## Research roadmap

Yuchang Kou proposed coordinated progress across independent residual regions: use safe batches where available and consider a local low-risk candidate where necessary, then update the regions after a shared execution round. This is a future direction, distinct from the released algorithm. A rigorous implementation must account for coupling through the global mine count and revalidate queued actions after observations.

See [verification](VALIDATION.md), [timing](TIMING.md), and [provenance](PROVENANCE.md).
