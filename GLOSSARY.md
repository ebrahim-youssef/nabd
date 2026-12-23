# nabd

nabd is an offline Android companion for a Muslim's daily wird: prayers, adhkar, intentions and
self-accounting. This glossary fixes the words used when planning and shipping it.

## Release

**Play release**:
nabd published on the Google Play production track for anyone to install.
_Avoid_: launch, go-live

**Release-ready**:
The state where every planned feature and fix is finished and both device test rounds pass with
an empty gap list. Its version is 2.0.0. Nothing Play-related starts before it.
_Avoid_: done, feature-complete, production-ready

**Device test round**:
One full pass of the device check list on one target: first the emulator round, then the owner
phone round.
_Avoid_: QA pass, smoke test

**Gap list**:
Everything the owner phone round finds missing or wrong. Release-ready needs it empty.
_Avoid_: bug bash list, leftovers

**Store listing**:
The text, screenshots and graphics shown on nabd's Google Play page.
_Avoid_: store page, ASO assets

**Policy site**:
The public website that hosts nabd's privacy policy and terms of service.
_Avoid_: landing page, legal page

**Closed test**:
The owner-run Google Play testing track with at least 12 testers opted in for 14 days, required
before production access.
_Avoid_: beta, internal test

## Data

**Local save**:
The single on-device store that holds all of a user's data. The Play release has no in-app export
or import; only Android's own backup, when the user has it on, carries it to a reinstall or a new phone.
_Avoid_: backup, sync, save file
