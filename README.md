# Plus 2 one-mark practice

One-mark practice for Tamil Nadu +2 students in Chemistry, Computer Science, Physics and Maths. Works on a laptop and on Android, and offline after the first visit.

- `data/subjects.json`: the subjects, their units and exam dates.
- `data/<subject>/unit-01.json` and so on: questions, reasons and memory tricks. The first option is always the right one; the app shuffles them.
- `data/<subject>/exams.json`: which topic came in which public exam.
- `data/<subject>/originals.json`: page numbers, positions, answers and our own explanations for the exact book-back and exam questions. It holds no question text; the pages are drawn from PDFs that the user adds on their own device.
- `lib/`: PDF.js (Apache 2.0).
- `app/`: the quiz program. `sw.js` and `manifest.json` make it installable.

The extra practice questions are newly written. The exact book-back and exam questions are not in this repository: each user adds their own copies of the textbooks and papers, which stay on their device.

Add new questions at the end of a unit file, because progress codes depend on the order. When adding a file, also add it to the list in `sw.js` and raise the number in `CACHE`.

This is an independent study aid and is not connected with any government department.
Fonts: Outfit and Zilla Slab, under the SIL Open Font License (see `fonts/`).
