module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // Must be last — Reanimated 4 re-exports the worklets Babel plugin.
      "react-native-reanimated/plugin",
    ],
  };
};
