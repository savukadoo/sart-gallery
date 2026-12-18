# Validation and delivery

Resolve commands against the SART checkout. Choose checks for the affected behaviour; do not rerun unrelated hardware tests merely because the skill lists them.

## Local build and regression checks

Use the supported Python/Node versions and locked dependencies from `README.md`. Prepare the official Samsung CA prerequisite with `tools/samsung_ca.py`; a valid cache supports offline builds. For network-restricted setup, use its documented `--archive` option. Do not copy retained vendor certificates into place to bypass acquisition or integrity checks.

The usual checks are:

```sh
.venv/bin/python -B tools/package_app.py
npm test
npm run check
.venv/bin/python -B -m unittest discover -s tests -p 'test_*.py'
.venv/bin/python -B tools/check_reproducible.py
.venv/bin/python -B tools/check_repository.py --tracked
```

Use a focused suite first when investigating a failure. Some TLS/callback tests need loopback sockets; a sandbox refusing a listener is an environment failure, not evidence that the implementation failed. Request only the execution access needed for the authorized test and do not weaken transport checks.

Relevant test entrypoints include:

| Change | Useful checks |
| --- | --- |
| Upload transport, setup or identity | `tests/mobile.test.mjs`, `tests/mobile-server.test.mjs`, `tests/mobile-setup.test.mjs`, `tests/test_security.py` |
| Frame, mat, width or fit | `tests/core.test.mjs`, `tests/collections.test.mjs`, `tests/native-composition.test.mjs`, `tests/framing-browser.mjs` |
| Native Art or styled export | `tests/native-art.test.mjs`, `tests/native-art-library.test.mjs`, `tests/native-art-tls.test.mjs`, `tests/native-composition.test.mjs`, `tests/framing-browser.mjs`. The separate `tests/native-composition-browser.mjs` fixture has its own setup. |
| Collections, moves or removals | `tests/collections.test.mjs`, `tests/uploads.test.mjs`, `tests/collection-move-browser.mjs`, `tests/uploads-manager-browser.mjs` |
| Find art, sources or batch save | `tests/find-art.test.mjs`, `tests/find-art-sources.test.mjs`, `tests/find-art-batch.test.mjs`, `tests/test_artvee_preview.py`, source-manager browser scripts |
| Slideshow motion | `tests/slideshow-motion.test.mjs`, visible playing-slideshow checks |
| TV screenshot tooling | `node --test tests/inspector-capture.test.mjs` covers capture, replay and cleanup with a simulated inspector. Check the affected screen on an authorized TV separately. |
| Signing, CA preparation or sign-in | `tests/test_samsung_ca.py`, `tests/test_samsung_login.py`, `tests/test_tv_development.py` |
| Public export or privacy rules | `tests/test_public_privacy.py`, `tools/check_repository.py --tracked`, inspection of staged files and source-bundle contents |

Browser scripts have their own fixture/setup requirements. Read the chosen script and existing runners instead of assuming every script is covered by `npm test` or invoking a live-TV script as a browser fixture.

## Visual and remote acceptance

Build the current preview with `tools/package_app.py`. Run `.venv/bin/python -B tools/run_browser_checks.py` for both `tests/settings-layout-browser.mjs` and `tests/framing-browser.mjs` against an isolated loopback gallery. Follow `CONTRIBUTING.md` for browser setup. The framing suite runs the real renderer with a simulated Samsung transport. Review its screenshots in `SART_QA_OUTPUT` or the default `.local/qa/framing-browser/`.

Inspect the affected flow at 1920 × 1080 and 1280 × 720, with and without native Art capability where applicable. Include:

- D-pad focus into, across and out of a dialog; Done, Cancel and Back; restoration to a sensible control.
- Long titles/names and enough collections/images to exercise scrolling. Return from the last row to the header.
- Consistent dialog geometry, visible focus rings and controls remaining within safe insets.
- Find art opening without unsolicited keyboard capture. With a system keyboard open, check that search/cancel remain visible and that editing can be exited.
- Saved-state readback after a move, removal, retry, appearance change or update.

Browser screenshots and fixture flags establish browser behaviour only. Native Samsung IME, physical phone pickers, foreground playback, panel appearance and native Art handoff require the corresponding real device. State an unavailable acceptance path explicitly rather than treating simulated success as hardware acceptance.

### Check a frame or mat change

1. Open a picture without a width override. Check that it inherits Standard on a fresh library and Wide when Wide is shared. Use the remote to reach the last frame, move through Finish → Width → Colour, and reach No mat and Done. Restore a colour and confirm the previous width and finish return.
2. Compare a portrait and a landscape with Fit image and Fill space. Check the opening, corners, shadows and cropped edges in preview and playback. Switch back to an older style and check for a leftover painted frame. Reopen the picture after reload.
3. In Settings, cancel a draft and check that the picture still has its own look. Apply a different draft to all artwork in a disposable library. Verify all four shared fields change and each picture retains its fit.
4. Check the styled 4K preview against the player and compare with the original option. A repeat send should reuse the live copy. A visible width change should produce a distinct style. Changing width under No mat should leave its identity unchanged. On a supported TV, check the native result for a second mat. On an unsupported TV, confirm the SART controls still work and native actions stay hidden.

Extend the explicit width cases in `tests/native-composition.test.mjs` and `tests/framing-browser.mjs` when adding a size. The framing suite simulates one send to an empty library. For reuse, check the matching tests and the separate `tests/native-composition-browser.mjs` scenario that shows the same style twice with one save.

### README images

Run `.venv/bin/python -B tools/run_browser_checks.py --screenshots` only when refreshing the public images. This runs `tests/documentation-screenshots.mjs` instead of the layout suites. It replaces `collections.jpg`, `frame-and-mat.jpg` and `artwork.jpg` under `design/screenshots/`. Review `water-lilies.png` and `mat.png` separately. Check all changed pictures, metadata and README captions before staging. Use only demo artwork and keep raw hardware evidence private.

## Authorized TV testing

Use only the target and access authorized for the current task. Obtain addresses and signing profiles from operator input or private local configuration, never from this skill. Use the current `tools/tv.py` and inspector interface; preserve its exact model/identity checks and Samsung author identity.

Before an update, capture private counts and state digests for saved images, collections, preferences and HTTPS identity. Install over the existing app and compare those values afterwards. Do not publish the underlying library or identifiers. A successful installation, a running process, foreground visibility and observed feature behaviour are separate findings.

For destructive test coverage, use a clearly identified synthetic item and verify unrelated items remain. For native Art, verify upload, thumbnail, selected image and mode state as separate operations. Clean up that test's own fixtures and temporary inspector/listeners, and leave the user's app/data in the requested state. Stop when identity, certificate or state readback is inconsistent.

### Capture and review a TV screen

For a layout change, repeat the same remote actions on The Frame and Crystal when both are authorized and available. Compare the same artwork, fit, focus and scroll position. Check the extra Samsung Art controls on supported TVs and the space left on TVs without them.

1. Use the temporary SART SDK inspector for the intended TV. Starting `tools/tv_inspector.py` relaunches the app. Confirm `--tv` and `--model` against the private configuration before starting it, then navigate to the affected screen. Export `SART_INSPECTOR_PORT` with the session's forwarded loopback port (`localPort`). Keep SART visible and let transitions finish.
2. From the checkout root, save each view in a fresh private directory. The filenames repeat, so a failed run in an old directory can leave a misleading PNG.

   ```sh
   test -n "$SART_INSPECTOR_PORT" &&
     mkdir -p .local/qa &&
     shot_dir=$(mktemp -d .local/qa/screen.XXXXXX) &&
     printf '%s\n' "$shot_dir" &&
     SART_QA_OUTPUT="$shot_dir" node tools/tv_read.mjs
   ```

3. Check for a zero exit status and open `tv-runtime.json` in the printed directory. Require `visibility` to be `visible`, check the intended screen and compare the PNG dimensions with the reported viewport. Record `captureMethod` with the result. A background page, capture error or missing image leaves the visual check pending.
4. Open `tv-gallery.png` at full resolution. Inspect the entire focus ring, text, buttons, dialog edges and alignment. Check frame corners, mat width and bevels against the artwork. Repeat after scrolling back to the top or returning from a dialog. After a fix, reproduce the same state and compare the two images.
5. Stop the inspector you started with `--stop` for the same target and model. Check that the session closed and the TV returned to the intended state. Keep screenshots, runtime JSON and inspector logs private. They may contain photos, names, device details or pairing codes.

**If the screenshot stalls.** The standard full PNG request tries `page` first. On timeout or an invalid PNG, the tool automatically tries `paint-replay` using the TV's own drawing commands. For frame previews, `paint-replay-with-canvases` briefly substitutes lossless stills and restores the canvases before replay. If the tool cannot record one complete layer, pause motion, wait for overlays to settle and retry the same view. Report a remaining failure and request a photo if needed.

**What still needs a physical check.** The PNG shows SART's rendered view. Verify Samsung's keyboard over the search controls, native Art Mode handoff, panel brightness, contrast and physical edge cropping on the display. Observe motion over time. A single still cannot establish slideshow timing or pan and zoom.

## Publication and skill maintenance

When publication is authorized, inspect the exact staged/committed files and the selected remote. Use the standalone SART repository; do not include surrounding workspace history or other projects. Do not introduce account-wide authentication when repository-scoped access is the established requirement. Clear temporary private authentication material when its work is complete.

Run the public-boundary/privacy check and inspect source archives if producing them. `tools/public_files.py` defines what is exported, including this skill. Keep downloaded caches, profiles, private diagnostics, personal photos and hardware scripts outside that boundary. A normal deletion commit does not erase older history; do not rewrite published history without explicit authorization and a concrete plan.

The current repository checker scans working-tree content and checks indexed paths. It does not scan the indexed or committed blob contents. Review `git diff --cached --name-status` and `git diff --cached --check`; inspect staged bytes with commands such as `git show :README.md` and committed bytes with `git show HEAD:README.md`. For a complete committed-tree audit, inspect an isolated clean checkout of the exact commit and supplement the content scan with configured private identifiers kept only in private local records. Use NUL-delimited Git path lists (`git ls-tree -r --name-only -z HEAD`) so accented filenames are not misread. Check commit author/committer metadata as well as files.

Preserve software notices, artwork provenance and the distinction between public certificates and private keys. A privacy pass does not establish third-party redistribution permission. Read the current `NOTICE` and prerequisite policy rather than assuming a certificate is AGPL/MIT because a helper is.

After a push, verify the remote commit. If using a one-time deploy key, remove that exact key from the repository and clear the local identity as soon as the Git operation ends, including on failure. Verify removal before waiting for CI. Check both runtime combinations and Browser layout for the pushed commit. The scheduled dependency audit runs separately. Keep CI, Samsung store certification and hardware acceptance distinct.

The skill's instructions, references, metadata and examples must remain free of personal/device information. Resolve links, validate the skill structure with the skill-authoring tools available in the maintenance environment, and forward-test substantial changes on a realistic read-only task. When syncing a local installation, compare the full skill directory with the published commit, including references and UI metadata. Keep evaluation artifacts private and outside source exports. Report actual checks and remaining limits concisely.
