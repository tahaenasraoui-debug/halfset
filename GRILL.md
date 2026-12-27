# Grilling, 26 December 2026

Findings are saved as they turn up. `[ ]` open, `[x]` fixed. "Read" = seen in the code, "Shown" = reproduced.

## Round 1: logging, progress, saving

- [x] 1. (Read, high) Android: the restore picker asks for `application/json` only. Many Android apps label a `.json` file as something else, so the backup is greyed out. `src/ui/Restore.tsx`. Accept any file on Android, the content is checked anyway.
- [x] 2. (Read) `fromLog` divides by the time from first to last workout, one gap short. Three weekly workouts count as two weeks, so a new split starts with up to 50% too many sets. `src/lib/plan.ts`.
- [x] 3. (Read) Top set plus lighter back-off sets never gets told to go up. At the top of the range it says "Beat 8" while the goal stays 8. `advise` in `src/lib/log.ts`.
- [x] 4. (Read) A workout with one ticked set cannot be thrown away. It has to be saved, then deleted in the log. `Active` in `src/app/(tabs)/index.tsx`.
- [x] 5. (Shown in the APK, draw-over-apps removed in build 2, old storage access kept because older phones may need it for files) Asks for permissions it does not use: draw over other apps, old storage access. Block them in `app.json`.
- [x] 6. (confirmed on the phone, build 4) (Reported by the user on their phone, high) Importing from a screenshot does not work in the APK. Cause: the release build removed the constructors ML Kit needs to start. Fixed with `modules/text-reader/android/consumer-rules.pro`, constructors confirmed in build 2. Still needs a real screenshot on the phone.

## Round 2: screens

- [x] 7. (Read) A workout or run done yesterday cannot be logged with the right date, and a saved date cannot be corrected.
- [x] 8. (Read) When the screenshot reader itself fails, the app blames the picture. It should say which of the two went wrong.
- [x] 9. (Read) Nothing checks the finished APK for removed startup code, which is how 6 slipped through. Add a script that does.
- [ ] 10. (changed in build 3, waiting for the phone) (Needs the phone) The keyboard may cover the weight fields on newer Android, because the screen only makes room for it on iPhone. `Screen` in `src/ui/kit.tsx`.

## Round 3: probes

- [x] 11. (Shown, high) "3 x Lateral Raise" read the L as a 1 and gave reps that are not a number. "2 x Incline Bench Press" lost its I and became flat bench. This is how Hevy and Strong write a routine. `readScheme` in `src/lib/importer.ts`.
- 2 shown: 4 sets once a week came out as 6. 3 shown: 100x8, 90x8, 90x8 in a 5 to 8 range said "Same load. Beat 8 reps".

Also fixed on the way: "3 x Z press", "3 x Lu raise" and "3 x L-sit". Every lift in the library is now tested after "3 x". Tests: `test/grill.test.ts`, `test/e2e4.mjs`, `npm run check:apk -- file.apk`.

## Round 4: the user on their phone

- [x] 12. (Reported, high) Opening the Volume tab crashes the app. The code shrinker had removed the constructor of the 3D view (GLView), the same fault as finding 6. The shrinker is now off (`plugins/no-shrink.js`), `check:apk` looks for this too, and if the 3D view ever takes the app down, the next launch shows flat pictures. Confirmed on the phone, build 4.
- [x] 13. (Reported) Train looks plain and ugly. Show the trained muscles next to each exercise.
- [x] 14. (Reported) The split list is a wall of text.
- [x] 15. (Reported) "Keep my volume" is repeated everywhere and sounds machine-written.

## Round 5: through the eyes of lifting creators

These scores are guesses about how the app fits each training style. The people named did not see or rate the app. Do not quote them anywhere.

What the guesses rest on: Mundy's own TikTok posts (few sets per lift, upper/lower or full body, 2 to 3 times a week, picks days by feel). A third-party plan in TNF's style (1 to 2 sets per lift, to failure). Oestreicher's Boostcamp pages (push/pull/legs plus upper/lower over 5 days, and push/pull/legs over 6). Yo Talks' video titles (full body, 3 times a week, isometrics). Page titles about Clark Kent (upper/lower "infinity"). Only titles and summaries were found for the last two, so those are the weakest.

| Style | Before | After | What was missing |
|---|---|---|---|
| Elijah Mundy | 6 | 8 | Setup gave everyone about 66 sets a week. Low volume is now a choice (about 41). |
| TNF | 5 | 8 | No quick way to train everything in low reps, and no word on how hard a set should be. |
| Jacob Oestreicher | 7 | 8 | Both of his splits were there, but buried in a wall of text. |
| Yo Talks | 6 | 8 | No isometrics apart from planks, hangs and skills. |
| Clark Kent | 7 | 9 | The infinity splits were there, but you could not see the rotation. |

- [x] 16. Weekly sets: Low, Medium or High in setup.
- [x] 17. One rep range for every weighted lift, in the Split tab.
- [x] 18. A line about effort before the first workout.
- [x] 19. Isometric curl, lateral raise, push-up and split squat, timed in seconds.
- [x] 20. Holds in rep-based groups asked for "8 to 12 seconds". Now 10 to 30.
- [ ] 21. Logging how close each set was to failure. Left out for now: it adds a tap to every set.

## Round 6: the weakest points

- [x] 22. (High) The rest timer only worked with the app open. It is now a phone notification, so it also buzzes with the screen off. The rest time can be changed from the workout.
- [x] 23. (High) One broken screen closed the whole app. Each screen now fails alone, with a way back and a backup button.
- [x] 24. (High) The log is on one phone and nothing said so after setup. After 10 workouts or runs without a copy, the Log offers a backup.
- [x] 25. (High) Runs had to be typed in. They can be recorded with GPS, with a map, pace, splits, pause and a GPX file.
- [x] 26. Five years of workouts (1,040 sessions, 1 MB): loading 31 ms, a typed key 0.3 ms, finishing 10 ms. Nothing to fix.

Round 7, the run recorder itself:

- [x] 27. A stale first reading at the start or after a pause blocked the readings after it.
- [x] 28. A phone clock ahead of GPS time threw away the start of the run.
- [x] 29. "Delete all data" left a run recording in the background.
- [ ] 30. (Needs the phone) Some phones stop recording to save battery. The run then waits on pause and loses nothing before that.
- [ ] 31. (Before a Play Store release) `USE_EXACT_ALARM` is meant for alarm and timer apps, and Google may ask why. Without it the rest buzz can come late.

Round 8, training logic, half a year simulated:

- [x] 32. (High) A lift done heavy one day and light another filled the light day with the heavy weight. Each rep range now has its own last time, and a new range starts from a careful estimate.
- [x] 33. (High) Missing the minimum reps kept saying "keep the load" for ever. After two misses in a row it suggests about 7% less.

Round 9, imports, 20 real formats:

- [x] 34. (High) Workouts shared from Strong and Hevy ("Set 1: 80 kg x 8") came in with wrong sets, reps and names.
- [x] 35. (High) Tables from a spreadsheet or chat lost their sets, and "### Lower A" was read as a back extension.
- [x] 36. "3 x max" dropped the lift, "3 x 1:00" was 1 second, "8/10/12" lost its range, warm-up sets were counted.
- [x] 37. A history file with months in French, Spanish, German, Italian or Portuguese was refused. Accents were cut from names.

Round 10, random tapping (`test/monkey.mjs`), small and dark screens:

- [x] 38. Save was cut off next to body weight on a 320 wide screen in the browser.
- [x] 39. Day names in the Split tab broke into one word per line on small phones.
- [x] 40. Long run times ran into the pace.

Round 11, sync and backups:

- [x] 41. (High) Deleting a run on one phone left its map, with the owner's home on it, on the other.
- [x] 42. Restoring a backup was followed by a reminder to make one.
- [ ] 43. Lift names in other languages are not matched. They are shown to pick by hand.

Round 12, the ideas for the stats page, before building them:

- [x] 44. Bronze, silver and gold for organs: dropped. Every app has them. The body itself changes instead.
- [x] 45. One huge session must not grow a muscle. Growth counts weeks with at least 3 sets.
- [x] 46. (High) Food must never reward eating less. Only days near your own target count, far under is a miss, and targets under 1,200 kcal are refused.
- [x] 47. A bad week must not punish. Only the glow fades quickly. Animals and bandanas are kept for good.
- [x] 48. Seven tabs do not fit a phone. Food and sleep share one, and each part can be switched off.

Round 13, looking at it:

- [x] 49. (High) The model's own face was frightening, then the smooth head looked like an alien. Now it is a cat, dog, seal, black bear, brown bear or polar bear, by all parts in use together.
- [x] 50. Neck muscles were hidden by the fur, and poked through a grey sheet in patches.
- [x] 51. A banana was first offered as a mashed cup, almost double. Medium sizes come first now.
- [x] 52. Portions such as ".5 breast, bone and skin removed (yield from..." are written properly.
- [x] 53. Tapping a part on a small phone left the body off the screen.
- [x] 54. A day of quick entries showed 34 lines of "no data".
- [x] 55. Short barcodes on small American packs could not be read.
- [x] 56. The camera moved in slower on slow phones.
- [ ] 57. (Needs the phone) Barcode camera, offline map, speed of the 3D body.
- [ ] 58. Hills in 3D are not possible with the phone map library. Buildings and a tilted view are.

## Round 14: a code reviewer and three testers

- [x] 59. New: animals in the order cat, dog, seal, black bear, brown bear, polar bear. Nine dances and six poses with real joints instead of one stiff pose.
- [x] 60. (High) A tiny diet earned full marks when the calorie box was empty. No day under 1,200 kcal counts now, and protein, carbs and fat that add up to less are refused.
- [x] 61. (High) Changing a target rewrote the past. Every day and night is judged by the target it had.
- [x] 62. (High) Losing GPS or its permission during a run looked like standing still. It says so now.
- [x] 63. (High) A half-built split was lost on Back or a restart. It is kept until it is saved.
- [x] 64. (High) Correcting a mistyped weight left the wrong one in the later sets.
- [x] 65. (High) Imports took 31 February and the year 2062.
- [x] 66. (High) Backups with only food or sleep were refused, and restoring said nothing about them.
- [x] 67. Opening You prepared the whole body again every time. It is done once now.
- [x] 68. Warm-ups alone no longer finish a planned day. A drop set can no longer hang on a warm-up. A swap keeps a rep range set by hand.
- [x] 69. The greyed-out tick says what is missing. Unticking a mistake puts the rest clock back.
- [x] 70. Saving the split in use updates the plan too.
- [x] 71. Running cannot be switched off during a run. More than 100 runs can be seen. A pace nobody can run is asked about.
- [x] 72. A nap is not "last night". 1,234 kcal stays 1,234. A saved meal does not hide missing vitamin data.
- [x] 73. Deleting everything, or signing out with it, also deletes saved maps, half-typed runs and the map setting.
- [x] 74. The account page names food and sleep before asking for consent.
- [x] 75. Switching parts off brought the next animal sooner. One part alone ends at seal now, two at brown bear.
- [ ] 76. (Left as it is) Importing the same file again skips workouts already in the log. The import page says so before the first time.
- [x] 77. The offer to keep a changed day waits on the Lift page when the app closes before it is answered.
- [ ] 78. (Needs the phone) Very large system text on the Food and You pages, GPS loss, the rest buzz.

## Round 15: a cheap, slow phone

Measured on a computer: the app's code without the fast compiler phones lack, with three years of logs, and every screen in Chrome at a sixth of its speed. Not yet confirmed on a real cheap phone.

- [x] 79. (High) The Android app only held 64-bit parts, so many cheap phones could not install it. It holds both kinds now.
- [x] 80. (High) Opening the app checked every old set again, 1.8 seconds with three years of logs. Checked logs carry a seal and open in under 0.1.
- [x] 81. (High) The 3D body was put together on the phone, over 5 seconds. It is prepared beforehand now and takes under 0.1.
- [x] 82. The 3D body asked for 177 drawing orders a picture, 343 with the lungs. Now 5 and 6, with less than half the triangles.
- [x] 83. The 3D body watches its own speed. On a slow phone it lowers sharpness, then the number of pictures, and at last keeps to still poses.
- [x] 84. Every letter typed in the exercise search redrew the whole list. The letters come first now and the list follows.
- [x] 85. Typing a weight redrew every set and hidden tabs with it. Only the set you touch is drawn.
- [x] 86. Saving a meal wrote all meals ever eaten. Old ones have their own place now and are left alone.
- [x] 87. The 7,448 foods were read in one go. They are read in small bites, so the screen keeps answering.
- [x] 88. Opening the exercise list drew everything at once and froze for half a second at a sixth of the speed. It opens first and fills in after, 0.13 to 0.19 seconds.
- [x] 89. Starting a workout draws the first lift, then the others one by one. The You page shows the numbers before the 3D body.
- [ ] 90. (Needs the phone) The 3D body, the map and the screenshot reader on a real phone with 2 GB of memory.
