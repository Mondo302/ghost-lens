# Built-in lenses

The eight starter lenses of Ghost Lens. All art here is original, drawn for this project as SVG
(generic Halloween motifs: sheet ghost, jack-o'-lantern, fangs, bats, skull mask, witch hat, neon frame,
spiderweb, stitches). It imitates no known character, brand, logo, film or game.

License: CC0 1.0 (public domain dedication). Author: Ghost Lens team.

## Layout
- `<id>/art/*.svg`: source art (not shipped in the pack)
- `<id>/*.png`: rendered sprites, transparent, 512 px on the long side
- `<id>/thumb.png`: 256x256 thumbnail on the surface colour #1E1A33
- `<id>/lens.json`: lens pack format v0 (docs/CONTRACT.md)
- `catalog.json`: the Lens objects the server seeds from

## Rebuild
```
cd lenses/tools
npm install --before=2026-11-15
node art-src.mjs   # rewrites the source SVGs (skip if you edited art/ by hand)
node gen-web.mjs   # rewrites web-007/art/web.svg
node render.mjs    # SVG -> PNG sprites and thumbnails (@resvg/resvg-js)
node packs.mjs     # lens.json files and catalog.json
node check.mjs     # self-check: packs parse, sprites exist, folders < 2 MB, catalog matches
```

Placement (anchor, scale, offset) was worked out from the art geometry; it has not yet been tested on a live face.
