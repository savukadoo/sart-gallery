# Source ownership and feature guidance

All code paths in this reference are relative to the SART checkout. Inspect the current implementations before relying on a historical design note.

## Where to start

| Area | Primary files | Related design notes |
| --- | --- | --- |
| Screen flow, remote focus and dialogs | `app/main.mjs`, `app/styles.css`, `app/index.html`, `app/compat.mjs` | `design/ux-review-2026-10-28.md`, `design/tizen-compatibility.md` |
| Collections, preferences and image state | `app/core.mjs`, `app/storage.mjs`, `app/uploads-manager.mjs` | `design/collections-notes.md`, `design/global-appearance.md` |
| Slideshow timing, transitions and motion | `app/slideshow.mjs`, player integration in `app/main.mjs` | `design/slideshow-effects.md` |
| Frame, mat, fit and styled exports | `app/core.mjs`, `app/main.mjs`, `app/slideshow.mjs`, `app/native-composition.mjs`, `app/styles.css` | `design/global-appearance.md`, `design/frame-references.md`, `design/mat-depth.md` |
| Phone/computer upload page | `mobile/index.html`, `mobile/mobile.mjs`, `mobile/mobile.css`, `app/mobile-shared.mjs` | `design/direct-upload.md` |
| TV upload host and pairing | `app/mobile-host.mjs`, `app/mobile-native.mjs`, `app/mobile-http.mjs`, `app/mobile-setup.mjs`, `app/mobile-identity.mjs`, `app/mobile-tls.mjs` | `design/https.md` |
| Native Samsung Art integration | `app/native-art.mjs`, `app/native-art-library.mjs`, `app/native-art-manager.mjs`, `app/native-art-worker.mjs`, `app/native-art-tls.mjs` | `design/native-art.md` |
| Find art, source configuration and batch saves | `app/find-art.mjs`, `app/find-art-sources.mjs`, `app/find-sources-manager.mjs`, `app/find-art-batch.mjs`, `app/response-limits.mjs` | `design/find-art.md` |
| Optional desktop library service and preview | `companion/server.py`, `companion/manage.mjs`, `companion/manage.css` | `README.md`, `design/https.md` |
| Packaging, prerequisites and installation | `tools/package_app.py`, `tools/samsung_ca.py`, `tools/tv.py`, `tools/tv_signing.py` | `README.md`, `CONTRIBUTING.md` |
| TV screenshots and remote input | `tools/tv_inspector.py` starts the SDK session, `tools/tv_cdp.mjs` connects to SART, `tools/tv_read.mjs` saves the screen and `tools/tv_capture.mjs` handles capture and replay | [Capture and review a TV screen](validation.md#capture-and-review-a-tv-screen), `tests/inspector-capture.test.mjs` |
| Dependency and CI checks | `tools/check_dependencies.py`, `tools/setup_ci.py`, `.github/workflows/ci.yml`, `.github/workflows/dependency-audit.yml` | `design/dependency-maintenance.md` |
| TLS source and provenance | `tools/tls/server.c`, `tools/tls/config.h`, `tools/tls/native-client.c`, `tools/tls/native-client-config.h`, `tools/build_tls.py`, `tools/build_native_art_tls.py` | `LICENSES/provenance.json`, `app/assets/tls-license.json`, `app/assets/native-art-tls-license.json` |

## Changes that cross feature boundaries

### Collections and uploads

The TV, shared browser page and optional desktop service can affect the same library. Use the current serialized storage/write path. A collection rename/move must remain consistent in the gallery, upload destination picker and management screens.

An upload is complete only after its durable TV save or verified existing-image acknowledgement. Keep the transfer identity through a retry. Distinguish a duplicate from a same-name/different-content conflict. Do not infer success from the sender finishing its data-channel writes.

The phone's text field may retain focus while its photo picker opens. Preserve explicit blur before file selection and test the native picker interaction on a real phone when that path changes. Browser automation cannot establish the operating-system picker's behaviour.

The unique local HTTPS identity and its manual trust setup are separate from Samsung developer signing certificates. Preserve identity across app updates. Do not replace browser trust with a shared private key, silently weaken certificate validation or expose photo APIs through the certificate-download setup listener.

### Frames, mats and fit

Start with the saved identifiers in `app/core.mjs`. Keep existing keys stable when changing labels. Use `normaliseLook` and `artworkLook` to resolve settings and picture overrides.

| Setting | What to check when extending it |
| --- | --- |
| `frame` | Match `FRAMES` to the moulding profiles in `app/native-composition.mjs`. Antique gold (`gilt`) differs from Sand gold (`gold`). Pale oak, Stepped sage and Slim black use `oak`, `sage` and `black`. |
| `matte` | Keep `MATTES`, `MAT_NAMES` and the double mat's `INNER_MAT` colours in sync. Deep indigo, Eucalyptus, Soft clay and Mulberry use `indigo`, `eucalyptus`, `clay` and `mulberry`. |
| `matStyle` | `MAT_STYLES` includes flat, both bevel depths, Double mat (`double`), Textured linen (`woven`) and Float mount (`float`). Natural linen (`linen`) is a colour. |
| `matWidth` | Keep `MAT_WIDTHS` aligned with `WIDTH_SCALE`. Pictures without an override inherit the shared width. An unset shared width or an invalid explicit value resolves to Standard. |

In `app/main.mjs`, follow `matDialog`, `matGrid`, `lookGrid` and `refreshMountPreviews`. Keep the column count passed to `lookGrid` consistent with the CSS grid, including `.mat-width-options`. Check navigation into incomplete rows and back to the footer when adding an option.

The global editor uses `globalLookDraft` and saves the result of `applyGlobalAppearance` in one transaction. Clear only the four shared overrides above. Keep fit and unrelated settings intact.

For a mismatch between preview and player, compare `displayMount` in the preview and `ArtworkPresenter.applyLook` after image decoding. `extendedLook` selects a cached canvas behind the moving artwork. Preserve the CSS path for older combinations and remove the painted mount when switching back. Share `nativeLookGeometry`, `nativeImagePlacement` and the mount painting functions with export. Avoid redrawing the frame on each motion tick.

**Fit image** (`contain`) preserves the full image. Extended mats follow the actual print edge, including for portraits. **Fill space** (`cover`) crops to the opening. **No mat** suppresses the paper while retaining finish and width for later. Shadow box still has its own inset.

The ordinary SART player and Samsung's native Art app are separate display paths. Keep ordinary-TV features available without native Art capability. App image filters should not be presented as verified changes to the physical panel's brightness or picture settings.

For motion changes, check a playing slideshow after closing settings and after manual next/previous navigation. Confirm movement from an actual frame/time comparison or visible hardware observation; the presence of a CSS animation or running timer is insufficient.

### Samsung Art Mode

Keep `nativeArtEligible` and the transfer worker checks. At discovery, `probeArtService` verifies the version format, mode, My Photos list and current artwork. A higher version alone says little about compatibility. Use read-only probes when choosing between hosts and keep native controls hidden on unsupported TVs.

A working preview can coexist with a refused upload. For Samsung permission error `-2`, direct the user to review pending terms in Samsung Art. Leave consent to the user and wait for a deliberate retry.

Trace `prepareNativeArtwork` in `app/main.mjs` through `renderNativeLook` and `nativeExportMatch`. The styled preview and upload use the same 3840 × 2160 JPEG. Picture brightness, contrast and slideshow motion stay in SART. The original path skips composition.

- Keep the source digest, appearance key and live Samsung photo ID checks. A TV may encode identical pixels differently. Preserve the encoded digest fallback for older entries and reject a match if the native copy was deleted.
- Preserve `nativeLookKey` compatibility. Renderer 1 covers older combinations. Renderer 2 covers the new mouldings and visible extended mats. Omit Standard width from the key. For No mat, ignore width and normalise the finish to flat in the key only. Version changed rendering recipes without invalidating unaffected copies.
- When sending or reusing a styled copy, pass `noMat` and verify both landscape and portrait Samsung mat fields before selection. Stop on failed readback. Check the selected image and Art Mode status before reporting a successful handoff.

Native-library management must distinguish eligible personal-photo records from store content. Select by stable native image identity, use authenticated bounded previews, and read back the result of a deletion. Remove only fixtures created for the current authorized test; do not treat a complete library as disposable.

### Sources and content

Find art source definitions should stay data, with explicit provider/host rules. Keep collection selection/creation in batch-save flows, long result metadata within dialog bounds, recent-search handling and a deliberate route into custom text entry. Provider changes may require parsing, rights, CSP and image-fetch tests together.

Default artwork is a catalogue of named collections. Check the current catalogue's counts and metadata when replacing images, generate matching thumbnails and retain provenance. Do not copy a user's uploaded photos into bundled assets or public screenshots.

### Build and compatibility

Edit source under `app/` and `mobile/`; regenerate `dist/widget/` instead of editing bundled output. Packaging removes module imports and concatenates a declared module order. Adding a source module requires checking that order, browser assets, workers and CSP as appropriate.

Keep the web syntax and WASM instruction baseline compatible with the oldest supported engine. Feature-detect individual APIs and partial Samsung Web API namespaces. Do not lower the declared Tizen minimum without validating the actual engine and optional transports.

Certificate acquisition happens on the development computer. The official archive is pinned and parsed as data; the cache is ignored by Git and excluded from source bundles. It is not a runtime TV download. Consult `tools/samsung_ca.py` and `NOTICE` for the current acquisition and retained-copy policy.
