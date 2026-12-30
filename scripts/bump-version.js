// Sets the same version in every package of the workspace.
// Usage: node ./scripts/bump-version.js 6.7.1
const fs = require("fs");
const path = require("path");

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$/.test(version || "")) {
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
