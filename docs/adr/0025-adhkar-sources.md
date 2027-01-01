# ADR-0025: Adhkar sources

Status: accepted, 2027-01-01

## Decision

- The texts from islambook.com stay. The owner approved their use in the free app.
- Each dhikr carries where its hadith is. The virtue and source come from the notes of Hisn al-Muslim by Sa'id al-Qahtani. Five wordings that are not in that book cite a hadith book directly.
- A virtue is shown only with a source. Where no source was found, the app shows the text alone.
- A weak grade is shown as weak.
- Morning and evening lists run by strength of source: Quran, then Bukhari and Muslim, then other sourced items, then weak ones, then those without a source. After-prayer and sleep lists keep a fixed order, because their sequence matters.
- One note in the book's file lacks its volume (note 96, Muslim page 2075, number 2702). The app writes volume 4, as the book itself does for the same page and number in note 253.
- The app does not state an intention for a dhikr unless a named book gives it. None was found yet.

## Consequences

- This content must stay free of charge. Hisn al-Muslim is a waqf and its print permission allows free distribution without changes, so our own additions are kept apart from the author's words.
- Nobody with religious training has reviewed the matching yet. That review is needed before the Play release.
- Item ids did not change, so saved counts still belong to the same dhikr. A morning or evening list that was half done on the day of the update resumes at the same position in the new order.
