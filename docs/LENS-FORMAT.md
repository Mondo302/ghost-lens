# Lens pack format v0

Ghost Lens uses its own open lens format. A lens is a folder with one `lens.json` file and the images it names.
You can write one by hand in any text editor. This page explains every field in plain words. The source of truth
for the rules is `docs/CONTRACT.md`; the checks live in `web/src/lens/validate.ts`.

The quickest start: in the app, open **Try your own lens** and press **Download example lens**. You get
`lens.json` and `my-first-lens.png` (the same files are in `web/public/examples/my-first-lens/`). Edit them, then
load both back in the same panel.

## What is in a pack

```
my-first-lens/
  lens.json          the recipe: name, layers, triggers
  my-first-lens.png  art you drew yourself (PNG or WebP)
```

## The top of lens.json

- `version`: always `0` for this format.
- `id`: a short name for the lens, lowercase letters, digits and dashes, like `my-first-lens`.
- `name`: what people see, like `My first lens`.
- `category`: a group for browsing, like `Spooky`.
- `layers`: the list of things drawn over the camera, in order (first is drawn first, so later layers sit on top).
- `triggers` (optional): face actions that change a layer.

## Layers

There are three kinds. A pack can have up to 8 layers.

### sprite: an image that follows your face

```json
{ "type": "sprite", "src": "my-first-lens.png", "anchor": "head", "scale": 1.5, "offset": [0, -0.05] }
```

- `src`: the image file name, in the same folder. Lowercase letters, digits and dashes, ending in `.png` or `.webp`.
- `anchor`: the point on the face (or screen) the image is pinned to. See the diagram below.
- `scale`: how wide the image is, as a multiple of the face width. `1` is as wide as the face, `1.5` is half again
  wider. For the two screen-corner anchors it is a multiple of the frame width instead.
- `offset`: `[x, y]` nudge from the anchor, as fractions of the face width and height. Positive x moves right,
  positive y moves down. `[0, -0.05]` lifts the image a little.
- `rotate` (optional, default `true`): the image tilts with your head. Set `false` to keep it upright.

### tint: a color wash over the whole frame

```json
{ "type": "tint", "color": "#BFD8FF", "opacity": 0.15 }
```

- `color`: a hex color.
- `opacity`: from `0` (invisible) to `1` (solid). Small values like `0.1` to `0.2` look best.

### filter: a whole-frame effect

```json
{ "type": "filter", "name": "scanlines" }
```

- `name`: one of `scanlines`, `glow`, `glitch`, `grayscale`, `green-grade`, `pale`.

## Anchors

Face anchors move with the face the tracker finds. The picture below is the face as you see it on screen.

```
              forehead
           +-------------+
           |             |
   leftEye |  o  eyes  o | rightEye
           |             |
           |    nose     |
           |             |
           |   mouth     |
           +-------------+
                chin

   head = the center of the whole face box (the box above)

 frame-top-left                         frame-top-right
 +--------------------------------------------------+
 |  pinned to the screen corner, not to the face     |
 +--------------------------------------------------+
```

- `head`: the center of the face box. Good for masks and anything that covers the whole face.
- `forehead`, `eyes` (between the eyes), `leftEye`, `rightEye`, `nose`, `mouth`, `chin`: single points on the face.
- `frame-top-left`, `frame-top-right`: the top corners of the picture. They ignore the face, which suits badges and
  labels.

## Triggers

A trigger changes one layer when your face does something.

```json
{ "on": "mouthOpen", "do": "pulse", "layer": 0 }
```

- `on`: `mouthOpen` or `blink`.
- `do`:
  - `show`: the layer is visible only while the action happens.
  - `hide`: the layer disappears while the action happens.
  - `pulse`: the layer briefly grows and settles. With reduced motion turned on, it does not move.
- `layer`: the layer's position in the `layers` list, counting from `0`.

## Limits

The app checks these before trying a lens, and the server checks them again before publishing one.

- The files add up to 2 MB or less.
- Only `.json`, `.png` and `.webp` files. No other files.
- Image names: lowercase letters, digits and dashes, then `.png` or `.webp`.
- At most 8 layers.
- No script code and no `javascript:` links anywhere in the file.
- Every `src` a sprite names must be one of the images you load with it.
- Art must be your own drawing. Do not use copied images, logos or characters.

## A full example

This is `web/public/examples/my-first-lens/lens.json`: a ghost over the face, a cool blue wash, and a pulse on the
ghost when you open your mouth.

```json
{
  "version": 0,
  "id": "my-first-lens",
  "name": "My first lens",
  "category": "Spooky",
  "layers": [
    { "type": "sprite", "src": "my-first-lens.png", "anchor": "head", "scale": 1.5, "offset": [0, -0.05] },
    { "type": "tint", "color": "#BFD8FF", "opacity": 0.15 }
  ],
  "triggers": [
    { "on": "mouthOpen", "do": "pulse", "layer": 0 }
  ]
}
```

To make it yours: draw a new PNG, save it as for example `my-hat.png`, change `src` to that name, pick an anchor
(say `forehead`), and adjust `scale` and `offset` until it sits right.

## Using a lens in a meeting

A web page cannot add itself as a camera on your computer, so Ghost Lens cannot appear in a call's camera list.
Instead, press **M** in the live view (or **Use in a meeting** in the Try your own lens panel), start the meeting
view, and share this browser tab in Google Meet, Zoom or Teams. Press Esc to come back.
