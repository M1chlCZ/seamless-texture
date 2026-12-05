# seamless-texture

Join the opposite edges of a texture without mirroring or blended pixels.

## Features

- `materialRepeat` joins a square RGB texture through low-error seams.
- `seamlessMaterialTile` feathers the opposite edges of an image into each other.
- `batchMaterialTiles` tiles many PNG buffers in one call with bounded concurrency.
- `normalMapFromTile` builds a tangent-space normal map from the luminance height field.
- `roughnessMapFromTile` builds a grayscale roughness map from the luminance.
- `displaceMaterialSurface` offsets texture pixels along a blurred height field.
- `seamError` scores the mismatch between opposite tile edges.
- `tilePreview` repeats a tile into a contact sheet.
- Tile presets (`fabric`, `leather`, `wood`) bundle the real tile options.
- PNG, WebP and AVIF tile output with optional lossy quality.
- The `seamless-texture` CLI tiles files, reports seam scores and can write
  contact-sheet previews and a JSON report.
- `materialRepeat` never mirrors, rotates, or blends pixels. `seamlessMaterialTile` feathers only the edge overlap.

## Install

```
npm install seamless-texture
```

Node.js 22 or later is required. The `sharp` helpers need `sharp`:

```
npm install sharp
```

## Usage

```js
import { materialRepeat } from "seamless-texture";

const tiled = materialRepeat(pixels, 512);
```

```js
import { seamlessMaterialTile, displaceMaterialSurface } from "seamless-texture/sharp";

const tile = await seamlessMaterialTile(sourcePNG);
const relief = await displaceMaterialSurface(tile, sourcePNG, 512, 512);
```

### Tile options and presets

`seamlessMaterialTile(texture, options)` accepts:

- `preset`: `fabric`, `leather` or `wood`. The preset loads its bundle. An explicit option overrides the bundle value.
- `feather`: the fraction of each axis folded at the edges, between 0 and 1. The default is `1/8`.
- `size`: the square output size in pixels. The tile is stretched to that size. The default keeps the feathered source size.
- `format`: `png` (default), `webp` or `avif`.
- `quality`: lossy quality from 1 to 100 for `webp` and `avif`. When omitted, both formats stay lossless. PNG rejects it.

| Preset | `feather` |
| --- | --- |
| `fabric` | `1/5` |
| `leather` | `1/8` |
| `wood` | `1/12` |

Every preset sets the feather style only; the output `size` stays
caller-controlled.

```js
const fabric = await seamlessMaterialTile(sourcePNG, { preset: "fabric" });
const narrow = await seamlessMaterialTile(sourcePNG, { preset: "fabric", feather: 1 / 12 });
const lossyWebp = await seamlessMaterialTile(sourcePNG, { format: "webp", quality: 80 });
const losslessAvif = await seamlessMaterialTile(sourcePNG, { format: "avif" });
```

### Batch mode

```js
import { batchMaterialTiles } from "seamless-texture/sharp";

const results = await batchMaterialTiles([firstPNG, secondPNG], { preset: "leather", concurrency: 4 });
for (const result of results) {
  if (result.error) console.error(result.error);
  else if (result.output) console.log(result.output.length);
}
```

`batchMaterialTiles(sources, options)` resolves to one entry per source in input order:

- `{ index, output }` with the tiled image buffer on success.
- `{ index, error }` with a message on failure.

One bad source never rejects the whole batch. The options carry every `seamlessMaterialTile` option plus `concurrency`, the number of sources tiled at once. The default is 2. The options are validated before processing, so a bad preset or concurrency rejects the call.

### Seam report and preview

```js
import { seamError, tilePreview } from "seamless-texture/sharp";

const report = await seamError(tilePNG);
console.log(report.mean, report.max);

const previewPNG = await tilePreview(tilePNG, { repeats: 2 });
```

`seamError(texture)` returns `width`, `height`, `horizontal`, `vertical`,
`mean` and `max`. The horizontal score is the mean absolute RGB difference
between the left and right columns; the vertical score compares the top and
bottom rows. All scores are normalized to 0..1, where 0 is an exact match.

`tilePreview(texture, { repeats })` repeats the tile into a square contact
sheet so the seams are visible. `repeats` is the number of copies along each
axis, between 2 and 10, and defaults to 2.

### Normal and roughness maps

```js
import { normalMapFromTile, roughnessMapFromTile } from "seamless-texture/sharp";

const normals = await normalMapFromTile(tilePNG, { strength: 1 });
const roughness = await roughnessMapFromTile(tilePNG, { floor: 0, ceiling: 255 });
```

`normalMapFromTile(texture, options)`:

- The sharp greyscale value of each pixel is the height.
- Horizontal and vertical sobel gradients sample with wraparound, so a seamless tile stays seamless.
- The unit normal is encoded as `R = 128 + nx * 127.5`, `G = 128 + ny * 127.5` and `B = 128 + nz * 127.5`. Flat input gives `(128, 128, 255)`.
- `strength` scales both slopes before normalization. The default is 1.

`roughnessMapFromTile(texture, options)`:

- Bright pixels become smooth and dark pixels become rough.
- The output value is `floor + (ceiling - floor) * (1 - height / 255)`, written as a grayscale PNG.
- `floor` and `ceiling` are integers between 0 and 255. The defaults are 0 and 255.

## CLI

```
npx seamless-texture tile <inputs...> --out-dir <dir> [--preset <name>]
  [--format png|webp|avif] [--quality 1-100] [--concurrency <n>]
  [--preview] [--report <file>]
```

- Every input `name.png` is written as `name.tile.<format>` in the output
  directory. The format defaults to `png`.
- `--quality` applies only to WebP and AVIF; both are lossless without it.
- Every summary result carries a `seam` object with the `horizontal`,
  `vertical`, `mean` and `max` scores.
- `--preview` writes `name.preview.png`, a 2x2 contact sheet of the tile.
- `--report <file>` writes the JSON summary to a file.
- A status line per file goes to stderr. A JSON summary goes to stdout.
- The exit code is 1 when any file fails.

## Notes

- `materialRepeat` reads and writes raw RGB buffers. The size must be a multiple of eight and at least 32.
- The helpers read PNG buffers. Tiling writes PNG, WebP or AVIF; the map
  helpers write PNG.
- `sharp` is an optional peer dependency. The core function has no dependencies.

## Development

```
npm ci
npm test
```

## License

MIT. See `LICENSE`.
