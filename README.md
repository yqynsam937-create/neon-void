# DUSTLINE — Carry the Last Light

A new, portrait-first pixel-art arcade runner: no shooting, no virtual joystick. Guide a rooftop courier across a sleeping city, keep the lantern alive, and carry the last light home.

## Controls
- **Touch:** drag across the track to switch lanes; tap or swipe up to leap; swipe down to slide.
- **Keyboard:** Left / Right or A / D to change lanes, Space / Up to leap, Down to slide, Esc / P to pause.
- Collect golden sparks, dodge crates, jump broken roof gaps, and slide under signal beams. Three hearts per run; best score is saved locally.

## Run locally
Serve this directory over HTTP (ES modules and the offline worker require it):

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Technical notes
- Native ES modules; no bundler, external fonts, image downloads, or runtime dependencies.
- Pixel scene rendered at 180 × 390 and nearest-neighbor scaled for phones.
- Procedural sound and vibration are optional; mute is remembered.
- PWA manifest and cache-first service worker support offline runs after first load.
