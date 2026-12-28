// Lets the app import the website's card data and credit rules directly, so
// both always agree (docs/ios-app-plan.md). Only the folders that are
// shared are watched, never the website's node_modules or build output.
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const root = path.resolve(__dirname, "..");
const config = getDefaultConfig(__dirname);

config.watchFolders = [
  ...(config.watchFolders ?? []),
  path.join(root, "data"),
  path.join(root, "lib"),
  path.join(root, "public", "cards"),
];
// Shared files sit outside this folder, so packages they need (Babel's
// helpers) must come from here and not from the website's node_modules.
config.resolver.nodeModulesPaths = [path.join(__dirname, "node_modules")];

module.exports = config;
