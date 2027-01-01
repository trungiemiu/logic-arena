import sharp from "sharp";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import cities from "../apps/web/public/backgrounds/manifest.json";
const hashes = new Set<string>();
assert.equal(new Set(cities.map((c) => c.city)).size, 100);
assert.equal(new Set(cities.map((c) => c.id)).size, 100);
let total = 0;
for (const c of cities) {
  assert(
    c.assetReady &&
      c.author &&
      c.source.startsWith("https://commons.wikimedia.org/") &&
      c.license &&
      c.attribution &&
      c.alt,
  );
  for (const image of [c.desktop, c.mobile]) {
    const data = readFileSync("apps/web/public/backgrounds/" + image.path);
    const hash = createHash("sha256").update(data).digest("hex");
    assert(!hashes.has(hash));
    hashes.add(hash);
    const { info } = await sharp(data)
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.equal(image.width, info.width);
    assert.equal(image.height, info.height);
    total += data.length;
  }
  console.log(
    c.city,
    c.desktop.width,
    c.desktop.height,
    c.mobile.width,
    c.mobile.height,
  );
}
console.log({ cities: cities.length, files: hashes.size, total });
