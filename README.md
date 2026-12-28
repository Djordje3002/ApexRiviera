# Apex Riviera

[Race on GitHub Pages](https://djordje3002.github.io/ApexRiviera/)

A sunset street race on a fictional 3.193 km coastal circuit. Pick a livery, line up in eighth and chase seven opponents over two laps. Take the same car into a solo time trial to record a personal-best ghost.

## Driving

| Action | Keyboard |
| --- | --- |
| Accelerate | W / ↑ |
| Brake | S / ↓ |
| Steer | A and D / ← and → |
| Overtake boost | Space |
| Change chase or onboard camera | C |
| Pause | Escape / P |
| Sound | M |

On touch screens, throttle is automatic. Hold the arrow buttons to steer, the striped pedal to brake, and the lightning bolt to deploy stored energy. Brake ahead of hairpins. Following closely gives a slipstream advantage, and braking recovers energy for the next straight.

## Running the game

Use a WebGL 2 browser. Serve this directory using `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000). No build step or remote assets are required. Ghost data stays in the browser's local storage.

The car, track, city, stands and marina are generated in JavaScript. The sunset and foliage textures were created with image generation. The engine, tyre, wind and passing sounds use Web Audio. [Three.js license](vendor/THREE-LICENSE.txt).
