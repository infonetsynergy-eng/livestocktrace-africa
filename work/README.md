# Work screens (demonstration)
The signed-in platform for farms, vets, transporters, slaughterhouses, inspectors, halal certifiers, processors, exporters and shops. Plain files, nothing to build. Invented data only.

- `app.js` the shell: addresses, navigation, look-up, unsent records · `modules.js` which modules each job sees · `pages/` one file for each module · `record.js` the record form · `ui.js` tables, tabs and other shared parts · `told.js` records in words
- `forms.js` every kind of record and what is waiting for each job · `session.js`, `service.js` sign-in, signing key, unsent records · `scan.js` camera · `codes.js` passport codes
- Lists come from the read-only `screens` service; everything else goes to `api`.
- It uses `../style.css`, `../fonts` and `../lib`.
- No key or password is in these files. Accounts are made with one-time links from the People page.
- Businesses are added on the Businesses page, which only a platform operator sees. An operator is set in the database.
- Browser storage names start with `work.`. The signing key is in the browser's database and cannot be copied out.
- `files.js` makes pictures small, removes hidden details such as the place, and signs their fingerprint. The file is sent after its record.
- A record made without a connection is kept, signed, on the device and sent later. Sending twice cannot record it twice.
- Everything is in English for now.
