# Jobs Refactor — Shared Context

Local working notes for the FinCraft side-jobs refactor. They record what was
decided, what is built, how it works, and what is still open, so everyone on the
project starts from the same picture.

> These files are committed on the `side-gigs` branch so collaborators can pick
> up the work. Keep them up to date when a decision or the build changes.

Branch: `side-gigs` (cut from `raghav-codez-2.0`, with `main` merged in, on 2026-11-04).
Status as of 2026-11-06: **Levels 0–5 built, L0 and L1 moved into the 3D city.**
Café Counter is removed and three jobs moved level, leaving 12 jobs. The job
designs themselves are unchanged so far, apart from slower walking. See the
2026-11-06 section of 06-session-log.md.

**Main remaining work:** refactoring everything from L2 up, at most 12 jobs in
total, with L0 and L1 left as they are. See 07-refactor-plan.md. The assessment of
the current jobs is at the top of 04-remaining-work.md.

## Contents

| File | What it covers |
|---|---|
| [01-direction-and-decisions.md](01-direction-and-decisions.md) | Why we are doing this, the design rules, every decision made and why |
| [02-job-catalogue.md](02-job-catalogue.md) | Every job: level, employer, how it plays, how it pays, status |
| [03-implementation.md](03-implementation.md) | Architecture, file map, API, data model, economy, anti-cheat, the in-city system |
| [04-remaining-work.md](04-remaining-work.md) | Open work, known limitations, ideas parked for later |
| [05-working-agreement.md](05-working-agreement.md) | How we work on this: process, testing, test accounts, conventions |
| [06-session-log.md](06-session-log.md) | The sessions in order, so the reasoning behind each step is traceable |
| [07-refactor-plan.md](07-refactor-plan.md) | The refactor from L2 up: 12-job line-up, modes, learnings, order of work |

## One-paragraph summary

The old Job Center was three identical tap-the-button games, and it never
actually paid the player: the coins were shown on screen but never written to
the ledger. It has been replaced by a **Gigs** phone app. The app lists only the
employers the player has unlocked, adding new ones level by level, and each
level introduces exactly one new money idea. Every job is server-scored from a
seed the client never sees. Each job pays through the real ledger (gross pay,
10% tax, net) and uses one of 5 shifts per in-game month. The Level 0 and
Level 1 jobs have moved out of the phone and into the 3D city: walk to the Café
or the School to start a shift there full screen, walk a dog, or collect parcels
at the Depot and deliver them across town.
