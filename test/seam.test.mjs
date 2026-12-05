import assert from "node:assert/strict";
import test from "node:test";

import sharp from "sharp";

import { seamError, tilePreview } from "../src/sharp.mjs";

async function png(width, height, pixel) {
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = pixel(x, y);
      const offset = (y * width + x) * 3;
      data[offset] = value;
      data[offset + 1] = value;
      data[offset + 2] = value;
    }
  }
  return sharp(data, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

test("seamError is zero on a uniform tile and one on a hard split", async () => {
  const uniform = await seamError(await png(8, 8, () => 128));
  assert.deepEqual(uniform, {
    width: 8,
    height: 8,
    horizontal: 0,
    vertical: 0,
    mean: 0,
    max: 0,
  });

  const split = await seamError(await png(8, 8, (x) => (x < 4 ? 0 : 255)));
  assert.equal(split.horizontal, 1);
  assert.equal(split.vertical, 0);
  assert.equal(split.mean, 0.5);
  assert.equal(split.max, 1);
});

test("tilePreview repeats the tile without adding gaps", async () => {
  const source = await png(4, 4, (x, y) => x * 16 + y * 4);
  const preview = await tilePreview(source, { repeats: 3 });
  const { data, info } = await sharp(preview).raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 12);
  assert.equal(info.height, 12);
  const pixel = (x, y) => [...data.subarray((y * 12 + x) * 4, (y * 12 + x) * 4 + 4)];
  assert.deepEqual(pixel(4, 0), pixel(0, 0));
  assert.deepEqual(pixel(0, 4), pixel(0, 0));
  assert.deepEqual(pixel(7, 7), pixel(3, 3));
});

test("tilePreview rejects an unusable repeat count", async () => {
  const source = await png(4, 4, () => 0);
  await assert.rejects(tilePreview(source, { repeats: 1 }), /repeats must be an integer/);
});
