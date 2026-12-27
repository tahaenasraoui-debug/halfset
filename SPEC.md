# Halfset spec

One log for lifting, calisthenics, running, food and sleep, that works without a connection. It counts weekly volume properly (a pulldown is half a biceps set), and it moves that volume to a different split without changing it.

The first two parts below were decided before anything was built. Where a decision changed later, the row says so. What testing changed is in [GRILL.md](GRILL.md).

## Ten grill rounds

| # | Hard question | Decision |
|---|---|---|
| 1 | Who is this not for? | Beginners who want coaching or streaks, and people who want a science lecture. No feed, badges, RIR forms or readiness scores. |
| 2 | What counts as a set? | A completed working set. Warm-ups count 0. Direct muscle 1, indirect 0.5. Any credit can be edited per exercise in 0.25 steps, because 0.5 is a convention and not a measurement. |
| 3 | Does flat bench give "chest" 1.5 sets if two chest regions are worked? | No. A group takes the highest credit of its regions, so one set never adds more than 1 to a group. Regions stay visible underneath. |
| 4 | What is a "week" on an every-other-day split? | Plan volume = sets in the rotation x 7 / rotation length. Done volume = rolling last 7 days. No Monday reset. |
| 5 | What does "same volume, different split" mean when sets are whole numbers? | Match weekly sets per muscle as closely as whole sets allow, never silently drop a lift, show before/after per muscle with the leftover difference. |
| 6 | Does switching back and forth drift? | No. The original weekly targets stay with the plan until it is edited, so A > B > A starts from the same numbers. |
| 7 | What if they miss a day? | The rotation is a queue. The next session waits. Nothing is marked failed. |
| 8 | How do lifting, calisthenics and running share one app? | One set record with a kind: weight, bodyweight plus or minus load, or hold. Runs are separate and never add fake quad sets. |
| 9 | What costs money? | Nothing. Every split and feature is free, with no ads. Tips are optional and unlock nothing. Locking splits put a wall in front of the one thing the app is for. |
| 10 | What could hurt someone or get us in trouble? | One plain safety note, everything stored on the phone, full export and delete, anatomy credits, no coach's name used as an endorsement. |

## Terms I had to interpret

- "Infinity": a rolling rotation that ignores the calendar week and repeats forever.
- "2.5": every muscle trained 2.5 times a week (anterior/posterior alternating over five sessions a week, 14-day rotation).

## Fifty more grill rounds

Asked and answered before building the second round of features.

| # | Hard question | Decision |
|---|---|---|
| 11 | Who loses if we say "same volume" and it is not? | The lifter who trusts it. So it is a hard rule now: no muscle moves by more than 1 set a week on any switch. Tests run every ready-made split and 250 random home-made ones. |
| 12 | What if whole sets cannot hit that in one rotation? | The rotation is written out twice or more, up to 28 days, so the odd sets alternate between rounds. |
| 13 | Is 1 set measured per lift or per muscle? | Per muscle. Lifts may trade a set with each other. The muscle does not care which row it came from. |
| 14 | What if a home-made split has no leg day? | Leg lifts are still placed, on the day with the most room, and the screen says how many had no matching day. Dropping them silently would be a lie. |
| 15 | Are letters like U and L enough to build a split? | No. A day can be any set of muscles with any name. |
| 16 | How many home-made splits can be saved? | 20, free. Charging for your own idea would be cheap. |
| 17 | 48 ready-made splits: is that bloat? | It is if it is one flat list. They are grouped by days in the gym per week. |
| 18 | Does custom building weaken the offer? | There is nothing to sell, so no. |
| 19 | What did rivals get right on logging? | Last time's numbers in every row, so a planned set is one tap. Kept, and a line with last time and the best set is added. |
| 20 | What is the most common complaint about rivals? | Too many taps. Nothing new may add a tap to logging a set. Extras live behind the More button of a lift. |
| 21 | Supersets? | Yes. One toggle joins a lift to the next one. The rest clock starts after the last lift of the pair. |
| 22 | Drop sets and other intensifiers? | Three: drop set, rest-pause, stretched partials. Each is part of the set before it, so it adds 0 to volume. Counting it as 1 would inflate the one number the app is about. More types would turn a tap into a menu. |
| 23 | RPE or RIR? | Still no. The effort finding is that closer to failure grows more muscle. A form on every set does not change that. |
| 24 | Rest timer? | A clock, plus an optional buzz at 1 to 5 minutes. Off by default. The studies found a small benefit past 60 seconds and little past 90. |
| 25 | Does the buzz work with the phone locked? | Yes, since round 6 of testing. It is a phone notification, and the app asks for permission when you turn it on. |
| 26 | Plate maths? | Shown for barbell lifts only, per side, for the weight in the next open set. |
| 27 | Warm-ups? | One button adds up to three ramp sets, marked W, counting 0. |
| 28 | Records? | Named on the summary after a workout, once. No confetti, no badges. |
| 29 | Charts? | One line per lift: estimated 1RM or best reps per session. Body weight gets the same line. |
| 30 | Moving from Strong or Hevy? | CSV import. Names are matched, unclear ones are listed for the user to choose, and skipped ones are counted out loud. |
| 31 | What if someone imports the same file twice? | Workouts already there are recognised by start time and skipped. |
| 32 | Can a split be shared? | Yes, as plain text. The import screen reads the same text back, so no server or link is needed. |
| 33 | Deload? | Optional lighter week: half the sets for one rotation. Not automatic. A full week off showed no growth benefit, so the app does not push it. |
| 34 | What does the per-session note say? | Past about 11 sets for a muscle in one session, extra ones seem to add little. A note, never a block. |
| 35 | Do studies belong in the app? | On one screen, in plain words with links. Not sprinkled over the logger. |
| 36 | Name the creators whose ideas shaped the splits? | No. The ideas are public: few hard sets, high frequency, front and back days. Names would imply that someone backs the app. |
| 37 | What about running? | Kept apart. The combined evidence shows no loss of size or strength from adding it, so no warning is shown. |
| 38 | Why have an account at all? | A lost phone is the only reason. It is optional and everything works without it. |
| 39 | What does the server know? | Email, password hash, encrypted training data, and which devices are signed in. No analytics. |
| 40 | End-to-end encryption? | No. A forgotten password would then destroy the backup, which is the one thing people want it for. Data is encrypted on the server with a key kept outside the database, and the app says that instead of claiming more. |
| 41 | Password rules? | At least 15 characters, up to 256, any characters, no forced symbols, common ones refused. That is the OWASP length when there is no second factor. |
| 42 | Hashing? | Argon2id, 19 MiB, 2 passes, which is an OWASP setting. Hashing runs off the main thread with a queue limit so logins cannot exhaust memory. |
| 43 | Can someone find out who has an account? | Not from sign-up, sign-in or reset. Same answer and the same work either way. The email itself tells the owner. |
| 44 | Password guessing? | Delay grows per account and per address. A reset by email always gets the owner back in. |
| 45 | Reset codes? | 10 digits, stored hashed, 15 minutes, single use, 5 tries. A reset signs out every device and does not sign you in. |
| 46 | Where is the sign-in key kept? | iPhone Keychain or Android Keystore. In a browser only in memory. |
| 47 | Two phones edited offline? | Workouts, runs and weigh-ins merge one by one. The newest change wins per item. Deletes are remembered so they do not come back. |
| 48 | Two phones changed the split? | The newest split wins. The other phone's workouts still arrive. |
| 49 | What if the server is down? | Nothing changes on the phone. Sync says when it last worked. |
| 50 | Leaving? | Delete the account in the app or on a web page without the app. Both stores ask for this. Data on the phone stays unless you delete it too. |
| 51 | What if this page of features scares a new user? | First screen stays two choices and a button. |
| 52 | Which screens looked generated? | Those with a sentence explaining each heading. Copy was cut to what someone needs in order to act. |
| 53 | Dark mode at the gym? | Follows the phone. Checked at the same sizes as light. |
| 54 | Big text and screen readers? | Rows wrap, controls keep 44 points, charts have a spoken summary. |
| 55 | Full storage? | Nothing is shown as saved unless it is. This also holds for merged data from sync. |
| 56 | Can a hostile backup, CSV or server reply break the app? | All three go through the same field-by-field check, with limits on size and count. |
| 57 | Who pays for the server? | The user of this repo. It is one small process with one file database. It is not deployed from here. |
| 58 | What would make a lawyer nervous? | Health-like data. Privacy text names what is kept, why, and how long. A lawyer still has to read it before launch. |
| 59 | What is still faked? | Nothing. Tips show only where a real link exists. |
| 60 | What is not proven? | Most of it on real phones. An Android phone has confirmed the install, the Volume tab and the screenshot import. The rest is tested in Chrome and by unit tests. |

## What came after

| Question | Decision |
|---|---|
| Does the app suggest anything? | Yes, one thing at a time, from the person's own log and with the reason: a lighter week, or a few sets more or less for a muscle. It waits for a month of steady training, changes nothing without a yes, and can be undone. |
| Does it write a program? | Yes, on request. It asks for equipment, days, time, sets, muscles that come first and muscles to leave out, and shows the week before it is accepted. |
| What if food tracking hurts someone? | Eating less never earns anything. Only days near your own target count, days under 1,200 kcal do not, and lower targets are refused. |
| Medals, streaks, levels? | None. Your training is an animal, from cat to polar bear. A bad week takes nothing away but the glow. |
| What asks the internet? | The street map, a barcode, a search for packaged foods, and an account if you make one. Each of them only when it is used. |
| How does an iPhone get it today? | Through the browser version, which can go on the home screen and opens without a connection. An iPhone app needs a paid Apple developer account. |

## Not in version 1

- Animated exercise demos. The 3D man has joints and dances, but he does not act out each lift. He shows which muscles work, next to written cues.
- Offline maps in the browser version. The phone app has them.
- How close each set was to failure. It would add a tap to every set.
- Hills in 3D. The phone map library cannot draw them.
- Following other people, feeds, comments.
