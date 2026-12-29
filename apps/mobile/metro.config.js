const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");
const config = getDefaultConfig(__dirname);
// The mobile presentation includes the same synthetic run as the Python runner.
config.watchFolders.push(path.resolve(__dirname, "../../evaluation/results"));
module.exports = config;
