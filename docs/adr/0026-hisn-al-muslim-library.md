# ADR-0026: Hisn al-Muslim as a reference library

Status: accepted, 2027-01-01

## Decision

- The app carries the whole of Hisn al-Muslim by Sa'id bin Ali bin Wahf al-Qahtani: 132 chapters, 267 numbered entries, and the author's notes. It sits below the daily adhkar and does not replace them.
- The text was taken from the publisher's Word file on islamhouse.com. The words, their order, the numbering and the notes are the book's own.
- Only the layout was changed: symbols of the Word font became the phrases they stand for, double brackets became quotation marks, braces around verses became verse brackets, and line breaks inside notes became spaces. Seven entries (119, 134, 195, 206, 212, 218, 223) had an unpaired quotation mark, which was added or removed.
- The grouping of chapters by situation is ours. It follows how often a situation comes up and the order of the act itself. It never claims that one chapter is more virtuous than another.
- The library is for reading. It has no counter, no saved progress and no effect on the day's percentage, because many chapters list alternatives, not a set to complete.
- Where a chapter overlaps a daily set, the chapter links to it. The two texts are never merged, and a grade is never carried from one wording to another.

## Consequences

- `hisn.test.ts` holds a hash of the whole text, so an accidental edit fails the tests. A correction means a new hash and a note here.
- The import was done once and its script is not in the repository.
- The book is a waqf, so this content stays free of charge (ADR-0025). The religious review before the Play release covers this library too.
