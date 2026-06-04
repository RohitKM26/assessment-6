const path = require("path");
const webpack = require("webpack");

module.exports = function override(config) {
  const fallback = config.resolve.fallback || {};
  Object.assign(fallback, {
    crypto: require.resolve("crypto-browserify"),
    stream: require.resolve("stream-browserify"),
    assert: require.resolve("assert"),
    http: require.resolve("stream-http"),
    https: require.resolve("https-browserify"),
    os: require.resolve("os-browserify"),
    url: require.resolve("url"),
    "process/browser": require.resolve("process/browser"),
  });
  config.resolve.fallback = fallback;
  config.resolve.alias = {
    ...(config.resolve.alias || {}),
    // @metamask/sdk references this RN-only package even in its browser build.
    "@react-native-async-storage/async-storage": false,
    // @metamask/sdk-analytics imports openapi-fetch in a way that breaks CRA's
    // webpack interop (`(0, import_openapi_fetch.default) is not a function`
    // + TDZ). Replace it with a no-op shim — analytics aren't needed.
    "@metamask/sdk-analytics": path.resolve(
      __dirname,
      "src/shims/metamask-sdk-analytics.js"
    ),
  };
  config.ignoreWarnings = [/Failed to parse source map/];
  config.plugins = (config.plugins || []).concat([
    new webpack.ProvidePlugin({
      process: "process/browser",
      Buffer: ["buffer", "Buffer"],
    }),
  ]);
  return config;
};
