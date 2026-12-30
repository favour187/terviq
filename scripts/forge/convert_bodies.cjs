// Converts Forge GLBs (Z-up, 1700 mm) to the app's models (Y-up, 1747 mm, feet at y=0).
// Usage: NODE_PATH=<dir with @gltf-transform/core, functions, sharp> node scripts/forge/convert_bodies.cjs
const path = require("path");
const { NodeIO } = require("@gltf-transform/core");
const { ALL_EXTENSIONS } = require("@gltf-transform/extensions");
const { dedup, prune, textureCompress } = require("@gltf-transform/functions");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..", "..");
const TARGET_MM = 1747, SOURCE_MM = 1700;
const NAMES = ["male_fair", "male_dark", "female_fair", "female_dark"];

(async () => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  for (const n of NAMES) {
    const doc = await io.read(path.join(ROOT, "forge/out", n + ".glb"));
    // Z-up to Y-up: rotate -90 degrees around X. Scale to the app's height.
    const s = TARGET_MM / SOURCE_MM, q = Math.SQRT1_2;
    for (const node of doc.getRoot().listNodes()) {
      if (node.getParentNode()) continue;
      node.setRotation([-q, 0, 0, q]).setScale([s, s, s]);
    }
    await doc.transform(
      dedup(),
      textureCompress({ encoder: sharp, resize: [1024, 1024], targetFormat: "webp" }),
      prune()
    );
    const out = path.join(ROOT, "public/models", "body_" + n + ".glb");
    await io.write(out, doc);
    console.log(n, "->", out);
  }
})().catch((e) => { console.error(e); process.exit(1); });
