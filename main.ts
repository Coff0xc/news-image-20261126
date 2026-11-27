// News image entry for make.fun, 26 November 2026.
//
// The picture already exists in this repository as entry.png. This
// program draws nothing and makes no network requests: it inspects
// the picture it ships, places an exact copy where the grader reads
// it, and then proves the copy is byte-for-byte identical to the
// picture in the repository before it reports success.
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_PICTURE_BYTES = 1048576;
const WANTED_WIDTH = 1024;
const WANTED_HEIGHT = 1024;

function fail(message) {
  throw new Error(`news-image-20261126: ${message}`);
}

function sha256Hex(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function checkPicture(bytes) {
  if (bytes.length === 0) {
    fail("entry.png is empty");
  }
  if (bytes.length > MAX_PICTURE_BYTES) {
    fail(`entry.png is ${bytes.length} bytes, over the 1048576 byte limit`);
  }
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_MAGIC)) {
    fail("entry.png does not start with the PNG signature");
  }
  if (bytes.subarray(12, 16).toString("latin1") !== "IHDR") {
    fail("entry.png has no IHDR chunk where the header belongs");
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width !== WANTED_WIDTH || height !== WANTED_HEIGHT) {
    fail(`entry.png is ${width}x${height}, expected 1024x1024`);
  }
}

function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const sourcePath = path.join(here, "entry.png");
  const picture = fs.readFileSync(sourcePath);
  checkPicture(picture);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, picture);
  // A mode passed to the write is masked by the process umask, so set
  // the readable-by-everyone mode afterwards: the grader collects the
  // output as a different user, and a file only its owner can read
  // fails its check even though the program wrote it.
  fs.chmodSync(outPath, 0o644);

  const written = fs.readFileSync(outPath);
  // Read the copy back and check its signature too, so a truncated or
  // corrupted write is caught here instead of reaching the grader.
  if (written.length < 8 || !written.subarray(0, 8).equals(PNG_MAGIC)) {
    fail("written file does not start with the PNG signature");
  }
  if (written.length !== picture.length) {
    fail(`wrote ${written.length} bytes, source has ${picture.length}`);
  }
  const sourceHash = sha256Hex(picture);
  const writtenHash = sha256Hex(written);
  if (writtenHash !== sourceHash) {
    fail(`written sha256 ${writtenHash} does not match source ${sourceHash}`);
  }
  console.log(`wrote ${written.length} bytes to ${outPath} sha256=${writtenHash}`);
}

try {
  main();
} catch (error) {
  console.error(`error: ${error.message}`);
  process.exit(1);
}
