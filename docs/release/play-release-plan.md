# Play release plan

How nabd gets from 1.1 to the Play release. Terms (release-ready, device test round, gap list,
closed test) are defined in [`GLOSSARY.md`](../../GLOSSARY.md). Decided with the owner on
2026-12-15. Live progress is the table in GitHub issue #302.

## Rule

Nothing Play-related starts before the app is release-ready. Release-ready means all of:

1. Every open issue is finished, including every child issue of #302.
2. The emulator round passes on API 32 and API 36 ([device check list](./device-check-list.md)).
3. The owner phone round passes with an empty gap list.
4. The version is 2.0.0.

## Part 1: finish the app (1.1 to 2.0.0)

Each issue is one branch and one PR into `dev`, in this order. Every step into `dev` bumps the
version (patch for fixes and deps, minor for a new or visibly changed feature), ending at 2.0.0.
`dev` goes to `master` only with the owner's approval.

| Step | Issue | What                                                          | Carries    |
| ---- | ----- | ------------------------------------------------------------- | ---------- |
| 1    | #303  | Expo SDK 58 upgrade and Dependabot updates                    |            |
| 2    | #304  | UI bugs, daily adhkar progress, notification icon, these docs | #290, #227 |
| 3    | #305  | Delete in-app export and import (ADR-0023)                    | #253       |
| 4    | #306  | Notification layout, colors and city label                    | #203, #230 |
| 5    | #307  | Home header and timeline                                      |            |
| 6    | #308  | Adaptive theme                                                | #52        |
| 7    | #309  | Adhkar, intentions and library                                |            |
| 8    | #310  | Custom wird (edge-case table approved before build)           | #249       |
| 9    | #311  | Qada wording                                                  |            |
| 10   | #312  | Onboarding and tour (last, so it shows the finished app)      |            |
| 11   | #313  | Both device test rounds                                       |            |

Decisions that shape this part:

- In-app export and import are dropped and their code deleted ([ADR-0023](../adr/0023-no-in-app-backup-before-play.md)).
  Android Auto Backup and device transfer stay on. Nothing in the app, the store listing or the
  policy may promise more than that.
- The city label in the countdown notification comes from the phone's own geocoder (#203). The app
  contacts no server for it, but Android's geocoder is an online service, usually Google's, so
  coordinates rounded to two decimals still leave the device while the countdown is on. The Data
  safety answers and the policy must say so.

## Part 2: device test rounds (#313)

1. Emulator round: the [device check list](./device-check-list.md), except the update section, on an API 32 and an
   API 36 emulator, with the signed release APK. Failures are fixed in `dev` and the failed
   sections rerun.
2. Owner phone round: the owner runs the same list on their own phone. Everything missing or wrong
   goes on the gap list. Each gap is fixed and rechecked until the list is empty.

When both rounds pass and the version is 2.0.0, the app is release-ready and `dev` is merged to
`master` with the owner's approval, tagged `v2.0.0`.

## Part 3: Play (after release-ready only)

In this order:

1. **Policy site.** A public site with the privacy policy and terms of service. The privacy policy
   matches the Data safety answers: no account, no backend, data stays on the device, Android
   backup only when the user has it on.
2. **Store listing.** Text, screenshots and feature graphic, from `docs/play-store-listing.md`.
3. **Play submission.** Signed AAB and Play Console setup, following
   [`play-submission.md`](./play-submission.md).
4. **Closed test.** Run by the owner: at least 12 testers opted in for 14 days, as Google requires
   for a new personal developer account before production.
5. **Production.** Promote the tested build to the production track.
