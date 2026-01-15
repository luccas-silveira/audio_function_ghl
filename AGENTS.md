# Repository Guidelines

## Project Structure and Module Organization
- `audio_function.js` is the primary browser-injected widget (IIFE).
- `audio_function_with_fallback.js` is a reference snippet for alternate conversion fallback.
- `test_*.js` are Node-based console checks for URL parsing, payloads, and UX flow.
- `test_codec_support.html` is a browser-only codec support probe.
- Docs live at `CHANGELOG.md`, `BUGFIX_ENCODING_ERROR.md`, `UX_IMPROVEMENTS.md`, and `CLAUDE.md`.

## Build, Test, and Development Commands
There is no build step; the script is intended for direct browser injection.
- Manual run: load `audio_function.js` via a browser extension or DevTools snippet.
- Node checks:
  - `node test_url_extraction.js` (URL parsing logic)
  - `node test_api_payload.js` (API payload shape)
  - `node test_real_send.js` (full flow simulation)
  - `node test_ux_improvements.js` (UX state output)
- Browser check: open `test_codec_support.html` in a modern browser.

## Coding Style and Naming Conventions
- Indent with 4 spaces, keep semicolons, and prefer single quotes for strings.
- Use `const` by default and `let` only when reassigned.
- Constants use SCREAMING_SNAKE_CASE (example: `MAX_RECORDING_SECONDS`).
- Functions and variables use camelCase (example: `extractIdsFromPath`).
- Preserve the IIFE wrapper and the `window.__mugcarAudioRecorderInstalled` guard.

## Testing Guidelines
- There is no test framework; scripts print assertions to the console.
- Naming: `test_*.js` for Node and `test_*.html` for browser.
- When changing behavior, update or add a test script and note manual steps in the PR.

## Commit and Pull Request Guidelines
- No git history is present in this checkout; use short, imperative subjects (example: "Fix upload error") or Conventional Commits if the team prefers.
- PRs should include a clear description, test commands run, and screenshots or a short recording for UI changes.
- Update `CHANGELOG.md` for user-facing behavior changes.

## Security and Configuration
- `LOCATION_CONFIG` contains API tokens; avoid committing real secrets and mask tokens in logs or examples.
- `lamejs` is expected as a global dependency on the target page; document any changes to that assumption.
