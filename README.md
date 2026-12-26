# Maqale

[Download Maqale for Apple Silicon and Windows x64](https://github.com/yurtugh/maqale/releases/latest)

## 0.5.4 · Image progress and in-app updates

Change image shows the current processing step and elapsed time. Close the dialog to work while Codex runs, or choose Cancel to stop it. Reopen the same photo to see its progress. A failed request keeps the prompt editable.

An Update button appears in the library when a verified update is ready. It restarts Maqale to install. You can also let the update install on quit. Failed checks can be retried in Settings without opening a browser.

## 0.5.3 · Automatic updates

Install 0.5.3 once if you have 0.5.2 or earlier. On Apple Silicon, copy Maqale.app to a writable Applications folder on the startup disk. On Windows x64 use the per-user installer.

Maqale checks for stable releases on startup and roughly every six hours while open. It downloads updates in the background and installs them when you quit. On Mac use Command-Q. Settings → Check for updates shows progress and offers Restart and update once ready. Finish any active Codex work first. Settings → Setup lets you turn off automatic downloads and installation.

The app accepts only a signed Maqale release manifest and verifies the downloaded file against its signed SHA-256 digest. This is separate from operating system signing. The Mac package is locally signed without notarization. The Windows installer is unsigned and still needs a Windows runtime test.

### Publishing updates

1. Run `npm run check:security` to review dependency advisories and test the updater, platform paths and translation. Bump the version in package.json and the lockfile. Build the Apple Silicon DMG with Maqale.app at its root and the x64 NSIS installer. Keep their versioned filenames.
2. On the release Mac run `node scripts/sign-release.cjs <release-folder>` after both files are final. The Maqale Ed25519 signing key lives outside the repository. Keep an encrypted backup of the key. Never include it in a build or upload it.
3. Run `node --test tests/updater.cjs` and `node tests/update-mac.cjs <release-folder>` against the packaged build. The latter uses a disposable profile, a simulated older version and the actual signed files.
4. Upload both installers, SHA256.txt and latest.json to the same GitHub release tagged vX.Y.Z before marking it latest. Verify the public latest/download/latest.json endpoint and both asset digests.

## 0.5.2 · Magazine typography

English articles use 14 pt Georgia with 22 pt line spacing and 13 pt in narrow columns. Inside pages use the slim YURTUGH running header.

In Text, **Magazine headline** sets the short title used on the cover, inside pages and library cards. Leave it blank to use the automatic suggestion. Maqale keeps the complete title, separate subtitle and article body in the editable project. The translation pass can suggest a concise Uyghur headline separately from the full translation. The plain text export retains the complete title.

## 0.5.1 · Magazine composition

The production asset collector imports the house master's print sizes and gradients. Automatic layouts compare five rendered headline compositions. Purely Latin drafts with stale Uyghur metadata use the English reading direction.

Website pictures are screened first on translated imports. When Fill missing images with Codex is enabled, the app can request a missing portrait cover and up to six inside images based on article length and section spacing. Fast Create retains its three candidates and can add illustrations for gaps. Original only never triggers automatic generation. Settings → ImageGen controls this behavior. Inside → Fill missing images can revisit a saved link. Review generated illustrations and source reuse rights before publication.

Run `node tests/magazine.cjs` after building to check the long Latin headline, image spacing, and replayed imports with and without usable source photography.

## 0.5 · Apple Silicon and Windows x64 preview

The Windows installer is a per-user NSIS wizard. Use the official Codex CLI, sign in with your own ChatGPT account and restart Maqale after installing Codex if needed. Ctrl+N starts a draft, Ctrl+L opens the library, Ctrl+E exports and Ctrl+P saves PDF. The app reads your own Terjiman glossary under %APPDATA% if present. Back up the Library in Settings before moving computers.

Build the unsigned Windows installer with `npm run pack:win` after npm ci and installing Playwright Chromium. For macOS use `npm run pack`. The private production assets remain separate from the source repository. Cross-build verification covered the installer archive, x64 executable, packaged sources and simulated Windows paths. Windows runtime testing is pending.

See [performance measurements](PERF.md). Run `node --test tests/platform.cjs tests/translation.mjs` for CLI paths, filenames, and translation rules. Use `node tests/search.cjs` for interactive search regressions.

## 0.4.1 · Apple Silicon preview

Click a photo in Design, enter optional direction and choose Change image. This uses one Codex ImageGen request with the selected photo, article context and the YURTUGH photo rules. Click the same photo again to restore the original. The settings icon beside Change image opens the section manager.

Start in English or Uyghur. Setup lets you pick an appearance, connect your local ChatGPT account through Codex CLI and choose an optional folder of TTF, OTF, WOFF or WOFF2 fonts. Fonts in the inspector changes the active article. Only use shareable fonts for HTML and PDF. Fast Create uses the house typefaces.

Use Edit layout to drag objects on the visible page. Arrow keys move the selection by one page pixel and Shift moves it by ten. Check warnings before export. Movement is scoped to the current page and design. Changing the text or layout can move a paragraph to another page and invalidate its manual placement. Undo and reset are available during editing. Back configures the last page and its own photograph or artwork.

Normal imports can find and screen source photographs. In Settings → ImageGen choose Off, Review and place or Recreate automatically. Review sends up to six small previews with section context to Codex for a translated import. Original-only imports keep eligible downloaded photos for manual review without an AI request. Auto recreation asks for up to three extra images and uses the subscription. Fast Create has its own three-image workflow. Inside → Change image → settings icon lets you change the assignment, edit the prompt, review generated alternatives or return to the original. Export source credits separately and verify permissions. Screening is fallible.

The desktop build includes an extract of Terjiman language guidance when packaged on a configured machine. It reads personal terms locally. It never bundles a user's glossary. Daily version checks use GitHub Releases in this repository. Downloads are manual. The local build uses ad hoc signing and has no Apple notarization.

Tests for this edition use node tests/edition.cjs, node tests/photos.cjs, and node tests/setup.cjs. Set MAQALE_TEST_FONT to an optional local test face. The photo workflow test replays responses.

## Earlier workflow

Version 0.3 brings the nine interiors into the YURTUGH house style. The main edition uses a full-width masthead, framed photography, numbered headings and a central folio. Handbook can build a short section index from headings. Open Inside to choose a separate opening image and adjust its crop.

Fast Create takes one public HTTPS article URL. It runs the Uyghur workflow, selects a composition from headline length, category and section count, and uses the local Codex connection for three image requests. The first successful result is used on the cover and the second on the opening page. This is an editable draft. Check translations, subject placement, image accuracy and page breaks before exporting. Match YURTUGH restyles an existing draft without sending a request.

 The Mac editor keeps navigation on the left and formatting on the right. Use ⌥⌘S for the navigator, ⌥⌘I for the inspector, and ⌘0 to fit the paper. The default application theme is YURTUGH.

Maqale is a desktop app for creating Uyghur and English magazine articles. Import public HTTPS links or local files, review the extracted text, and edit the article before choosing a cover, interior layout and print palette. Drafts live in the app’s local Library. Use Settings → Library to back up drafts or import a prototype backup.

Link import defaults to **Import & translate**. Codex receives cleaned text, language guidance and matching glossary entries. Maqale reads the shared Terjiman glossary and the language sections of the installed Terjiman skill on each run. It does not write back. If those local resources are absent, the Translation settings show the fallback. Use Original only to skip Codex.

A single translated article opens in Design. With several links, the queue shows results as they finish. The original stays visible in Text. Repeating a completed translation makes a copy. On cancellation, interruption or a validation error, the original is available for retry. Short articles use a translation request and a separate proofreading request. Longer articles are split at paragraph boundaries when possible, carrying terms forward. The article translator checks structure and numbers, and can request another correction. Human review remains important before publication.

Cover studio proposes an environmental view, a subject study and a close detail. Review the editable article excerpts and the actual prompts before generating. Each option runs a separate Codex ImageGen request using the signed-in CLI. Generation can take several minutes. The original PNG files and briefs are saved in Documents/Maqale/Artwork. A draft keeps the latest set of options and its selected photo. Inspect lettering clearance, faces, uniforms and insignia before publishing.

## Development

Use a current Node.js installation on macOS with npm. Run `npm ci` and `npm start`. The renderer is built by esbuild. Electron runs a sandboxed renderer and exposes specific native actions through the preload bridge. Article extraction uses Mozilla Readability. The app can export PDF, HTML, text, editable JSON and ZIP collections of HTML articles.

The repository includes a type-only development build. The production pack with the font files, branding, artwork and article excerpts stays on the design Mac. There, run `node collect.cjs` to refresh assets from the local magazine master and adjacent prototype folder. The three local Airborne images are included if present. Set `MAQALE_PORTABLE=1` to exercise the basic build on that Mac.

To package the Mac build, ensure Electron has initialized with `node -p "require('electron')"` and install the Playwright Chromium browser for icon rendering. Run `npm run pack`. The locally signed app is in dist/mac-arm64. This build has no Apple notarization.

## Verification

- With the local production pack, `node tests/fast.cjs` replays an import, translation and three image responses, verifies opening-photo selection and crop, and tests export and reopening.

- With the local production pack, run `node tests/editor.cjs` for the navigator, themes, three PDF proofs and table imports. Run `node tests/covers.cjs` for 88 gallery geometry checks.

- `npm test` exercises settings, layout previews, pagination, reloading, native PDF creation and a public HTTPS import in a temporary profile.
- `node tests/exports.cjs` exercises standalone HTML, plain text, editable files and batch ZIP export. Set LEGACY_TEST to a prototype backup fixture to exercise imports.
- `node tests/choices.cjs` uses local Airborne images to replay three responses and checks selection, backup and restore. It needs the local examples.
- `node tests/package.cjs` checks the packaged Mac build with a temporary profile.
- `node tests/live-art.mjs` explicitly sends the demonstration brief and sample excerpts to Codex for three new images. This uses the account’s ImageGen allowance. It is separate from automated tests.

- `node --test tests/translation.mjs` checks glossary matching, batching and translation validation. `node tests/translation-ui.cjs` covers recovery without a subscription call.
- `node tests/live-translation.cjs` uses the signed-in Codex subscription to translate and proofread an IANA page.

## Editorial references

[Alex Hunting Studio’s Sabato redesign](https://alexhunting.studio/blogs/projects/sabato) informed the title-length bands. [Design Sense](https://pagesthemagazine.com/wp-content/uploads/2017/08/Skelton_Sum17.pdf) informed the balance of photography, headlines and white space. The palette roles keep paper, ink and accent colors independent of the app theme.
