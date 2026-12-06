/**
 * scripts/test-no-logging.ts — Verifies that no route logs request bodies or
 * image data. Checks that console.log/console.error are not called with
 * request bodies inside the API route modules.
 *
 * Run with: npx tsx scripts/test-no-logging.ts
 */

import fs from "fs";
import path from "path";

const ROUTE_FILES = [
  path.join(process.cwd(), "app/api/extract/route.ts"),
  path.join(process.cwd(), "app/api/explain/route.ts"),
  path.join(process.cwd(), "app/api/match/route.ts"),
];

// Patterns that would indicate logging of request bodies/image data.
const LOGGING_PATTERNS = [
  /console\.(log|error|warn|info|debug)\(.*req/i,
  /console\.(log|error|warn|info|debug)\(.*body/i,
  /console\.(log|error|warn|info|debug)\(.*imageBase64/i,
  /console\.(log|error|warn|info|debug)\(.*image/i,
  /console\.(log|error|warn|info|debug)\(.*JSON\.stringify/i,
];

let failed = false;

for (const file of ROUTE_FILES) {
  if (!fs.existsSync(file)) {
    console.log(`SKIP (not found): ${file}`);
    continue;
  }

  const content = fs.readFileSync(file, "utf8");
  const lines = content.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pattern of LOGGING_PATTERNS) {
      if (pattern.test(line)) {
        console.log(
          `FAIL: ${file}:${i + 1} — possible logging of request data: ${line.trim()}`
        );
        failed = true;
      }
    }
  }
}

// Check that "never log" comments exist.
for (const file of ROUTE_FILES) {
  if (!fs.existsSync(file)) continue;
  const content = fs.readFileSync(file, "utf8");
  if (!/never log/i.test(content)) {
    console.log(
      `WARN: ${file} — no "never log" comment found. Consider adding one.`
    );
  }
}

if (failed) {
  console.log("\nRESULT: FAIL — logging of request data detected.");
  process.exit(1);
} else {
  console.log("\nRESULT: PASS — no request body/image logging detected.");
}
