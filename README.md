# Crooked Fists

Fight a hand-drawn stickman with your own punches and kicks, through the webcam.

**Play:** https://mmegaaaa.github.io/crooked-fists/

Use Chrome on a computer with a webcam, and allow the camera when asked. The first start loads up to 20 MB.

**On your own computer:** download the files, run `python3 -m http.server 8137` in their folder and open http://localhost:8137/.

**Two ways to play**

- **Be a character.** A fighter copies every move you make. Pick an outfit: scarf, ninja or cape.
- **Be yourself.** Your room disappears and you stand in the ring, like with a green screen. No cloth is needed. If you do have a green cloth behind you, the game sees it and uses it for a cleaner edge.

You can switch between them on the "Get ready" card and when the game is paused.

**Four levels,** on the first screen and when the game is paused

| Level | What he does |
| --- | --- |
| Easy | Slow, hits softly, never fakes |
| Medium | A fair fight |
| Hard | Quick, dodges your punches and hits back |
| Impossible | Almost no warning, hits very hard, gets up at once |

**Room:** stand where the camera sees your whole body, about 2 to 3 metres back, with a bit of space to step left and right. Kicks are read best when your feet are in the picture. They still work when only your knees are, and with less than that the game goes on with punches only. Light helps: in a dark room the camera gets slow and blurry, and fast punches get lost. The same happens when another program keeps the computer busy, for example a video export: the small camera picture then says "Computer too busy". If the picture follows you or zooms in on your face, switch off Center Stage (the green camera sign in the Mac's menu bar).

**Slow computers:** the game notices and makes itself lighter. It reads the camera with a quicker model, in the background, and draws a little coarser, so the picture stays smooth. What worked is remembered for two days. If your browser has its graphics acceleration switched off, switch it on: that helps most.

**Learn the moves:** press "Practice moves" on the "Get ready" card. It shows one move after the other, and he does not hit back.

| You do | It does |
| --- | --- |
| Step toward him, or toward the camera | You get closer. The ring under his feet turns gold when you can hit him |
| Step away | You get out of his reach, and his punch misses |
| One quick step toward him or away | You slide. A slide away makes most of his attacks miss |
| Straight punch or hook | Hits his head or body. Fast punches all count, also when he falls back |
| Go down a little and punch | Body punch. Goes under his guard |
| Punch from down to up | Uppercut. He flies off his feet, and you can hit him again in the air |
| Duck, then punch up as you stand | Rising uppercut, the hardest one |
| Fist high over your head, then down | Hammer. He sees stars. Hit him with it in the air and he slams into the floor |
| Quick step to him, then punch or low kick | Slide punch or slide kick |
| Jump, then punch or kick | Flying punch or flying kick. They reach very far |
| Hook, when you are very close | Elbow |
| Push with both hands at once | Push. Breaks his guard. Very close it is a throw: he goes over your shoulder |
| Kick, foot up to your hip | Reaches further, pushes him back, breaks his guard, stops a blue attack |
| Low kick, foot swung across near the floor | Goes under his guard. His leg gives way and he limps. A second one takes his legs away |
| High kick, foot up to your head | Turns him over if it is a hard one |
| Knee up, when you are close | Folds him in half |
| Head forward, when you are close and turned to him | Headbutt. He sees stars and is open for a moment |
| Punch or kick while he is on the floor | Hits him there, up to three times |
| Both fists up in front of your face | Block. Stops every attack: a light one does almost nothing, a heavy one pushes you back and hurts a little |
| Both fists up just before he hits | Perfect block. He is open for a moment |
| Lean, duck or step away | Dodge. The best answer to red attacks: nothing hits you and he is open right after |
| Jump | Gets you over his low sweep and his slide |
| Power bar full: both hands high over your head | Full power for 7 seconds: harder hits |
| Punch on the result screen | Next fight or try again |

**Hard hits hurt more.** The game compares every punch and kick with your own usual speed, for each arm and each leg. A soft one does less than half the damage, your normal one the normal damage, and one with all your strength almost three times as much. A number shows the damage, and it is big and orange when you hit hard. Hands he holds up in front of him stop most of it.

**The small camera picture** in the corner shows what the game sees: your body lines, the hand or foot that hits in orange with your last move and its speed, and blue arms when you block. A red frame means it cannot see you. V hides it.

**Combos** do extra damage. For example: two punches and an uppercut, two punches and a kick, body punch and uppercut, low kick and high kick, uppercut and hammer, knee and elbow, five fast punches.

**Seven fight styles,** on the "Get ready" card and when the game is paused. Each one also slides in its own way.

| Style | Stronger at |
| --- | --- |
| Boxing | Punches |
| Karate | Kicks, and one low kick drops him |
| Street | Headbutt, hammer, and hits on the floor |
| Thai boxing | Knees and elbows |
| Taekwondo | High kicks and flying kicks |
| Kung fu | Combos hurt twice as much |
| Mixed | Throws, pushes and slides |

**Six opponents,** best of three rounds each

| Name | Style | Look out for |
| --- | --- | --- |
| Wobble | Boxer | Uppercut: lean or step away, ducking does not help |
| Twig | Karate | Low sweep: jump. High kick: duck. Heel from above: step away |
| Spring | Taekwondo | Flying kicks from far away. Stay close to him |
| Crank | Street fighter | Comes close with knees, elbows and headbutts: block. Slides at your feet: jump |
| Zigzag | Kung fu | Many hits in a row. When he turns once around: duck |
| Blot | All styles | Everything, and he fakes |

**Keyboard, for testing:** ← → step, Shift or a double tap on an arrow slides, J K punch, I uppercut, Y hammer, F push, L kick, N low kick, O high kick, G knee, H headbutt, Space block, ↓ duck, ↑ jump, Q E lean, U hands up, T side-on, C outfit, V small camera picture, P pause, R restart, M sound.

**Privacy:** the camera picture is read on your own computer and thrown away. It is never recorded or sent. The page blocks all connections to other servers, and Google's usage logging was removed from the body tracking library. The page itself comes from GitHub, which sees the usual visit data, such as the internet address.

**Changing things**

- `src/rules.js`: damage and reach of each move, how much a hard hit counts, your fight styles, the combos, the practice list.
- `src/foes.js`: the four levels, the opponents, their strength and looks.
- `src/brain.js`: how the game knows that an arm or a leg is hitting. It has learned this from recorded movements of real people. What it learned is in `src/learned.js`.
- `src/moves.js`: the rest of the camera reading: names of the moves, strength, block, dodge, steps. The numbers are at the top.
- `src/player.js`: the character, its outfits, and the picture of you. `FOLLOW` says how closely it follows you.
- `src/stick.js`: how he stands, attacks, gets hit and falls.
- `src/game.js`: rounds, distance and slides, his decisions, the game camera. `watchPace` makes the picture coarser on slow computers.
- `src/tracker.js`: the body model, which one is used on which computer, and when it changes to a lighter one. `src/eyes.js` runs it in the background, `src/camera.js` opens the webcam.

**Known limits**

- It was tested with recorded movements and drawn people in front of a pretend webcam, not yet with a real person in a real room.
- On those recordings it sees about 9 of 10 punches and 9 of 10 kicks. Slow, half-hearted punches get lost more often. A wild everyday movement now and then counts as a punch.
- A low kick straight at the camera looks like a step. Turn a bit to the side, or swing the foot across.
- When you stand side-on, the arm behind your body is harder to see.
- A headbutt only counts when you are turned to him.
- Slow computers were imitated on a fast Mac (no graphics chip, slow processor), not tested on a real one.
- One person at a time.

**The recorded movements** come from the CMU Graphics Lab motion library: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."

Body tracking: MediaPipe Pose by Google, Apache 2.0, in `vendor/`.
