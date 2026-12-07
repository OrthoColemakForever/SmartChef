#!/usr/bin/env node
// Removes the "aps-environment" entitlement (Apple's Push Notifications
// capability) that expo-notifications' autolinked config plugin adds to
// every iOS build, even though this app only ever uses LOCAL notifications
// (cooking timers) — it has no backend to send a real push from. Apple's
// free "Personal Team" signing can't provision that capability at all (it
// requires a paid Apple Developer Program membership), so without this,
// every `expo prebuild` breaks local device builds with:
//   "Personal development teams ... do not support the Push Notifications
//   capability."
//
// Run this AFTER every `npx expo prebuild` (the README documents this) —
// it has to be a separate step rather than a config plugin: a config-plugin
// version of this (tried first) ran too early, before expo-notifications'
// own autolinked plugin had added the entitlement at all, confirmed by
// logging its state at that point. Autolinked plugins (from node_modules)
// apparently don't interleave with this project's explicit app.json
// `plugins` list in a way that let a plugin reliably run "after" them, so a
// plain post-prebuild script is the reliable fix instead of fighting that
// ordering.

const fs = require("fs");
const path = require("path");
const plist = require("@expo/plist").default;

function findEntitlementsFiles(iosDir) {
  if (!fs.existsSync(iosDir)) return [];

  const found = [];
  for (const entry of fs.readdirSync(iosDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(iosDir, entry.name);
    for (const file of fs.readdirSync(dir)) {
      if (file.endsWith(".entitlements")) {
        found.push(path.join(dir, file));
      }
    }
  }
  return found;
}

const iosDir = path.join(__dirname, "..", "ios");
const entitlementsFiles = findEntitlementsFiles(iosDir);

if (entitlementsFiles.length === 0) {
  console.log(
    "strip-push-entitlement: no .entitlements file found under ios/ — did you run `npx expo prebuild` first?",
  );
  process.exit(0);
}

let changedAny = false;
for (const entitlementsPath of entitlementsFiles) {
  const raw = fs.readFileSync(entitlementsPath, "utf8");
  const parsed = plist.parse(raw);

  if ("aps-environment" in parsed) {
    delete parsed["aps-environment"];
    fs.writeFileSync(entitlementsPath, plist.build(parsed));
    console.log(`strip-push-entitlement: removed aps-environment from ${entitlementsPath}`);
    changedAny = true;
  }
}

if (!changedAny) {
  console.log("strip-push-entitlement: nothing to remove, already clean.");
}
