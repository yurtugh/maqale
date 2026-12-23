# Maqale

Maqale is an Apple Silicon Mac app for creating Uyghur and English magazine articles. Import public HTTPS links or local files, review the extracted text, and edit the article before choosing a cover, interior layout and print palette. Drafts live in the app’s local Library. Use Settings → Library to back up drafts or import a prototype backup.

Cover studio proposes an environmental view, a subject study and a close detail. Review the editable article excerpts and the actual prompts before generating. Each option runs a separate Codex ImageGen request using the signed-in CLI. Generation can take several minutes. The original PNG files and briefs are saved in Documents/Maqale/Artwork. A draft keeps the latest set of options and its selected photo. Inspect lettering clearance, faces, uniforms and insignia before publishing.

## Development

Use a current Node.js installation on macOS with npm. Run `npm ci` and `npm start`. The renderer is built by esbuild. Electron runs a sandboxed renderer and exposes specific native actions through the preload bridge. Article extraction uses Mozilla Readability. The app can export PDF, HTML, text, editable JSON and ZIP collections of HTML articles.

The repository includes a type-only development build. The production pack with the font files, branding, artwork and article excerpts stays on the design Mac. There, run `node collect.cjs` to refresh assets from the local magazine master and adjacent prototype folder. The three local Airborne images are included if present. Set `MAQALE_PORTABLE=1` to exercise the basic build on that Mac.

To package the Mac build, ensure Electron has initialized with `node -p "require('electron')"` and install the Playwright Chromium browser for icon rendering. Run `npm run pack`. The locally signed app is in dist/mac-arm64. This build has no Apple notarization or automatic updates.

## Verification

- `npm test` exercises settings, layout previews, pagination, reloading, native PDF creation and a public HTTPS import in a temporary profile.
- `node tests/exports.cjs` exercises standalone HTML, plain text, editable files and batch ZIP export. Set LEGACY_TEST to a prototype backup fixture to exercise imports.
- `node tests/choices.cjs` uses local Airborne images to replay three responses and checks selection, backup and restore. It needs the local examples.
- `node tests/package.cjs` checks the packaged Mac build with a temporary profile.
- `node tests/live-art.mjs` explicitly sends the demonstration brief and sample excerpts to Codex for three new images. This uses the account’s ImageGen allowance. It is separate from automated tests.

## Editorial references

[Alex Hunting Studio’s Sabato redesign](https://alexhunting.studio/blogs/projects/sabato) informed the title-length bands. [Design Sense](https://pagesthemagazine.com/wp-content/uploads/2017/08/Skelton_Sum17.pdf) informed the balance of photography, headlines and white space. The palette roles keep paper, ink and accent colors independent of the app theme.
