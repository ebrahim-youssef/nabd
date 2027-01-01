# ADR-0028 — First launch choice and app tour

- **Status:** accepted
- **Date:** 2027-01-01

## Context

Issue #312 asks that the first launch lets people choose whether to answer the setup questions, and that a short tour explains where things are in the app.

## Decision

**First launch.** The welcome screen offers two choices. "Help me choose" opens the questions as before. "Start now" creates level 1, the lightest plan, from today. The stored answers are then `{"kind":"skipped"}`. Rejected: made-up answers, which would be false data, and an empty plan, which gives nothing to do on the first day.

**Permissions.** Starting now asks for nothing. Home has the location button, and Settings asks for notifications when they are switched on.

**Tour.** Six slides, each with a picture built from the app's own components and the tab it belongs to: what is due now, what was not recorded, deeds without a time, the Today page, adhkar, intentions. Next, Previous and Skip are buttons. Rejected: spotlights on the live screens, which break with scrolling, large fonts and sections that are absent, and swiping, which would only repeat the buttons.

**When it opens.** By itself once after the questions. People who started at once see one link on Home that they can dismiss. Settings always has a row that opens it. Installations from before this version get the Settings row only.

**State.** One preference, `nabd:app-tour`: available, active with its slide, dismissed, or completed. It is created in the same transaction as the first plan. An interrupted tour continues from its slide at the next launch.

**Libraries.** None added. A carousel or spotlight package would bring compatibility and right-to-left work for six static pages.

### Edge cases

| Concurrent operations                                                                                | Partial failures                                                                                                       | Abuse paths                                                                                          |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Double press on a choice: an in-flight guard, and the transaction writes nothing when a plan exists. | The plan, the onboarding row and the tour state are one exclusive transaction. All are written or none.                | Skipped answers are written only with level 1. Any other stored shape is rejected by the one parser. |
| A late slide save after Skip: one conditional UPDATE that never changes a finished state.            | A tour write fails: the tour still closes. It opens again at the next launch, once per launch, until a write succeeds. | An unknown tour value is read as no state, so Home opens normally.                                   |
| Settings replay while the state is finished: the same UPDATE changes nothing.                        | The app is stopped during the tour: the next launch continues from the saved slide.                                    | A link to the tour before setup opens the slides only. It has no row to change.                      |

## Consequences

- A new onboarding path must write the tour state in its transaction.
- A changed screen that a slide shows needs its slide checked.
