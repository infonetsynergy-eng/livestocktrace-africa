# Reports (demonstration)
Reports for a signed-in business: animals, vaccinations, slaughter, halal checks and deliveries, to print or download as a spreadsheet file. Invented data only.

- `reports.js` the reports and their columns · `reports.css` the page and the print layout (A4, sideways)
- It uses `../service.js` for the sign-in made on the work page, `../codes.js`, `../work.css` and `../../style.css`.
- The figures come from `GET /v1/reports/{kind}` in the service. A business gets only what it did, held, sent or received itself.
- Nothing is stored: each report is made fresh when it is opened.
