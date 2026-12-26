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
