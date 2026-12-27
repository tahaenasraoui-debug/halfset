<div align="center">

<img src="docs/banner.png" alt="Halfset. Six muscle figures in a row, each in a different pose and bigger than the last: cat, dog, seal, black bear, brown bear and polar bear." width="100%">

**One log for lifting, calisthenics, running, food and sleep.**<br>
Free. No ads. No account. Works offline. On Android and in your browser.

[**Website**](https://tahaenasraoui-debug.github.io/halfset/) · [**Open it in your browser**](https://tahaenasraoui-debug.github.io/halfset/app/)

[What it does](#what-it-does) · [The animals](#from-cat-to-polar-bear) · [Trailer](#trailer) · [Run it](#run-it) · [Credits](#credits)

</div>

<br>

## He dances

<img src="docs/dance.gif" alt="The figure dances through disco, running man, chicken, squat kicks and a Slav squat while he grows" width="100%">

Your stats are a guy made of your own training. Muscles grow when you train them week after week, and only then. He knows **9 dances and 6 poses**. Tap him for the next one.

## From cat to polar bear

| <img src="assets/muscles/face-0.png" width="96" alt=""> | <img src="assets/muscles/face-1.png" width="96" alt=""> | <img src="assets/muscles/face-2.png" width="96" alt=""> | <img src="assets/muscles/face-3.png" width="96" alt=""> | <img src="assets/muscles/face-4.png" width="96" alt=""> | <img src="assets/muscles/face-5.png" width="96" alt=""> |
|:---:|:---:|:---:|:---:|:---:|:---:|
| **Cat** | **Dog** | **Seal** | **Black bear** | **Brown bear** | **Polar bear** |
| day one | 12% | 28% | 46% | 64% | 82% |

The percentage is the average of everything you use:

| You do this | He gets this |
|---|---|
| Lift every week | Bigger, redder muscles, each one from its own sets |
| Learn skills | A new bandana color |
| Run | Lungs that fill up |
| Sleep | A brain that lights up |
| Eat near your own target | A stomach that glows. Eating far too little never counts |

Parts you switch off don't count against you. One huge session won't grow a muscle, and a week off won't take your animal away.

<img src="docs/screens-3.png" alt="Four screens: the polar bear flexing on the stats page, his lungs, his brain and his green bandana" width="100%">

## What it does

### Lifting

<img src="docs/screens-1.png" alt="Four screens: logging a workout, weekly volume, the program maker and a program read from a screenshot" width="100%">

**One tap per set.** A pulldown is one set for your lats and half a set for your biceps, and the weekly count shows it. There are 375 exercises, Kelso shrugs and supinations included.

**Same volume, different split.** Switch between 48 splits, or make your own, and every muscle keeps its weekly sets to within one set.

**A program made for you.** Say what you train with, how many days, how long, and which muscles come first. You see the whole week before you take it. After a month of steady training, Halfset tells you which muscle could use more sets or fewer, and shows the reason from your own log.

**Moving in from another app.** Import your history, or take a screenshot of your old program. It is read on your phone, not on a server.

### Everything else

<img src="docs/screens-2.png" alt="Four more screens: recording a run on the map, the finished run, the skill tree and the food day" width="100%">

**Running.** GPS with the screen locked, spoken splits, and a map drawn for runners: paths, dirt trails, water taps and toilets stand out, roads for cars stay quiet. Save an area and it works without a signal. Follow a route from Strava, Garmin or Komoot, or race one of your own runs.

**Calisthenics.** Skill trees for pull, push, core and legs, or your own path.

**Food.** 7,448 foods stored on the phone with their macros, vitamins and minerals. Packaged ones come in by barcode or by name.

**Sleep.** Enter when you went to bed and when you got up. You see your average against your target.

**Backups.** The phone app copies your log about once a day and keeps the last five copies. On Android it can also put them in a folder you pick.

**In the browser.** [Open it here.](https://tahaenasraoui-debug.github.io/halfset/app/) It opens without a connection after your first visit, and you can put it on your home screen.

## Trailer

[**Wide, for YouTube**](trailer/halfset-horizontal.mp4) · [**Tall, for TikTok and Reels**](trailer/halfset-vertical.mp4)

34 seconds, drawn from the real app, with an old program going in as a screenshot. The funk and hard-bass tune is original too: [`tools/trailer/music.py`](tools/trailer/music.py) writes it from nothing.

## Run it

You need [Node.js](https://nodejs.org/) 22.13 or newer.

```bash
git clone https://github.com/tahaenasraoui-debug/halfset.git
cd halfset
npm install
```

```bash
npx expo start --web
```

That is enough to try it in a browser. The phone builds, the optional sync server, the website and all the tests are explained in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

<details>
<summary><b>How it is built</b></summary>
<br>

| Folder | What is in it |
|---|---|
| `src/data` | Exercises, muscles, splits, skill trees, foods |
| `src/lib` | Volume maths, split switching, the program maker, maps, runs, food, sleep, growth, copies, sync |
| `src/app`, `src/ui` | Screens and the 3D body. `rig.ts` has his joints, `moves.ts` his dances |
| `server` | Optional accounts and encrypted sync: one process, one SQLite file, no packages |
| `site` | The website, without a framework or trackers |
| `tools` | Makes the food list, body pictures, screenshots, trailers, the website's film and this page's art |

Expo, React Native, TypeScript and three.js.

</details>

<details>
<summary><b>What still needs a real phone</b></summary>
<br>

Outdoor GPS, recording with the screen locked, the street map and saved areas, spoken splits, the barcode camera, daily copies and the speed of the 3D body have not been confirmed on a phone yet. There is no iPhone app so far. An iPhone can use the browser version, but that has only been tested in Chrome on a computer.

</details>

## Private by default

Your log stays on your phone. Two things ask the internet, and only when you use them: packaged foods are looked up at Open Food Facts, by barcode or by name, and the street map comes from OpenFreeMap. There are no trackers and no ads. An account is optional, only for using two phones, and what it saves is encrypted on the server.

## Credits

The 3D body comes from Z-Anatomy and BodyParts3D, CC BY-SA 4.0. The full notice is in [ATTRIBUTION.txt](assets/model/ATTRIBUTION.txt). Changes: simplified, given joints, and the head swapped for an animal's. Foods come from USDA SR Legacy, barcodes from Open Food Facts (ODbL), and maps from OpenStreetMap contributors through OpenFreeMap. The research behind the numbers is listed in the app under "Where the numbers come from".
