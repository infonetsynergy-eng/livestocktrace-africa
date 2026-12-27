# LivestockTrace Africa: website (demonstration)

Anyone can scan or type a pack's code and see its recorded journey from farm to shop. **All data is invented.** No real animal, farm, shop or certificate is shown.

This repository is public. Never put a secret key, a password or real personal data in it.

## Files
- `index.html`, `app.js`: the public page and the product passport. It is plain HTML and JavaScript, with nothing to build.
- `verify.js`: checks the records and the Bitcoin proof on the visitor's own phone.
- `words.js`: all sentences in English, Arabic, French, Spanish and Hausa. The translations are machine-made and need checking by native speakers.
- `style.css`: the design system (colours, type, tables, forms) that every page shares. `fonts/`: Source Sans 3 (SIL Open Font License, `fonts/OFL.txt`). The Barlow files there are no longer used.
- `art.js`: animal drawings, used only by the Android farm app.
- `app/`: the farm-to-supermarket walk-through, with its own invented records kept in the visitor's browser. Its files are generated; see `app/README.md`. It uses `lib/`, `fonts/` and `icon.svg`.
- `work/`: sign-in and record screens for people who work with the animals and the meat; see `work/README.md`. It uses `style.css`, `fonts/` and `lib/`.
- `lib/`: jsQR 1.4.0 (Apache 2.0) reads QR codes; qrcode-generator 1.4.4 (MIT) makes them.

## Run it on a computer
`python3 -m http.server 8080`, then open http://localhost:8080. The camera needs `localhost` or an `https` address.

## Put it online
Netlify: publish this folder as it is, with no build command (`netlify.toml` says so). The page works at any address. Printed QR labels hold the address that the labels page was opened at, so open it at the final address before printing, and print again if the address changes.

## Design rules
- Green acts and selects, charcoal carries navigation, gold marks seals and certificate references only. A status is a small square with a word, never colour alone.
- Corners are 3px at most. No shadows, gradients or decorative icons.
- A halal certificate is shown as a reference to confirm with its issuer. The site never says that a product is certified.
- The address rules allow no inline styles or scripts, so use classes, and `widths()` in `work/ui.js` for bars.

## Good to know
- The records come from the demonstration service named at the top of `app.js`. The address is also in the `Content-Security-Policy` line of `index.html`; change both together.
- The page checks that no record changed after it was sealed. It cannot show that a record was true when it was written.
- The sample codes are listed in `app.js`. The sample packs have a use-by date of 25 June 2027 and show a warning after that.
- Search engines are asked not to list the page (`noindex`), because its certificates are invented.
