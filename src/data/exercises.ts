import { PATTERNS, type Credits, type Pattern, type PatternId } from './patterns';
import type { Muscle } from './muscles';

export type Equip = 'Barbell' | 'Dumbbell' | 'Machine' | 'Cable' | 'Smith' | 'Bodyweight' | 'Band' | 'Kettlebell' | 'Other';
/** load: external weight. body: bodyweight plus added load. assist: bodyweight minus help. hold: seconds. */
export type Kind = 'load' | 'body' | 'assist' | 'hold';
export interface Exercise { id: string; name: string; pattern: PatternId; equip: Equip; kind: Kind; cue: string; aka: string[]; credits: Credits; custom?: boolean }

const EQ: Record<string, Equip> = { bb: 'Barbell', db: 'Dumbbell', mc: 'Machine', cb: 'Cable', sm: 'Smith', bw: 'Bodyweight', bd: 'Band', kb: 'Kettlebell', ot: 'Other' };
const KIND: Record<string, Kind> = { b: 'body', a: 'assist', h: 'hold' };

// Name | equipment | cue | other names | flags: b/a/h = kind, muscle=credit overrides the pattern
const RAW = `
@press
Barbell bench press|bb|Touch the lower chest and press slightly back toward the face.|bench press, flat bench, bb bench, bench
Dumbbell bench press|db|Let the dumbbells travel deeper than a bar would allow.|db bench, flat db press, dumbbell press
Machine chest press|mc|Set the seat so the handles line up with mid chest.|chest press, seated chest press, hammer strength chest press, plate loaded chest press
Smith bench press|sm|Set the bench so the bar lands on the lower chest.|smith machine bench press, smith flat press
Cable press|cb|Step forward for constant tension and bring the hands together.|cable chest press, standing cable press
Decline bench press|bb|Bar to the bottom of the chest, short and strong range.|decline press|chest_up=0
Paused bench press|bb|Hold the bar still on the chest for a full second.|pause bench
Floor press|bb|Triceps touch the floor softly before each press.||tri_lat=1
Neutral-grip dumbbell press|db|Palms face each other and elbows stay closer in.|neutral grip press
Push-up|bw|Body in one line, chest to the floor.|pushup, push up, press up|b
Isometric push-up|bw|Stop near the floor and push hard without rising.|iso push up, push up hold|h
Deficit push-up|bw|Hands on blocks so the chest drops below them.|deep push up|b
Ring push-up|bw|Turn the rings out at the top.|rings pushup|b
Archer push-up|bw|Shift over one arm while the other stays straight.||b
One-arm push-up|bw|Feet wide, shoulders square to the floor.|one arm pushup|b
Pseudo planche push-up|bw|Hands by the waist, lean forward the whole set.|pppu|b chest_up=1 fdelt=1
Larsen press|bb|Bench with the legs straight and off the floor.|legs up bench
Spoto press|bb|Stop just above the chest and hold.|
Pin press|bb|Press from pins set at your sticking point.|dead bench
Hex press|db|Squeeze the dumbbells together the whole rep.|squeeze press
Svend press|ot|Squeeze a plate and press it out.|plate press
@incline
Incline barbell press|bb|Bar touches just under the collarbones.|incline bench press, incline bench, incline bb press
Incline dumbbell press|db|Elbows slightly tucked, deep stretch.|incline db press, incline db bench
Incline machine press|mc|Handles start level with the upper chest.|incline chest press machine, hammer strength incline
Incline Smith press|sm|Bench at 30 degrees, bar path straight to the upper chest.|smith incline press, incline smith machine press, smith incline bench
Low-incline dumbbell press|db|One notch above flat. Hits both chest regions hard.|low incline press|chest_mid=1
Reverse-grip bench press|bb|Palms toward the face, elbows tucked, use a spotter.|reverse grip bench
Landmine press|bb|Lean into the bar and press up and in.|landmine chest press
Decline push-up|bw|Feet up on a bench, chest to the floor.|feet elevated push up|b
@dip
Chest dip|bw|Lean forward and let the elbows bend past 90 degrees.|dips, dip, parallel bar dip, weighted dip, bar dip|b
Machine dip|mc|Drive the handles down without shrugging.|seated dip, dip machine
Assisted dip|mc|Lower the help over time.|assisted dips machine|a
Ring dip|bw|Rings close to the body, turn out at the top.|rings dip|b
Straight-bar dip|bw|Lean over the bar and keep it touching the hips.|bar dips straight|b
Bench dip|bw|Hands on the bench, stay close to it.||b chest_mid=.5
Russian dip|bw|Drop to the forearms at the bottom, then lean forward and press.||b
Korean dip|bw|Bar behind you, lower slowly, stop if the shoulder hurts.||b chest_mid=.5 fdelt=1
@fly
Pec deck|mc|Elbows level with mid chest and hug around a barrel.|machine fly, pec fly, chest fly machine, butterfly, pec dec, machine chest fly, chest fly
Cable fly|cb|Handles at chest height and hands meet in front.|cable crossover, cable chest fly, mid cable fly
High-to-low cable fly|cb|Hands finish in front of the hips.|high to low fly, decline cable fly|chest_up=0
Dumbbell fly|db|Lower to a deep stretch with soft elbows.|db fly, flat fly
Single-arm cable fly|cb|Let the hand cross the midline.|one arm cable fly
Ring fly|bw|Start kneeling. Elbows soft, body rigid.|rings fly|b
@flyup
Low-to-high cable fly|cb|Scoop up and in to eye level.|low to high fly, incline cable fly, low cable fly
Incline dumbbell fly|db|Bench at 30 degrees, deep stretch.|incline db fly
Incline cable fly on bench|cb|Bench between low pulleys, hands meet over the upper chest.|bench incline cable fly
@ohp
Overhead press|bb|Head moves back, then through once the bar passes.|ohp, military press, standing shoulder press, barbell shoulder press, strict press
Seated dumbbell press|db|Bench one notch back from upright.|dumbbell shoulder press, db shoulder press, seated db press, db ohp
Machine shoulder press|mc|Handles start at ear height.|shoulder press machine, shoulder press, hammer strength shoulder press
Smith shoulder press|sm|Bar comes down in front of the face to the chin.|smith ohp, smith machine shoulder press, smith overhead press
Arnold press|db|Rotate as you press, no pause in the middle.|
Push press|bb|Short dip, strong leg drive, slow lower.|
Behind-the-neck press|bb|Start light, stop at ear height, and quit if the shoulder or neck hurts.|btn press|sdelt=1
Single-arm landmine press|bb|Half kneeling, press up and forward.|half kneeling landmine press
Kettlebell press|kb|Bell rests on the forearm and the wrist stays straight.|kb press
Pike push-up|bw|Hips high, head travels in front of the hands.|pike pushup|b
Elevated pike push-up|bw|Feet on a box so more weight goes through the hands.|feet elevated pike push up|b
Z press|bb|Sit on the floor, legs out, no lean.|
Viking press|mc|Neutral handles, press up and forward.|
@lateral
Dumbbell lateral raise|db|Raise to shoulder height, lower for two seconds.|lateral raise, side raise, db lateral, lat raise, side lateral raise
Cable lateral raise|cb|Cable at hand height for load in the stretch.|single arm cable lateral raise, cable side raise
Isometric lateral raise|ot|Push the back of the hand into a wall or strap, elbow nearly straight.|iso lateral raise, wall lateral raise|h
Cuffed cable lateral raise|cb|Cuff on the wrist so grip never limits you.|cuff lateral raise, cable cuff lateral
Machine lateral raise|mc|Push through the elbows, not the hands.|lateral raise machine
Lean-away lateral raise|db|Hold a post and lean so the start is loaded.|leaning lateral raise
Lying lateral raise|db|On your side on an incline bench, start from the hip.|incline lateral raise
Seated lateral raise|db|No leg drive to cheat with.|seated db lateral raise
Upright row|bb|Wide grip, elbows lead, stop at chest height.|wide grip upright row, cable upright row|uptrap=.5 biceps=.5
Smith upright row|sm|Wide grip and lead with the elbows.|smith machine upright row|uptrap=.5 biceps=.5
Lu raise|db|Raise all the way overhead with light weights.||uptrap=.5
@fraise
Cable front raise|cb|Cable between the legs, arm just above parallel.|front raise cable
Dumbbell front raise|db|Thumb slightly up, no swing.|front raise, plate front raise
@rdelt
Reverse pec deck|mc|Handles just below shoulder height, arms almost straight.|rear delt fly, reverse fly machine, rear delt machine, reverse pec dec
Cable rear delt fly|cb|Cross the cables and pull out, not back.|reverse cable fly, cable reverse fly, rear delt cable fly
Single-arm cable rear delt extension|cb|Pull down and out from across the body.|rear delt cable extension
Dumbbell rear delt fly|db|Chest on an incline bench, sweep wide.|bent over reverse fly, bent over raise, rear delt raise, db reverse fly
Rear delt row|db|Elbows at 90 degrees from the body, stop at the torso.||biceps=.5 brachialis=.5
Face pull|cb|Pull to the forehead with the hands apart.|facepull, rope face pull|cuff=.5
Band pull-apart|bd|Arms straight, band to the chest.|band pullapart
Powell raise|db|On your side on an incline bench, sweep up from the floor.|
@pullw
Lat pulldown|cb|Hands just wider than the shoulders, elbows to the ribs.|pulldown, wide grip lat pulldown, cable pulldown, lat pull down, wide pulldown, front pulldown, lat pulldown cable
Machine pulldown|mc|Seat low enough to get a full stretch.|hammer strength pulldown, plate loaded pulldown, iso lateral pulldown
Pull-up|bw|Full hang, chin over the bar.|pullup, pull up, pullups, weighted pull up, wide grip pull up, overhand pull up|b
Assisted pull-up|mc|Lower the help over time.|assisted pullup machine|a
Band-assisted pull-up|bd|Same full range as an unassisted rep.|banded pull up|a
Archer pull-up|bw|Pull to one hand while the other arm stays long.||b
Typewriter pull-up|bw|Hold the top and travel side to side.||b
Ring pull-up|bw|Let the rings rotate as they want to.|rings pullup|b
Negative pull-up|bw|Jump up, lower for five seconds.|pull up negative, eccentric pull up|b
Behind-the-neck pulldown|cb|Pull to ear height only, never into the neck. Quit if it hurts.|btn pulldown
High pull-up|bw|Pull the bar to the lower chest.|chest to bar pull up, explosive pull up|b
L-sit pull-up|bw|Legs level the whole set.||b abs=.5 hipflex=.5
@pulln
Close-grip pulldown|cb|Elbows in front, pull to the upper chest.|close grip lat pulldown, v bar pulldown, narrow pulldown
Neutral-grip pulldown|cb|Palms face each other, shoulder width.|neutral grip lat pulldown, mag grip pulldown
Reverse-grip pulldown|cb|Palms toward you, elbows tight.|underhand pulldown, supinated pulldown, underhand lat pulldown|biceps=1
Single-arm pulldown|cb|Reach high, then elbow to the hip.|one arm lat pulldown, single arm lat pulldown, unilateral pulldown, half kneeling pulldown
Chin-up|bw|Palms toward you, full hang every rep.|chinup, chin up, chinups, weighted chin up, underhand pull up|b biceps=1
Neutral-grip pull-up|bw|Palms face each other, chest to the handles.|neutral pull up, hammer grip pull up|b
Assisted chin-up|mc|Lower the help over time.||a biceps=1
One-arm chin-up progression|bw|Free hand on the wrist, towel or strap.|one arm chin up, one arm pull up, oap|b biceps=1
@pullover
Cable pullover|cb|Hinge slightly and sweep the bar to the thighs.|straight arm pulldown, straight arm lat pulldown, rope pullover, lat prayer
Machine pullover|mc|Drive with the elbows, not the hands.|nautilus pullover, pullover machine
Dumbbell pullover|db|Lie along the bench and stop when the ribs want to lift.|db pullover|chest_mid=.5
Single-arm cable pullover|cb|Elbow travels from overhead to the hip.|one arm pullover
@roww
Chest-supported row|mc|Chest stays glued to the pad, elbows out.|machine row, chest supported machine row, seated machine row, upper back row, hammer strength row, iso lateral row
T-bar row|bb|Chest-supported if you have it, elbows at 45 to 60 degrees.|t bar, tbar row, landmine row, chest supported t bar row
Wide-grip cable row|cb|Wide bar, pull to the lower chest.|wide grip seated row, cable row wide, seated row wide
Barbell row|bb|Torso stays put, bar to the lower ribs.|bent over row, bb row, bent over barbell row|erectors=.5
Pendlay row|bb|Bar starts dead on the floor each rep.||erectors=.5
Incline dumbbell row|db|Chest on the bench, elbows flared.|chest supported dumbbell row, chest supported db row, incline db row
Seal row|bb|Lie flat on a high bench, pull the bar to it.|
Smith row|sm|Hinge and hold. The bar path is fixed.|smith machine row|erectors=.5
Meadows row|bb|Staggered stance and overhand grip on the bar end.|
Inverted row|bw|Body straight, chest to the bar.|australian pull up, bodyweight row, ring row, horizontal pull up|b
Helms row|db|Lean the chest on a bench, elbows at 45 degrees.|
Gorilla row|kb|Two bells on the floor, row one and push into the other.|
@rowl
Seated cable row|cb|Close grip, elbows past the torso, no swing.|cable row, seated row, close grip cable row, low row, v bar row
Single-arm cable row|cb|Reach forward, then elbow to the hip.|one arm cable row, single arm lat row
Dumbbell row|db|Hand and knee supported, pull to the hip.|one arm dumbbell row, single arm db row, db row, one arm row
Single-arm machine row|mc|Handle low, elbow tight to the side.|low row machine, iso lateral low row, neutral grip row
Underhand barbell row|bb|Palms up, bar to the hips.|yates row, reverse grip row|erectors=.5 biceps=1
Tucked front lever row|bw|Hold the tuck level while you row.|front lever row|b abs=.5
Kroc row|db|Heavy, straps on, last reps can be ugly.||fflex=.5
@kelso
Kelso shrug|mc|On a chest-supported row, squeeze the blades and let them spread.|chest supported shrug, horizontal shrug, kelso, machine kelso shrug
Dumbbell Kelso shrug|db|Face down on an incline bench, arms hanging.|incline dumbbell shrug, db kelso shrug, prone shrug
Cable Kelso shrug|cb|Seated row setup, arms stay straight.|cable scapular retraction, seated cable shrug, cable kelso
Bench Kelso shrug|bb|Barbell under a high bench, seal row setup.|seal shrug, barbell kelso shrug
Scapular row|bw|Hang under a bar and squeeze without bending the arms.|inverted scap row|b
@shrug
Barbell shrug|bb|Hold the top for a count.|shrug, bb shrug
Dumbbell shrug|db|Arms hang at the sides.|db shrug
Smith shrug|sm|Lean forward slightly.|smith machine shrug
Trap-bar shrug|bb|Neutral grip, heavy, stay tall.|hex bar shrug
Machine shrug|mc|Calf or shrug machine. Load without grip limits.|calf machine shrug|fflex=0
Cable shrug|cb|Cables low and slightly out to the sides.|
Overhead shrug|bb|Arms locked overhead, push up with the blades.||fflex=0 serratus=.5
Handstand shrug|bw|Against a wall, push tall with straight arms.||b fflex=0 serratus=.5
@lowtrap
Incline Y raise|db|Chest on an incline bench, thumbs up.|y raise, prone y raise, db y raise
Cable Y raise|cb|Cross low cables and raise into a Y.|
Scapular pull-up|bw|Hang and pull the shoulder blades down, elbows straight.|scap pull up, scapular pulls|b rdelt=0 lats=.5
Straight-arm depression|cb|Straight arms, press the shoulders down.|scapular depression|rdelt=0 lats=.5
Trap-3 raise|db|One arm on a bench, raise in line with the lower trap.|trap 3 raise
@curl
Barbell curl|bb|Elbows by the ribs, no hip drive.|bicep curl, biceps curl, standing curl, bb curl
EZ-bar curl|bb|Angled grip if the straight bar bothers the wrists.|ez curl, ez bar biceps curl
Dumbbell curl|db|Turn the palm up as you lift.|db curl, alternating curl, supinating curl, dumbbell bicep curl
Incline dumbbell curl|db|Bench at 45 to 60 degrees, arms hang behind you.|incline curl, incline db curl
Preacher curl|bb|Armpits on the pad, stop just before lockout.|ez bar preacher curl, barbell preacher curl
Machine preacher curl|mc|Elbows in line with the pivot.|preacher curl machine, machine curl, bicep curl machine
Dumbbell preacher curl|db|One arm at a time, slow into the stretch.|single arm preacher curl, db preacher curl, one arm preacher curl
Cable curl|cb|Stand close so tension starts at the bottom.|cable bicep curl, straight bar cable curl
Bayesian curl|cb|Face away, arm behind the body.|behind the back cable curl, face away curl, bayesian cable curl
Spider curl|db|Chest on an incline bench, arms hang straight down.|
Concentration curl|db|Elbow against the inner thigh.|
Cable preacher curl|cb|Low pulley, pad under the arm.|
Drag curl|bb|Bar slides up the body as the elbows move back.|
High cable curl|cb|Arms out to the sides, curl toward the ears.|overhead cable curl, crucifix curl
Pelican curl|bw|On rings, lean away with the arms behind you.|ring pelican curl|b fdelt=.5
Ring curl|bw|Lean back, elbows high and fixed.|bodyweight curl, suspension curl|b
Band curl|bd|Stand on the band, keep the elbows still.|banded curl
Towel isometric curl|ot|Stand on a towel and curl it as hard as you can. Nothing moves.|isometric curl, iso curl, towel curl|h
Waiter curl|db|Hold one dumbbell by its top plate with flat palms.|
@hammer
Hammer curl|db|Thumbs up, across the body or straight.|dumbbell hammer curl, db hammer curl, cross body hammer curl
Rope hammer curl|cb|Low pulley, thumbs up the whole way.|cable hammer curl, rope curl
Preacher hammer curl|db|Neutral grip over the pad.|hammer preacher curl, machine hammer curl
Incline hammer curl|db|Arms hang behind the body, thumbs up.|
Meadows hammer curl|db|Elbow drifts forward as you cross the body.|
@revcurl
Reverse curl|bb|EZ bar is easier on the wrists.|reverse barbell curl, ez bar reverse curl, pronated curl
Cable reverse curl|cb|Low pulley, palms down.|reverse cable curl
Reverse preacher curl|bb|Palms down over the pad, light and strict.|pronated preacher curl
Dumbbell reverse curl|db|Palms down the whole rep.|
Zottman curl|db|Palms up on the way up, palms down on the way down.||biceps=1 brachiorad=.5
@supin
Dumbbell supination|db|Hold one end of a dumbbell and turn the palm up.|supination, forearm supination, supinations, supinator curl
Cable supination|cb|Strap or handle across the body, turn the palm up.|cable forearm supination, cuff supination
Hammer supination|ot|Hold a hammer or loaded pin and turn the palm up.|lever supination
Band supination|bd|Wrap the band around the hand and turn out.|
@pron
Dumbbell pronation|db|Hold one end of a dumbbell and turn the palm down.|pronation, forearm pronation, pronations
Cable pronation|cb|Strap over the thumb side, turn the palm down.|cable forearm pronation, strap pronation
Hammer pronation|ot|Hold a hammer or loaded pin and turn the palm down.|lever pronation
@wristf
Barbell wrist curl|bb|Forearms on a bench, let the bar roll down the fingers.|wrist curl, forearm curl, seated wrist curl
Cable wrist curl|cb|Low pulley, forearm on the bench.|
Behind-the-back wrist curl|bb|Bar behind the thighs, curl it up.|standing wrist curl
Dumbbell wrist curl|db|One arm at a time over the knee.|db wrist curl
@wriste
Reverse wrist curl|bb|Palms down, forearms supported.|wrist extension, barbell wrist extension
Dumbbell wrist extension|db|One arm over the knee, full range.|db wrist extension
Cable wrist extension|cb|Low pulley, slow on the way down.|
Wrist roller|ot|Roll up with the palms down.|forearm roller|fflex=.5
Radial deviation|db|Hold one end of a dumbbell and lift the thumb side.|hammer radial deviation|fflex=1
Finger extension|bd|Open the hand against a band.|finger extensor band
Ulnar deviation|db|Hold one end of a dumbbell and lift the little finger side.||fflex=1
@grip
Dead hang|bw|Full grip, shoulders active.|bar hang, passive hang|h lats=.5
Gripper|ot|Set the handle deep in the palm and close fully.|hand gripper, captains of crush
Finger curl|bb|Let the bar roll to the fingertips and close the hand.|barbell finger curl
Plate pinch|ot|Two plates, smooth side out.|pinch grip hold|h
Towel hang|bw|Hang from two towels.||h lats=.5
@triext
Cable pushdown|cb|Bar or rope, elbows by the ribs.|tricep pushdown, triceps pushdown, rope pushdown, tricep pressdown, triceps rope pushdown, tricep extension
Single-arm pushdown|cb|Cable lines up with the forearm.|one arm tricep pushdown, single arm tricep extension
Cross-body cable extension|cb|Cable from the opposite side, elbow fixed.|cross body tricep extension, crossover tricep extension
Cuffed triceps extension|cb|Cuff on the wrist, upper arm still.|cuff extension
Machine triceps extension|mc|Elbows in line with the pivot.|tricep extension machine, machine tricep extension
Dumbbell kickback|db|Upper arm level with the torso, full lockout.|tricep kickback, cable kickback triceps
Band triceps extension|bd|Anchor high, lock out hard.|banded tricep extension, band pushdown
Tate press|db|Elbows out, dumbbells lower to the chest.|
Rolling dumbbell extension|db|Roll back by the ears, then extend.|tate roll, pjr pullover
@trioh
Overhead cable extension|cb|Face away and extend forward and up.|overhead tricep extension, cable overhead triceps extension, rope overhead extension, overhead rope extension
Skullcrusher|bb|Lower behind the head to keep the long head stretched.|skull crusher, lying tricep extension, ez bar skullcrusher, lying triceps extension|tri_lat=1
Dumbbell skullcrusher|db|Neutral grip, elbows pointed up.|db skull crusher|tri_lat=1
Dumbbell overhead extension|db|Both hands under one dumbbell, deep bend.|seated overhead tricep extension, french press, db overhead extension
Single-arm overhead extension|db|Elbow points up and stays there.|one arm overhead extension
Katana extension|cb|Cable behind you, elbow high, extend across.|katana triceps extension
Bodyweight triceps extension|bw|Hands on a bar, lower the head under it.|bodyweight skull crusher, tiger bend triceps|b tri_lat=1
@tripress
JM press|bb|Lower toward the chin and stop with the forearms just past vertical.|jm press barbell
Smith JM press|sm|The fixed path makes this the easiest version to learn.|smith machine jm press
Close-grip bench press|bb|Hands shoulder width, elbows tucked.|cgbp, close grip bench|chest_mid=1
Close-grip Smith press|sm|Bar to the lower chest, elbows tucked.|smith close grip bench|chest_mid=1
Triceps dip|bw|Stay upright, elbows back.|tricep dip, upright dip|b chest_mid=.5
Diamond push-up|bw|Hands together under the chest.|close grip push up, diamond pushup|b chest_mid=1
@squat
Back squat|bb|Brace, sit between the hips and drive up.|squat, barbell squat, high bar squat, low bar squat, bb squat|erectors=.5
Front squat|bb|Elbows high, torso upright.||glute_max=.5 erectors=.5
Hack squat|mc|Feet mid platform, deep, back flat on the pad.|hack squat machine, machine hack squat
Pendulum squat|mc|Sit deep and let the machine keep you upright.|pendulum
Leg press|mc|Feet lower for quads. Hips stay on the seat.|45 degree leg press, sled leg press, machine leg press
Belt squat|mc|Load hangs from the hips so the back rests.|
Smith squat|sm|Feet slightly in front of the bar.|smith machine squat
V-squat|mc|Shoulders tight to the pads, full depth.|v squat machine, super squat
Goblet squat|db|Hold the weight at the chest, elbows inside the knees.|kb goblet squat
Heel-elevated squat|bb|Wedge under the heels, knees travel forward.|cyclist squat|glute_max=.5
Zercher squat|bb|Bar in the elbows, torso tall.||erectors=.5 upback=.5
Safety-bar squat|bb|Drive the upper back into the pad.|ssb squat|erectors=.5
Box squat|bb|Sit back, pause, stand without rocking.||erectors=.5
Bodyweight squat|bw|Full depth, slow lower.|air squat|b
Pause squat|bb|Hold the bottom for two seconds.||erectors=.5
Pin squat|bb|Start each rep from pins.||erectors=.5
Sled push|ot|Low handles, long hard steps.|prowler push
@lunge
Bulgarian split squat|db|Front foot far enough that the heel stays down.|bss, rear foot elevated split squat, split squat bulgarian
Isometric split squat|bw|Hold the bottom, front thigh level.|iso split squat, split squat hold, iso lunge|h
Smith split squat|sm|Balance is handled, so load the front leg hard.|smith bulgarian split squat, smith machine split squat, smith lunge
Walking lunge|db|Long steps, back knee just off the floor.|lunge, lunges, dumbbell lunge
Reverse lunge|db|Step back softly and drive through the front heel.|deficit reverse lunge
Split squat|db|Both feet planted, straight down and up.|
Single-leg leg press|mc|Hips square on the seat.|one leg leg press, unilateral leg press
Step-up|db|High box, no push from the floor leg.|step ups, high step up
Pistol squat|bw|Free leg out in front, sit all the way down.|pistol, one leg squat|b
Shrimp squat|bw|Hold the back foot, back knee to the floor.||b
Cossack squat|bw|Shift side to side, other leg straight.||b adductors=1
ATG split squat|bw|Front knee far over the toes, back leg long.|atg lunge|b
Front-foot-elevated split squat|db|Front foot on a plate for more depth.|ffess
Poliquin step-up|bw|Heel raised, slow lower, small step.|petersen step up, patrick step up|b glute_max=.5
Hip airplane|bw|Stand on one leg, open and close the hip.||b quads=0 glute_med=1
@legext
Leg extension|mc|Pause at the top, slow into the bend.|leg extensions, quad extension, knee extension, seated leg extension
Single-leg extension|mc|Match the weaker leg.|unilateral leg extension, one leg extension
Cable leg extension|cb|Ankle cuff, cable behind you.|
Spanish squat|bd|Strap behind the knees, torso upright, sit back.||rf=0
Sissy squat|bw|Knees forward, hips stay open.||b
Reverse Nordic|bw|Kneel and lean back in one line from knee to shoulder.|reverse nordic curl|b
Backward sled drag|ot|Lean back and step through the toes.|sled drag, reverse sled drag
@hinge
Stiff-leg deadlift|bb|Soft knees, bar over mid foot, hips back.|sldl, stiff legged deadlift, straight leg deadlift, barbell sldl
Romanian deadlift|bb|Bar slides down the thighs until the hips stop moving back.|rdl, barbell rdl, romanian dl
Dumbbell Romanian deadlift|db|Dumbbells close to the legs.|db rdl, dumbbell rdl, dumbbell sldl
Smith Romanian deadlift|sm|Stand slightly behind the bar.|smith rdl, smith machine rdl, smith sldl
Single-leg Romanian deadlift|db|Hips square, back leg long.|single leg rdl, one leg rdl|glute_med=.5
Good morning|bb|Bar low on the back, light to start.||erectors=1
Cable pull-through|cb|Rope between the legs, hips back.|pull through|erectors=0
Kettlebell swing|kb|Snap the hips, arms only guide the bell.|kb swing
B-stance Romanian deadlift|db|Back foot is only a kickstand.|b stance rdl, kickstand rdl
@legcurl
Seated leg curl|mc|Lean forward to stretch the hamstrings more.|leg curl, hamstring curl, seated hamstring curl
Lying leg curl|mc|Hips down, toes relaxed.|prone leg curl, laying leg curl
Single-leg curl|mc|Match the weaker leg.|unilateral leg curl, standing leg curl, one leg curl
Cable leg curl|cb|Ankle cuff, thigh stays still.|
Nordic curl|bw|Lower as slowly as you can with the hips open.|nordic hamstring curl, nordics, natural ham curl|b
Glute-ham raise|bw|Straighten the hips, then pull with the hamstrings.|ghr, glute ham raise|b glute_max=.5
Sliding leg curl|bw|Heels on sliders, hips stay high.|slider leg curl, swiss ball leg curl|b glute_max=.5
@thrust
Barbell hip thrust|bb|Bar on a pad, chin tucked, pause at the top.|hip thrust, bb hip thrust
Machine hip thrust|mc|Feet so the shins are vertical at the top.|hip thrust machine, glute drive
Smith hip thrust|sm|Bench behind you, same foot position every set.|smith machine hip thrust
Glute bridge|bb|Shoulders on the floor, short and hard.|barbell glute bridge
Kas glute bridge|bb|Short range at the top of a hip thrust, slow.|kas bridge
Single-leg hip thrust|bw|Hips level the whole time.|one leg hip thrust|b glute_med=.5
@kick
Cable glute kickback|cb|Cuff on the ankle, slight forward lean.|glute kickback, cable kickback, kickback
Machine glute kickback|mc|Drive through the heel.|glute kickback machine
45-degree hip extension|ot|Upper back rounded, pull with the glutes and hamstrings.|45s, 45 degree back extension, 45 degree hyper, hyperextension, hyperextensions, banded 45s, 45 degree hyperextension|hams=1 erectors=.5
Reverse hyper|mc|Swing up under control and pause.|reverse hyperextension|hams=.5 erectors=.5
Frog pump|bw|Soles together, knees out, short reps.||b
@abduct
Hip abduction machine|mc|Lean forward to load the glutes more.|hip abduction, abductor machine, seated hip abduction, abductor
Cable hip abduction|cb|Cuff on the ankle, stand tall.|
Side-lying hip raise|bw|Bottom knee bent, lift the hips and the top leg.|side lying clam raise|b
Band lateral walk|bd|Stay low with constant tension.|monster walk, banded walk
@adduct
Hip adduction machine|mc|Set the pads wide and control the stretch.|hip adduction, adductor machine, adduction, seated hip adduction, adductor
Cable hip adduction|cb|Cuff on the inside ankle.|cable adduction
Copenhagen plank|bw|Top foot on the bench, lift the hips.|copenhagen adduction|h obliques=.5
@calf
Standing calf raise|mc|Knees locked, full stretch at the bottom.|calf raise, calf raises, standing calf raise machine
Leg press calf raise|mc|Balls of the feet on the edge, knees straight.|calf press, calf press on leg press, straight leg calf press
Smith calf raise|sm|Stand on a block and let the heels drop.|smith machine calf raise
Donkey calf raise|mc|Hips bent, knees straight.|
Single-leg calf raise|bw|Off a step, full stretch.|one leg calf raise, bodyweight calf raise|b
@calfb
Seated calf raise|mc|Pad above the knee, pause low.|soleus raise, seated calf raise machine
Bent-knee Smith calf raise|sm|Bar on padded thighs, toes on a plate.|
@tib
Tibialis raise|bw|Back to the wall, feet out in front.|tib raise, wall tib raise|b
Tib bar raise|ot|Sit so the feet hang free.|tib bar, tibialis machine
Cable dorsiflexion|cb|Strap over the foot, pull the toes back.|
@hipflex
Cable hip flexion|cb|Cuff on the ankle, drive the knee up.|cable knee raise, standing hip flexion
Banded march|bd|Band around the feet, stand tall.|psoas march
Hip flexor machine raise|mc|Multi-hip machine, pad above the knee.|multi hip flexion
@crunch
Cable crunch|cb|Kneel, pin the hips, curl the ribs down.|kneeling cable crunch, rope crunch
Machine crunch|mc|Curl the ribs down, do not pull with the arms.|ab machine, ab crunch machine, crunch machine
Decline crunch|bw|Hold a plate on the chest to add load.|decline sit up, sit up, weighted crunch|b
GHD sit-up|bw|Start small. Extend back only as far as you control.|ghd sit up|b hipflex=1
Crunch|bw|Slow and round. Lower back stays down.|crunches, floor crunch|b
Ab wheel rollout|ot|Ribs down, only as far as the back stays flat.|ab rollout, ab wheel|b lats=.5
@legraise
Hanging leg raise|bw|Curl the pelvis up at the top.|leg raise, toes to bar, hanging leg raises, t2b|b
Hanging knee raise|bw|Knees to chest, pelvis curls.|knee raise|b
Captain's chair leg raise|bw|Back flat to the pad, roll the hips up.|captains chair, roman chair leg raise|b
Reverse crunch|bw|Lift the hips off the bench.|decline leg raise, lying leg raise|b hipflex=.5
Dragon flag|bw|Lower the whole body in one line.|dragon flags|b
@oblique
Cable woodchop|cb|Rotate the ribs, arms stay long.|woodchopper, cable rotation, wood chop
Dumbbell side bend|db|One dumbbell only, full stretch.|side bend, cable side bend
Side crunch|bw|On a 45-degree bench, bend straight sideways.|oblique crunch, 45 degree side bend|b
Russian twist|ot|Turn the ribs, not just the hands.|
Pallof press|cb|Press out and stop the cable turning you.|
Human flag|bw|Bottom arm pushes, top arm pulls, body level.||h lats=.5 sdelt=.5 fdelt=.5
@brace
Plank|bw|Squeeze everything. Short and hard beats long.|front plank|h
Side plank|bw|Hips high, body in one line.||h abs=.5 obliques=1
Hollow hold|bw|Lower back glued to the floor.|hollow body hold|h
@backext
Back extension|ot|Round over the pad and unroll.|roman chair back extension, lower back extension, erector back extension
Machine back extension|mc|Pad on the upper back, round then straighten.|lower back machine
Jefferson curl|bb|Start with an empty bar and round down slowly. Skip it with a back injury and stop if it hurts.|
@neckf
Neck curl|ot|Plate on a towel on the forehead.|neck flexion, plate neck curl
Neck harness flexion|ot|Lie face up and keep it smooth.|
@necke
Neck extension|ot|Harness or plate behind the head.|neck harness extension, plate neck extension
Side neck raise|ot|On your side, lift the ear to the shoulder.|lateral neck flexion, neck side flexion|uptrap=0
@er
Cable external rotation|cb|Towel between elbow and ribs.|external rotation, band external rotation
Side-lying external rotation|db|Upper arm on the ribs, turn up.|dumbbell external rotation
Cuban rotation|db|Elbows at shoulder height, rotate up.|cuban press
@ir
Cable internal rotation|cb|Elbow fixed, turn in to the belly.|internal rotation
@serr
Push-up plus|bw|Straight arms, push the shoulder blades apart.|scapular push up, scap push up|b
Cable serratus punch|cb|Arm straight, reach at the end.|serratus punch, serratus press
@carry
Farmer's carry|db|Tall, quick short steps.|farmers walk, farmer carry, farmers carry|h
Suitcase carry|db|One side loaded, do not lean.||h obliques=1
@power
Conventional deadlift|bb|Bar over mid foot, push the floor away.|deadlift, barbell deadlift, dl
Sumo deadlift|bb|Knees out, hips close to the bar.||adductors=1 quads=1 erectors=.5
Trap-bar deadlift|bb|Handles beside the legs, stand up tall.|hex bar deadlift|quads=1 hams=.5
Deficit deadlift|bb|Stand on a plate for more range.|
Rack pull|bb|Bar at the knee, upper back tight.|block pull|quads=0 upback=.5
Power clean|bb|Jump and catch it on the shoulders.|clean, hang clean
Snatch-grip deadlift|bb|Wide grip, hips low, upper back tight.||upback=1
Jefferson deadlift|bb|Straddle the bar, one foot each side.||quads=1 hams=.5
@planche
Planche lean|bw|Lean until the shoulders pass the fingertips.||h
Tuck planche|bw|Knees to chest, hips level with the shoulders.||h
Advanced tuck planche|bw|Flat back, knees further from the chest.|adv tuck planche|h
Straddle planche|bw|Wide legs, hips level.||h
Full planche|bw|Legs together, elbows locked.|planche|h
Planche push-up|bw|Keep the lean on the way down.||b tri_lat=1
Frog stand|bw|Knees on the elbows, lean until the feet lift.|crow pose, crow stand|h
Elbow lever|bw|Elbows into the hips, body level.||h chest_up=0
@lever
Tuck front lever|bw|Knees tight to the chest, back level.|front lever tuck|h
Advanced tuck front lever|bw|Flat back, hips open to 90 degrees.|adv tuck front lever|h
One-leg front lever|bw|One leg long, switch sides.||h
Straddle front lever|bw|Wide legs, hips up.||h
Full front lever|bw|Legs together, body level.|front lever, front lever hold|h
Front lever raise|bw|Straight arms from hang to level.|front lever pull|b
@blever
Tuck back lever|bw|Knees tucked, lower slowly.||h
Straddle back lever|bw|Wide legs, elbows locked.||h
Full back lever|bw|Legs together, body level.|back lever|h
Skin the cat|bw|Rotate slowly through the hang and back.||b chest_mid=.5 fdelt=.5
German hang|bw|Ease into it, feet on the floor at first.||h chest_mid=.5 fdelt=.5
@hs
Wall handstand hold|bw|Chest to the wall, push tall.|wall handstand|h
Freestanding handstand|bw|Balance with the fingertips.|handstand, handstand hold|h
Wall handstand push-up|bw|Head comes down in front of the hands.|hspu, handstand push up, handstand pushup|b tri_lat=1
Deficit handstand push-up|bw|Hands on blocks, full depth.||b tri_lat=1
Freestanding handstand push-up|bw|Lean forward as you lower.||b tri_lat=1
@lsit
Tuck L-sit|bw|Knees up, shoulders pushed down.|tuck l sit|h
L-sit|bw|Legs straight and level.|l sit, l sit hold|h
V-sit|bw|Lean back and lift the feet above the hips.||h
Compression leg lift|bw|Seated, legs straight, lift the heels.|seated pike lift|b
@mu
Bar muscle-up|bw|Pull to the hips and turn over fast.|muscle up, muscleup|b
Ring muscle-up|bw|False grip, rings close to the chest.|rings muscle up|b
Band-assisted muscle-up|bd|Use the least help that keeps the path clean.|banded muscle up|a
`;

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function parse(): Exercise[] {
  const out: Exercise[] = [];
  let pat: PatternId = 'press';
  for (const line of RAW.split('\n')) {
    if (!line.trim()) continue;
    if (line[0] === '@') { pat = line.slice(1).trim() as PatternId; continue; }
    const [name, eq, cue, aka = '', flags = ''] = line.split('|');
    const p = PATTERNS[pat] as Pattern;
    const credits: Credits = {};
    p.one.forEach(m => (credits[m] = 1));
    p.half.forEach(m => (credits[m] = 0.5));
    let kind: Kind = 'load';
    for (const f of flags.trim().split(/\s+/).filter(Boolean)) {
      if (KIND[f]) kind = KIND[f];
      else { const [m, v] = f.split('='); if (+v) credits[m as Muscle] = +v; else delete credits[m as Muscle]; }
    }
    out.push({ id: slug(name), name, pattern: pat, equip: EQ[eq], kind, cue, aka: aka.split(',').map(s => s.trim()).filter(Boolean), credits });
  }
  return out;
}
/** Setup, what to avoid and what it does, where the general advice for the movement would be wrong. */
const TIPS: Record<string, { setup: string; avoid: string; does?: string }> = {
  'reverse-nordic': { setup: 'Kneel on a pad, hips open, body in one line.', avoid: 'Folding at the hips as you lean back.' },
  'sissy-squat': { setup: 'Heels up, hold something for balance, hips open.', avoid: 'Sitting the hips back.' },
  'spanish-squat': { setup: 'Strap anchored low behind the knees, shins vertical.', avoid: 'Leaning forward to stand up.' },
  'backward-sled-drag': { setup: 'Strap around the waist or in the hands, sit back slightly.', avoid: 'Standing tall and pulling with the arms.' },
  'planche-push-up': { setup: 'Start in your planche lean with the elbows locked at the top.', avoid: 'Losing the lean as you lower.' },
  'scapular-pull-up': { setup: 'Hang from a bar with straight arms.', avoid: 'Bending the elbows.' },
  'straight-arm-depression': { setup: 'Hands on a bar or handles at your sides, elbows locked.', avoid: 'Bending the elbows and pushing with the triceps.' },
  'trap-3-raise': { setup: 'Chest or head supported, thumb up, light weight.', avoid: 'Shrugging toward the ear.' },
  'sliding-leg-curl': { setup: 'Lie on your back, heels on sliders or a ball, hips up.', avoid: 'Letting the hips drop as the legs come in.' },
  'nordic-curl': { setup: 'Kneel on a pad with the ankles held down.', avoid: 'Folding at the hips to escape the hard part.' },
  'glute-ham-raise': { setup: 'Knees just behind the pad, feet locked in.', avoid: 'Arching the lower back to get up.' },
  'zottman-curl': { setup: 'Start palms up, elbows by the sides.', avoid: 'Rushing the palms-down lowering.', does: 'Curls palms up and lowers palms down' },
  'good-morning': { setup: 'Bar on the upper back, soft knees, push the hips back.', avoid: 'Going heavy before the hinge is solid.' },
  'cable-pull-through': { setup: 'Face away from a low pulley, soft knees.', avoid: 'Turning it into a squat.' },
  'kettlebell-swing': { setup: 'Hinge and hike the bell back between the legs.', avoid: 'Lifting the bell with the arms.' },
  'tate-press': { setup: 'Lie flat, dumbbells above the chest, elbows out.', avoid: 'Moving the upper arms.' },
  'side-neck-raise': { setup: 'Lie on your side, head off the bench, light load.', avoid: 'Jerking the weight. Stop if anything pinches.', does: 'Tilts the head to the side' },
  'radial-deviation': { setup: 'Arm at your side, weight in front of the thumb.', avoid: 'Bending the elbow.', does: 'Tilts the hand toward the thumb' },
  'ulnar-deviation': { setup: 'Arm at your side, weight behind the little finger.', avoid: 'Bending the elbow.', does: 'Tilts the hand toward the little finger' },
  'finger-extension': { setup: 'Band around all five fingertips.', avoid: 'Bending the wrist.', does: 'Opens the hand' },
  'wrist-roller': { setup: 'Arms in front or supported on a bar.', avoid: 'Letting the weight drop on the way down.' },
  'hip-airplane': { setup: 'Hinge on one leg and hold something for balance.', avoid: 'Rounding the back to turn further.', does: 'Turns the pelvis over a planted leg' },
  'sled-push': { setup: 'Arms braced, body low, drive through the whole foot.', avoid: 'Short choppy steps on the toes.' },
  'pelican-curl': { setup: 'Low rings, palms up, lean forward as the arms travel back.', avoid: 'Dropping into the stretch. Build up slowly and stop if the biceps, elbow or shoulder hurts.' },
  'jefferson-curl': { setup: 'Stand on a box with an empty bar.', avoid: 'Adding weight quickly or bouncing at the bottom.' },
  'russian-dip': { setup: 'Parallel bars, start from a normal dip you fully control.', avoid: 'Rushing it. This is advanced, so stop if the elbow or shoulder hurts.' },
  'larsen-press': { setup: 'Shoulder blades back and down, legs straight and off the floor.', avoid: 'Letting the hips twist as you press.' },
  'svend-press': { setup: 'Stand tall, plate between flat palms at the chest.', avoid: 'Easing off the squeeze as the arms straighten.' },
  'hex-press': { setup: 'Lie flat, dumbbells pressed together over the chest.', avoid: 'Letting the dumbbells drift apart.' },
  'korean-dip': { setup: 'Bar behind you, hands just outside the hips, chest up.', avoid: 'Dropping fast into the bottom. Stop if the shoulder hurts.' },
  'human-flag': { setup: 'Wide grip on a pole, bottom hand pointing down.', avoid: 'Letting the bottom elbow bend.', does: 'Holds the body out sideways' },
  'skin-the-cat': { setup: 'Tuck up on rings or a bar and rotate back slowly.', avoid: 'Dropping into the bottom. Stop if the shoulder hurts.', does: 'Rotates the shoulders through their full range' },
  'german-hang': { setup: 'Low rings so your feet can take weight.', avoid: 'Hanging on cold shoulders. Stop if they hurt.', does: 'Stretches the front of the shoulders under load' },
  'frog-stand': { setup: 'Hands shoulder width, knees resting on the elbows.', avoid: 'Looking at your feet.' },
  'elbow-lever': { setup: 'Elbows tucked into the hip bones, hands turned out.', avoid: 'Letting the elbows slide apart.' },
  'handstand-shrug': { setup: 'Handstand against a wall, elbows locked.', avoid: 'Bending the elbows.' },
};
export const tipsFor = (e: Exercise) => ({ ...(PATTERNS[e.pattern] as Pattern), ...(e.pattern === 'pullw' && /pulldown/i.test(e.name) ? { setup: 'Arms fully overhead, thighs held down, chest up.' } : {}), ...TIPS[e.id] });
export const TIP_IDS = Object.keys(TIPS);
export const EXERCISES = parse();
export const EX_BY_ID: Record<string, Exercise> = Object.assign(Object.create(null), Object.fromEntries(EXERCISES.map(e => [e.id, e])));

/** Skill ladders. Move on once the target is met. */
export const LADDERS: { id: string; name: string; steps: { ex: string; target: number }[] }[] = [
  { id: 'pullup', name: 'One-arm chin-up', steps: [{ ex: 'inverted-row', target: 12 }, { ex: 'negative-pull-up', target: 5 }, { ex: 'pull-up', target: 10 }, { ex: 'archer-pull-up', target: 6 }, { ex: 'one-arm-chin-up-progression', target: 5 }] },
  { id: 'fl', name: 'Front lever', steps: [{ ex: 'tuck-front-lever', target: 20 }, { ex: 'advanced-tuck-front-lever', target: 15 }, { ex: 'one-leg-front-lever', target: 10 }, { ex: 'straddle-front-lever', target: 8 }, { ex: 'full-front-lever', target: 5 }] },
  { id: 'planche', name: 'Planche', steps: [{ ex: 'planche-lean', target: 30 }, { ex: 'tuck-planche', target: 15 }, { ex: 'advanced-tuck-planche', target: 12 }, { ex: 'straddle-planche', target: 8 }, { ex: 'full-planche', target: 5 }] },
  { id: 'hspu', name: 'Handstand push-up', steps: [{ ex: 'pike-push-up', target: 12 }, { ex: 'elevated-pike-push-up', target: 10 }, { ex: 'wall-handstand-push-up', target: 6 }, { ex: 'deficit-handstand-push-up', target: 6 }, { ex: 'freestanding-handstand-push-up', target: 3 }] },
  { id: 'mu', name: 'Muscle-up', steps: [{ ex: 'pull-up', target: 10 }, { ex: 'high-pull-up', target: 5 }, { ex: 'straight-bar-dip', target: 10 }, { ex: 'band-assisted-muscle-up', target: 5 }, { ex: 'bar-muscle-up', target: 3 }] },
  { id: 'lsit', name: 'V-sit', steps: [{ ex: 'tuck-l-sit', target: 20 }, { ex: 'l-sit', target: 20 }, { ex: 'compression-leg-lift', target: 15 }, { ex: 'v-sit', target: 8 }] },
  { id: 'pistol', name: 'Single-leg squat', steps: [{ ex: 'bodyweight-squat', target: 25 }, { ex: 'cossack-squat', target: 10 }, { ex: 'shrimp-squat', target: 6 }, { ex: 'pistol-squat', target: 8 }] },
  { id: 'oapu', name: 'One-arm push-up', steps: [{ ex: 'push-up', target: 20 }, { ex: 'deficit-push-up', target: 15 }, { ex: 'archer-push-up', target: 8 }, { ex: 'one-arm-push-up', target: 5 }] },
  { id: 'bl', name: 'Back lever', steps: [{ ex: 'tuck-back-lever', target: 20 }, { ex: 'straddle-back-lever', target: 10 }, { ex: 'full-back-lever', target: 8 }] },
];
