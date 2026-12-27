# LivestockTrace Africa: public pack page (demonstration)

Anyone can scan or type a pack's code and see its recorded journey from farm to shop. **All data is invented.** No real animal, farm, shop or certificate is shown.

This repository is public. Never put a secret key, a password or real personal data in it.

## Files
- `index.html`, `style.css`, `app.js`: the page. It is plain HTML and JavaScript, with nothing to build.
- `verify.js`: checks the records and the Bitcoin proof on the visitor's own phone.
- `words.js`: all sentences in English, Arabic, French, Spanish and Hausa. The translations are machine-made and need checking by native speakers.
- `art.js`: animal drawings. `fonts/`: Barlow (SIL Open Font License, `fonts/OFL.txt`).
- `app/`: the farm-to-supermarket walk-through, with its own invented records kept in the visitor's browser. Its files are generated; see `app/README.md`. It uses `lib/`, `fonts/` and `icon.svg`.
- `work/`: sign-in and record screens for people who work with the animals and the meat; see `work/README.md`. It uses `style.css`, `art.js`, `fonts/` and `lib/`.
- `lib/`: jsQR 1.4.0 (Apache 2.0) reads QR codes; qrcode-generator 1.4.4 (MIT) makes them.

## Run it on a computer
`python3 -m http.server 8080`, then open http://localhost:8080. The camera needs `localhost` or an `https` address.

## Put it online
Netlify: publish this folder as it is, with no build command (`netlify.toml` says so). The page works at any address. Printed QR labels hold the address that the labels page was opened at, so open it at the final address before printing, and print again if the address changes.

## Good to know
- The records come from the demonstration service named at the top of `app.js`. The address is also in the `Content-Security-Policy` line of `index.html`; change both together.
- The page checks that no record changed after it was sealed. It cannot show that a record was true when it was written.
- The sample codes are listed in `app.js`. The sample packs have a use-by date of 10 January 2027 and show a warning after that.
- Search engines are asked not to list the page (`noindex`), because its certificates are invented.
