// No-op shim for @metamask/sdk-analytics.
// The real module imports openapi-fetch and breaks under CRA's webpack
// (ESM/CJS interop bug + TDZ in the minified bundle). We don't need
// telemetry, so replace it with a stub that satisfies the SDK's API.

const analytics = {
  init: () => {},
  enable: () => {},
  disable: () => {},
  track: () => {},
  setGlobalProperty: () => {},
};

module.exports = { analytics };
