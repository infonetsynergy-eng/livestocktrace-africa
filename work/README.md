# Work screens (demonstration)
Sign-in and record screens for farms, vets, slaughterhouses, inspectors, halal certifiers and shops. Plain files, nothing to build. Invented data only.

- `app.js` pages and navigation · `forms.js` every kind of record and what is waiting for each job · `service.js` sign-in, signing key, unsent records · `scan.js` camera · `codes.js` passport codes
- `reports/` reports to print or download, with their own README.
- It uses `../style.css`, `../art.js`, `../fonts` and `../lib`.
- No key or password is in these files. Accounts are made with one-time links from the People page.
- Businesses are added on the Businesses page, which only a platform operator sees. An operator is set in the database.
- Browser storage names start with `work.`. The signing key is in the browser's database and cannot be copied out.
- `files.js` makes pictures small, removes hidden details such as the place, and signs their fingerprint. The file is sent after its record.
- A record made without a connection is kept, signed, on the device and sent later. Sending twice cannot record it twice.
- Everything is in English for now.
