<div align="center">

<img src="docs/banner.png" alt="Halfset. Six muscle figures in a row, each in a different pose and bigger than the last: cat, dog, seal, black bear, brown bear and polar bear." width="100%">

**One log for lifting, calisthenics, running, food and sleep.**<br>
Free. No ads. No account. Works offline. For Android and iPhone.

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

## What it does

<img src="docs/screens-1.png" alt="Four screens: the stats page, logging a workout, the skill tree and the food day" width="100%">

**Lifting.** One tap per set. A pulldown is one set for your lats and half a set for your biceps, and the weekly count shows it. There are 375 exercises, including the ones other apps forget, such as Kelso shrugs and supinations.

**Same volume, different split.** Switch between 48 splits, or make your own, and every muscle keeps its weekly sets to within one set.

**Calisthenics.** Skill trees for pull, push, core and legs, or your own path.

**Running.** GPS with the screen locked, pace, splits and a street map. Save the map of an area and it works without a signal.

**Food.** 7,448 foods stored on the phone with their macros, vitamins and minerals, plus a barcode scanner.

**Sleep.** Enter when you went to bed and when you got up. You see your average against your target.

**Moving in from another app.** Import your history, or take a screenshot of your old program. It is read on your phone, not on a server.

<img src="docs/screens-2.png" alt="Four more screens: the lungs, a finished run, weekly volume and sleep" width="100%">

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
| `src/lib` | Volume maths, split switching, runs, food, sleep, growth, sync |
| `src/app`, `src/ui` | Screens and the 3D body. `rig.ts` has his joints, `moves.ts` his dances |
| `server` | Optional accounts and encrypted sync: one process, one SQLite file, no packages |
| `site` | The website, without a framework or trackers |
| `tools` | Makes the food list, body pictures, screenshots, trailers and this page's art |

Expo, React Native, TypeScript and three.js.

</details>

<details>
<summary><b>What still needs a real phone</b></summary>
<br>

GPS outdoors, recording with the screen locked, offline maps, the barcode camera and the speed of the 3D body have not been confirmed on a phone yet. Nothing has been tried on an iPhone.

</details>

## Private by default

Your log stays on your phone. Two things ask the internet, and only when you use them: a scanned barcode is looked up at Open Food Facts, and the street map comes from OpenFreeMap. There are no trackers and no ads. An account is optional, only for using two phones, and what it saves is encrypted on the server.

## Credits

The 3D body comes from Z-Anatomy and BodyParts3D, CC BY-SA 4.0. The full notice is in [ATTRIBUTION.txt](assets/model/ATTRIBUTION.txt). Changes: simplified, given joints, and the head swapped for an animal's. Foods come from USDA SR Legacy, barcodes from Open Food Facts (ODbL), and maps from OpenStreetMap contributors through OpenFreeMap. The research behind the numbers is listed in the app under "Where the numbers come from".
