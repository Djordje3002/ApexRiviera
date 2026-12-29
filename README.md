# Apex Riviera

[Race on GitHub Pages](https://djordje3002.github.io/ApexRiviera/)

A sunset street race on a fictional 3.193 km coastal circuit. Pick a livery, line up in eighth and chase seven opponents over two laps. Switch to Knockout to drop the last driver at 22 seconds and every 14 seconds thereafter. Choose Rookie, Sport or Pro for either race. Take the same car into a solo time trial to record a personal-best ghost.

## Driving

Assisted steering is the default. The car follows bends automatically. Use small steering inputs to adjust your line and overtake, and brake before tight corners.

For full control, select Manual on the starting grid. Releasing the keys straightens the wheels and holds your heading. Steer away from a barrier to recover. The game remembers your steering choice and saves a separate time trial ghost for each setting.

| Action | Keyboard |
| --- | --- |
| Accelerate | W / ↑ |
| Brake | S / ↓ |
| Steer | A and D / ← and → |
| Overtake boost | Space |
| Change chase or onboard camera | C |
| Hold rear view | Q |
| Toggle racing line | L |
| Pause | Escape / P |
| Sound | M |

On touch screens, throttle is automatic. Drag horizontally on the road or hold the arrow buttons to steer, the striped pedal to brake, and the lightning bolt to deploy stored energy.

Use the arrows on the road to plan your next turn. Lift on amber and brake on red. Pause to change steering sensitivity or hide the racing line. Following closely gives a slipstream advantage, and braking or passing cleanly recovers energy for the next straight.

Tyre grip is shared between braking, accelerating and cornering. Brake hard in a straight line, then ease off as you turn. A tow reduces drag on the straights and front grip in fast bends. A wide entry gives you room to cut back underneath a rival on the exit.

## Running the game

Use a WebGL 2 browser. Serve this directory using `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000). No build step or remote assets are required. Ghost data stays in the browser's local storage.

Run `node test-race.mjs` with Node 22.18+ to simulate all three events, check timing, complete a simulated keyboard lap, verify unassisted heading and wall recovery, and check contacts and stopped traffic.

The car, track, city, stands and marina are generated in JavaScript. The sunset and foliage textures were created with image generation. The engine, tyre, wind and passing sounds use Web Audio. [Three.js license](vendor/THREE-LICENSE.txt).
