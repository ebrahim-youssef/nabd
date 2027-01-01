# ADR-0027 — One custom wird next to the three levels

- **Status:** accepted
- **Date:** 2027-01-01

## Context

Issue #310 asks for one custom wird, set up by a short questionnaire in Settings. Issue #249 shows that a level is recognised only by its counter target, so a changed target loses the level and a custom wird with target 50 would be taken for level 2 and overwritten by healing.

## Decision

**Identity.** Every definition carries its source: `{ kind: 'preset', levelId }` or `{ kind: 'custom', schemaVersion: 1, answers }`. Each level in `levels.ts` holds its own source. A stored definition without one is matched by target once, as today, and the existing healing step then writes a version that has it. There is no database migration. Rejected: a new column with a backfill, which needs a migration for the same result.

**Custom definition.** A pure function turns answers into an ordinary definition, so the checklist, counters, statistics and widgets keep working on items. Ids are the ones the levels use (`fajr`, `rawatib-dhuhr-before`, `istighfar`, `qiyam`, `fasting`). Healing rebuilds the definition from the saved answers. Unknown or invalid answers leave the stored version as it is.

**When it starts.** A confirmed wird starts on the next wird day, like a level change. A new confirmation before then replaces the waiting one. Old versions stay.

**Answers.**

| Section                    | Choices                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Prayers                    | The five, always. In congregation or alone                                                                   |
| Sunnah                     | None, confirmed, or confirmed and unconfirmed                                                                |
| Morning and evening adhkar | Counted when all are said, or when any one is said                                                           |
| Counters                   | One number for all five: 10, 20, 50, 100, 200, 500, or 1,000 to 99,999                                       |
| Quran                      | Nine amounts, from a verse to five juz. Shown as text, not counted                                           |
| Duha                       | None, 2 or 4                                                                                                 |
| Night prayer               | None, witr only, or witr and qiyam. Optional numbers: witr 1, 3, 5, 7 or 11, and qiyam is what remains of 11 |
| Fasting                    | None, three days a month, Monday and Thursday, both, or every other day                                      |
| Other deeds                | Charity (day, week or month), repentance before sleep, family ties (week or month)                           |

Witr of 11 leaves no qiyam, so no qiyam item is shown.

**Day's percentage.** Prayers, chosen sunnah, the two adhkar sets, the counters and Quran count. Duha, night prayer, fasting and the other deeds are voluntary and never lower it.

**Weekly goals.** A new schedule `weekly-goal` counts done days from Saturday to Friday. The item shows every day.

**Fasting.** One item that can be ticked on any day. Planned days are only highlighted. Missed days are never shown. Every-other-day counts from the first day the plan took effect and keeps that day when other answers change.

**Wording.** The text describes the user's plan and never rules on what is required or accepted.

**Starting answers.** The questions open on the smallest wird (alone, no sunnah, 10 of each dhikr, a verse, nothing voluntary), so pressing next five times gives a light wird. Rejected: asking for an explicit choice on every question, which adds a dozen taps for the same answers. Each change is saved as a draft. The questions reopen on the draft, or on the review when a custom wird is already in use.

**Scope.** Settings only. Onboarding still creates the first version and is changed in #312.

### Edge cases

| Concurrent operations                                                                                                                                                   | Partial failures                                                                                                                                | Abuse paths                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Confirm while healing runs: both go through `queueWrite`, and healing reads tomorrow's version inside its own exclusive transaction, so the later one sees the earlier. | Confirm inserts the version and deletes the draft in one exclusive transaction. Both happen or neither.                                         | Answers are validated by one parser before the insert. The definition is always built from answers, never taken from the screen. |
| Double tap on confirm: the transaction compares with tomorrow's version and adds nothing when equal.                                                                    | A failed draft save keeps the earlier draft and the screen's answers.                                                                           | A draft that fails the parser is dropped and the questions start from the smallest wird.                                         |
| Two draft saves: `queueWrite` runs them in order, the last one stays.                                                                                                   | A failed healing leaves the stored version in force.                                                                                            | A count outside the range blocks the next step and is never changed silently.                                                    |
| A dhikr finished in the reader while the checklist is ticked: one transaction per action, and the latest entry wins.                                                    | Reader progress and the automatic tick are two writes. When the tick fails, the next finished dhikr tries again, or the item is ticked by hand. | The automatic tick reads the version in force inside its transaction, and a single dhikr counts only when that version says so.  |

## Consequences

- Changing a level's target no longer loses its users (#249).
- A change to the answers' shape needs `schemaVersion: 2` and a conversion.
- Item ids are shared with the levels, so statistics continue across a switch.
