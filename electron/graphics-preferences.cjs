const fs = require("node:fs");
const path = require("node:path");

function normalizeGraphicsPreferences(value) {
  const mode = value?.graphicsMode;
  return {
    graphicsMode: mode === "performance" || mode === "balanced" ? mode : "quality",
    customCursor: value?.customCursor !== false,
  };
}

function readGraphicsPreferences(file, legacy) {
  try {
    return normalizeGraphicsPreferences(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return normalizeGraphicsPreferences(legacy);
  }
}

function writeGraphicsPreferences(file, current, patch) {
  const next = normalizeGraphicsPreferences({ ...current, ...patch });
  const temporary = file + ".tmp";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(temporary, JSON.stringify(next), { flush: true });
    fs.renameSync(temporary, file);
  } catch (error) {
    try { fs.unlinkSync(temporary); } catch { /* Preserve the original error. */ }
    throw error;
  }
  return next;
}

module.exports = { readGraphicsPreferences, writeGraphicsPreferences };
