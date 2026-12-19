// @ts-check
"use strict";
/*
 * ESLint (docs/quality-plan.md): the recommended rules over the tools, the
 * tests and the browser pages left (SQ-tool's, Mandarin OS's system page), run from the repository root (npm run lint).
 * What they found on the day the gate came is recorded in
 * tools/lint/eslint-suppressions.json (ESLint's own suppressions file) and may
 * only go down: a new finding anywhere fails, and a suppressed one that is
 * fixed fails too until `npm run lint:prune` takes it out. Rules are added
 * here as the suppressions empty, never loosened.
 */
const js = require("@eslint/js");
const globals = require("globals");

const node = {
  files: ["tools/**/*.js", "test/**/*.js", "os/test/**/*.js"],
  languageOptions: { ecmaVersion: 2024, sourceType: "commonjs", globals: { ...globals.node, ...globals.es2024 } }
};
// SQ-tool's page (sq-tool/, item 288): a page of its own in the browser, one script, served at /sq-tool/.
const sqTool = {
  files: ["sq-tool/sqtool/web/**/*.js"],
  languageOptions: { ecmaVersion: 2024, sourceType: "script", globals: { ...globals.browser, ...globals.es2024 } }
};
// Mandarin OS's system page (os/…/system-page/, item 389): a page of its own in the browser, one script, served at /.
const osPage = {
  files: ["os/mkosi.extra/usr/lib/mandarin-os/system-page/*.js"],
  languageOptions: { ecmaVersion: 2024, sourceType: "script", globals: { ...globals.browser, ...globals.es2024 } }
};
// The reference scripts the tests run both in Node and in Chromium (test/srp.js, test/biquad.js: the sign-in's and
// the room correction's, held to the server's C# by SrpTests and DspTests): a browser's `self` as well as Node's.
const bothSides = {
  files: ["test/srp.js", "test/biquad.js"],
  languageOptions: { globals: { self: "readonly" } }
};
const rules = {
  rules: {
    // An argument or a caught error left unused is the code's style here (catch (e) { /* why */ }).
    "no-unused-vars": ["error", { args: "none", caughtErrors: "none", varsIgnorePattern: "^_" }],
    "no-empty": ["error", { allowEmptyCatch: false }],
    "no-constant-condition": ["error", { checkLoops: false }],
    // Names, tags and headers are stripped of control characters on purpose (\x00-\x1f in a pattern).
    "no-control-regex": "off",
    // A browser page's script declares its own name on its window on purpose.
    "no-redeclare": ["error", { builtinGlobals: false }]
  }
};

// A function declared inside a block, in a page a browser runs (item 538). Old Safari (iOS 16, an iPad still in use)
// mishandles one in a top-level block that reads the block's let or const: "Cannot access uninitialized variable",
// thrown as the page started, and nothing after it ran. A const holding the function says the same everywhere.
const browserPages = {
  files: ["sq-tool/sqtool/web/**/*.js", "os/mkosi.extra/usr/lib/mandarin-os/system-page/*.js"],
  rules: { "no-inner-declarations": ["error", "functions", { blockScopedFunctions: "disallow" }] }
};

module.exports = [
  // .claude/: an assistant's own work copies of the repository (git-ignored), never Mandarin's code.
  { ignores: [".claude/**", "node_modules/**", "**/bin/**", "**/obj/**", "android/**", "dist/**", "docs/**", "data/**", "https:/**"] },
  js.configs.recommended,
  node,
  bothSides,
  sqTool,
  osPage,
  rules,
  browserPages
];
