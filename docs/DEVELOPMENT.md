# Building and running Halfset

The decisions behind the app are in [SPEC.md](../SPEC.md). What testing found, and what was done about it, is in [GRILL.md](../GRILL.md).

## Try it

In a browser: `npx expo start --web`

On a phone you need a development build, because the screenshot reader is native code and is not part of Expo Go:

1. `npx eas-cli@latest login`
2. `npx eas-cli@latest build --profile development --platform android` (or `ios`, which needs a paid Apple developer account)
3. Install the build, then run `npx expo start`

## Build the Android app on your own computer

Needs Java 21, the Android SDK with `ANDROID_HOME` set, and about 7 GB of free memory. If `ANDROID_SDK_ROOT` is also set and names another folder, unset it first.

1. Raise `versionCode` in `app.json` and `BUILD` in `src/lib/version.ts` together. A test checks that they match.
2. `cp package.json /tmp/ && npx expo prebuild -p android --no-install && cp /tmp/package.json .`. This makes the `android` folder. It is generated, so change `app.json` or `plugins/` instead of the folder. The copy is there because prebuild rewrites two scripts in `package.json`.
3. `cd android && NODE_ENV=production ./gradlew :app:assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`. Both kinds of phone have to be named, because many cheap ones are still 32-bit.
4. `npm run check:apk -- android/app/build/outputs/apk/release/app-release.apk` looks for parts that have gone missing from a finished APK before.

Step 2 starts the `android` folder from scratch, so the build after it takes about nine minutes. After a change in `src` or `assets` alone, step 3 is enough and takes about two. If you removed pictures, run `./gradlew :app:cleanCreateBundleReleaseJsAndAssets` before it, or the old ones stay in the APK.

That APK is signed with the public test key from React Native. It is fine for your own phone and it updates over earlier test builds. A store needs a key of your own.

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
- `node tools/map.mjs` copies the browser's map library into `public/map` after an update of `maplibre-gl`. The look of the map, for phone and browser, is `src/lib/mapStyle.ts`.
- `node tools/muscle-art.mjs` draws the small body pictures and the six animals after a change in `tools/body/headShape.ts`.
- `node tools/body.mjs` makes `assets/model/body.bin`, the light body the app loads, from `body.glb`. Run it after changing the model, a head or the joints.
- `node tools/site-shots.mjs <web export> [out] [folder for the clip's pictures]` takes the website pictures from the real app, into `site/media` unless you name another folder. `ONLY=run,maker` in front takes just those parts. The run pictures need a connection for the streets.
- `python3 tools/trailer/music.py music.wav`, then `node tools/trailer.mjs <site-shots folder> music.wav` makes both trailers. Add `--look` for a quick preview.
- `node tools/readme-art.mjs` makes the pictures in the README.

## Website

`site/` holds the homepage, the company pages and the browser version of the app at `/app`. No framework and no trackers. The numbers on it are asked from the app's own planner at build time.

1. Fill in `site/company.json`: domain, company or your name, address, country, support email. `tipUrl` is the link behind "Leave a tip", `iosUrl` and `androidUrl` appear once the apps are in the stores. Set `accounts` to false if you publish without the server.
2. `node site/build.mjs --release` writes `site/dist` and refuses while anything needed is blank. Needs Python with Pillow, fontTools and Brotli. `--no-app` leaves the app out and is done in seconds, `--out=folder` writes somewhere else.
3. `node site/serve.mjs` shows it on this computer with the real security headers.
4. `docker compose up -d` in `server/` serves the site, the app and the accounts from one domain.

**On GitHub Pages.** Every push to `main` runs `.github/workflows/static.yml`, which builds with `--github=owner/repository` and publishes the result. That version lives in a folder of a shared address, has no accounts, and leaves out every page with a blank from `site/company.json`: company name, address, country, email. Questions go to the repository's issues instead. To look at it here first: `node site/build.mjs --github=owner/halfset --out=site/dist-hub`, then `node site/serve.mjs 8091 --dir=site/dist-hub --github=/halfset`.

**The film.** The homepage is a walk through a gym. In front of every animal a clip of two seconds repeats. When you scroll on, a clip of one second walks the camera to the next animal, and another one walks it back. There is one set for wide screens and one for upright ones, in `site/film`. They are plain H.264 videos with 60 pictures a second, so even a cheap phone plays them with its video chip. Every clip runs on into the first 0.15 seconds of the one that follows (`OVER` in `tools/gym.mjs`), so two players can change places in step and nothing ever stands still. `site/static/film.js` only loads the clips you are close to and decides which one lies on top. It shows still pictures to anyone who asked for less motion or less data. To film it again (needs a graphics card, NumPy, SciPy and ffmpeg):

- `node tools/gym.mjs look <folder> cat:0 dog-way:30` draws single pictures of a clip to look at. Add `--tall` for the upright film and `--half` for quick ones.
- `node tools/gym.mjs film .film/wide`, then `node tools/gym.mjs pack .film/wide site/film/wide`. The same with `--tall`, `.film/tall` and `site/film/tall`. Drawing takes about half an hour for each. Clips that are there already stay, so delete one to draw it again.
- `tools/gym/room.ts` is the gym, `skin.py` grows the animals around the app's own body, `lifts.ts` has their movements, `film.ts` the camera.

The build also runs `tools/offline.mjs`, which writes the list of app files into `sw.js`. With it the browser version keeps itself on the device: the code after the first visit, pictures and foods after the second. The map library and the screenshot reader are large, so they are kept once they have been used.

Trailers are in `trailer/`. When you post one, add: 3D body from Z-Anatomy and BodyParts3D, CC BY-SA 4.0.

## Check it

`npm test` runs the unit tests: volume maths, the 1 set limit on every split, importers, runs and maps, files, sync and attacks on the server. `npm run typecheck` and `npm run lint` check the code.

The walkthroughs tap through the real app in Chrome. They pick a free port, so several can run at once. Make the web version first:

```bash
npx expo export -p web --output-dir /tmp/web
```

Then `node test/<name>.mjs /tmp/web /tmp/shots`:

| Name | What it walks through |
|---|---|
| `e2e` | Setting up a split and logging workouts |
| `e2e3` | What the first test personas broke |
| `e2e4` | Throwing a workout away, moving it to another day, pasted routines |
| `e2e5` | Recording a run, a restart in the middle, backups, the crash page |
| `e2e6` | Tabs, food, sleep, skills and the stats page |
| `e2e7` | What four testers found |
| `e2e8` | A changed day is still offered after a restart |
| `e2e9` | Maps, GPX files and following a route. The script plays the street server |
| `e2e10` | Program maker, suggestions, packaged foods, settings, what an iPhone is told |
| `e2e11` | Sheets, keyboard focus, the side menu, the month view |

And the ones that need more:

- `EXPO_PUBLIC_API_URL=http://localhost:8787 npx expo export -p web --output-dir /tmp/web2 && node test/e2e2.mjs /tmp/web2 /tmp/shots2`: split creator, logging extras, history import and an account on two phones
- `node test/monkey.mjs /tmp/web <seed> <seconds> [width]`: taps and types at random until something breaks. The same seed taps the same way again
- `node site/build.mjs && node test/offline.mjs`: the browser version without a connection. With `--github` it tests `site/dist-hub` the way GitHub serves it
- `node site/serve.mjs 8090`, then `node test/site.mjs http://localhost:8090 /tmp/site-shots`: every page of the website at four sizes, the walk through the gym, less motion, no scripts, and the web app under `/app`. It also takes `http://localhost:8091/halfset` or the live address

## Where things are

- `src/data`: exercises, movement patterns, muscles, splits. Adding a lift is one line in `exercises.ts`.
- `src/lib`: volume, split switching, logging, screenshot reading, storage. No interface code.
- `src/app`: screens
- `src/ui`: the parts they are made of. `kit.tsx` has the buttons and text styles, `Sheet.tsx` and `Over.tsx` what slides over a page, `man3d.ts` the 3D body, `RunMap.tsx` the map. A file ending in `.web.tsx` replaces the one without it in browsers.
- `server`: accounts and sync. One process, one SQLite file, no packages.
- `modules/text-reader`: on-device text recognition for iPhone and Android
- `public/ocr`: the browser version of the reader. Not part of the phone apps.
- `public/map` and `public/sw.js`: the browser's map library, and what makes the browser version open without a connection

## Odd choices that have a reason

- **The Android shrinker is off** (`plugins/no-shrink.js`). It removed parts that are only started by name, which broke the screenshot reader and crashed the 3D view.
- **Writing a file has to be awaited.** `write()` and `move()` of `expo-file-system` finish later. Build 9 did not wait and could save empty maps and backups. Lint now refuses it, and `test/fs.ts` is a pretend disk that behaves the same way.
- **Sheets are not a `Modal`.** They are layers in the app's own window. A `Modal` does not make room for the keyboard on newer Android, and takes a slow phone time to open.
- **Motion uses React Native's own `Animated`.** Reanimated is installed because the router's drawer package asks for it, but nothing here uses it. Tabs and things you do a hundred times a day do not move. People who asked their phone for less motion get a fade or nothing.
- **`inlineRequires` is on for browsers only** (`metro.config.js`). It starts the browser version about a tenth faster. On a phone, a start that went wrong because of it would not show in these tests.
- **Dates go through `src/lib/when.ts`.** Making a date formatter is slow on cheap phones, so each kind is made once.
- **The 3D code loads late**, when the body is first shown, and fonts are imported one by one. Importing a font package as a whole puts all its fonts into the app.
- **The map never redraws while you run.** Only the dot, the line and the camera move, through direct calls.
- **"This phone" or "this browser"** comes from `src/lib/here.ts`.
- **A new stored field** has to go into `State`, `fresh()`, `safeData()`, `track()`, `restore()` and `wipe()` in `src/lib/store.ts`, into `LISTS` if it is a list, and into `sync.ts` if it is synced. If old data has to be read differently, raise `SHAPE`. `test/slow.test.ts` notices when that is forgotten.

## Before release

- Everything is free. If you want tips inside the phone apps, they have to go through Apple's and Google's own payments. Until then `src/app/support.tsx` shows the tip link in the browser only.
- Have someone qualified read the privacy text in `server/pages.ts` (served at `/privacy`), then link it in Settings and both store listings. Fill in Apple's privacy labels and Google's Data safety form, including accounts, body weight and what Google ML Kit sends on Android.
- Test on a real iPhone and Android phone: the 3D body, the screenshot reader, typing and dragging in sheets, a run outdoors, spoken splits, offline maps, haptics, daily copies, backup and restore, "Delete all data", and network traffic.
- Give Google the `/delete-account` address in the Data safety form.
- Run the server behind its real domain once and check the emails arrive. The Docker files have not been run yet.
- Check that the name and `app.halfset.log` are free to use.

## 3D model

`assets/model/body.glb`, and `body.bin` made from it, are CC BY-SA 4.0. Keep `assets/model/ATTRIBUTION.txt` and the credits in Settings. If you change the file, share the changed file under the same licence.
