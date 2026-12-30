// Sets the same version in every package of the workspace.
// Usage: node ./scripts/bump-version.js 6.7.1
const fs = require("fs");
const path = require("path");

const version = process.argv[2];
// https://semver.org/#is-there-a-suggested-regular-expression-regex-to-check-a-semver-string (without build metadata)
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*)?$/;
if (!SEMVER.test(version || "")) {
  console.error(`Invalid version: ${version}`);
  process.exit(1);
}

const packagesDir = path.resolve(__dirname, "../packages");
for (const dir of fs.readdirSync(packagesDir)) {
  const file = path.join(packagesDir, dir, "package.json");
  if (!fs.existsSync(file))
    continue;
  const content = fs.readFileSync(file, "utf8");
  const oldVersion = JSON.parse(content).version;
  const newContent = content.replace(`"version": "${oldVersion}"`, `"version": "${version}"`);
  if (JSON.parse(newContent).version !== version) {
    console.error(`Can't update version in ${file}`);
    process.exit(1);
  }
  fs.writeFileSync(file, newContent);
  console.log(`${dir}: ${oldVersion} -> ${version}`);
}
