# Building and running Halfset

The decisions behind the app are in [SPEC.md](../SPEC.md). What testing found, and what was done about it, is in [GRILL.md](../GRILL.md).

## Try it

In a browser: `npx expo start --web`

On a phone you need a development build, because the screenshot reader is native code and is not part of Expo Go:

1. `npx eas-cli@latest login`
2. `npx eas-cli@latest build --profile development --platform android` (or `ios`, which needs a paid Apple developer account)
3. Install the build, then run `npx expo start`

## Accounts and sync (optional)

The app works fully without a server. If `EXPO_PUBLIC_API_URL` is not set when you build, there is no account screen.

Try it on this computer, in two terminals. The server prints its emails instead of sending them:

1. `ALLOW_ORIGINS=http://localhost:8081 node server/main.ts` (Node 26 or newer, nothing to install)
2. `EXPO_PUBLIC_API_URL=http://localhost:8787 npx expo start --web`

Put it online:

1. Get a small Linux machine with Docker, a domain that points to it, and an email service that accepts `{ from, to, subject, text }` with a bearer key, such as Resend.
2. In `server/`, make a file called `.env` with `DOMAIN`, `DATA_KEY` (from `openssl rand -base64 32`), `MAIL_URL`, `MAIL_KEY`, `MAIL_FROM` and `CONTACT`.
3. `docker compose up -d`. Caddy gets the certificate by itself.
4. Build the app with `EXPO_PUBLIC_API_URL=https://your-domain`.

Keep a copy of `DATA_KEY` away from the server. Without it nobody can read the saved data, you included. Back up the `data` volume, and store those backups apart from the key.

How it is protected: Argon2id password hashes, sign-in keys stored only as hashes, training data encrypted with AES-256-GCM, the same answer whether or not an email has an account, limits on guessing that never lock out the owner, single-use codes tied to whoever asked for them, a ceiling on memory per upload, and account deletion in the app and at `/delete-account`. `test/server.test.ts` attacks each of these.

## Pictures, foods and trailers

- `python3 -I tools/foods.py <USDA SR Legacy CSV folder>` makes the offline food list.
- `node tools/muscle-art.mjs` draws the small body pictures and the six animals after a change in `tools/body/headShape.ts`.
- `node tools/body.mjs` makes `assets/model/body.bin`, the light body the app loads, from `body.glb`. Run it after changing the model, a head or the joints.
- `node tools/site-shots.mjs <web export> <out> [folder for the turning body]` takes the website pictures from the real app.
- `python3 tools/trailer/music.py music.wav`, then `node tools/trailer.mjs <site-shots folder> music.wav` makes both trailers. Add `--look` for a quick preview.
- `node tools/readme-art.mjs` makes the pictures in the README.

## Website

`site/` holds the homepage, the company pages and the browser version of the app at `/app`. No framework and no trackers. The numbers on it are asked from the app's own planner at build time.

1. Fill in `site/company.json`: domain, company or your name, address, country, support email. `tipUrl` is the link behind "Leave a tip", `iosUrl` and `androidUrl` appear once the apps are in the stores. Set `accounts` to false if you publish without the server.
2. `node site/build.mjs --release` writes `site/dist` and refuses while anything needed is blank. Needs Python with Pillow and fontTools, and ffmpeg.
3. `node site/serve.mjs` shows it on this computer with the real security headers.
4. `docker compose up -d` in `server/` serves the site, the app and the accounts from one domain.

Trailers are in `trailer/`. When you post one, add: 3D body from Z-Anatomy and BodyParts3D, CC BY-SA 4.0.

## Check it

- `npm test`: volume maths, the 1 set limit on every split, importers, sync merging and the server
- `npm run typecheck`
- `npx expo export -p web --output-dir /tmp/web && node test/e2e.mjs /tmp/web /tmp/shots`: full walkthrough in a phone-sized Chrome

- `EXPO_PUBLIC_API_URL=http://localhost:8787 npx expo export -p web --output-dir /tmp/web2 && node test/e2e2.mjs /tmp/web2 /tmp/shots2`: split creator, logging extras, history import and an account on two phones
- `node site/serve.mjs 8090`, then `node test/site.mjs http://localhost:8090 /tmp/site-shots`: every page of the website at four sizes, and the web app under `/app`
- `node test/e2e8.mjs /tmp/web /tmp/shots8`: a changed day is still offered after a restart
- `node test/e2e3.mjs /tmp/web2 /tmp/shots3`: everything the test personas broke once

## Where things are

- `src/data`: exercises, movement patterns, muscles, splits. Adding a lift is one line in `exercises.ts`.
- `src/lib`: volume, split switching, logging, screenshot reading, storage. No interface code.
- `src/app`: screens
- `server`: accounts and sync. One process, one SQLite file, no packages.
- `modules/text-reader`: on-device text recognition for iPhone and Android
- `public/ocr`: the browser version of the reader. Not part of the phone apps.

## Before release

- Everything is free. If you want tips inside the phone apps, they have to go through Apple's and Google's own payments. Until then `src/app/support.tsx` shows the tip link in the browser only.
- Have someone qualified read the privacy text in `server/pages.ts` (served at `/privacy`), then link it in Settings and both store listings. Fill in Apple's privacy labels and Google's Data safety form, including accounts, body weight and what Google ML Kit sends on Android.
- Test on a real iPhone and Android phone: the 3D body, the screenshot reader, haptics, backup and restore, "Delete all data", and network traffic.
- Give Google the `/delete-account` address in the Data safety form.
- Run the server behind its real domain once and check the emails arrive. The Docker files have not been run yet.
- Check that the name and `app.halfset.log` are free to use.

## 3D model

`assets/model/body.glb`, and `body.bin` made from it, are CC BY-SA 4.0. Keep `assets/model/ATTRIBUTION.txt` and the credits in Settings. If you change the file, share the changed file under the same licence.
