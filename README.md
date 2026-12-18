# SART Gallery

SART Gallery lets you put a painting or a favourite photo on your Samsung TV. You don’t need The Frame.

Open **Light & Water**, choose Monet’s *Water Lilies* and press **OK**. Once the controls fade, you’re left with the painting.

![Monet’s Water Lilies in an antique gold frame with a wide indigo double mat](design/screenshots/water-lilies.png)

[Try it on your computer](#local-preview) · [Install on a TV](#install-on-a-tv) · [Get help](SUPPORT.md)

## What’s in the gallery?

There are 60 works to start with, split evenly across **Light & Water**, **Japan & China**, **Botanical Cabinet** and **Shape & Colour**. They’re all on the TV, so you can browse them offline.

<p>
  <img src="design/screenshots/collections.jpg" width="49%" alt="The four collections, with Light &amp; Water selected">
  <img src="design/screenshots/artwork.jpg" width="49%" alt="Hokusai’s The Great Wave in a pale oak frame with a narrow eucalyptus mat">
</p>

If you like a particular artist, open **Find art** and search by name. You can pick several works at once, save them to a collection and choose **Display now**. Search The Met or Artvee directly, or browse the National Gallery of Art through Wikimedia Commons. You can also add a [Wikimedia Commons category](design/find-art.md) of your own.

For a slideshow, try marking a few pictures as favourites and choosing **Play favourites**. You decide how long each picture stays up, how it changes to the next one and whether it gently pans and zooms.

## Choosing a frame and mat

Press **OK** while a picture is on screen and choose **Frame & mat**. For *The Great Wave*, try **Pale oak** with a narrow **Eucalyptus** mat and the **Textured linen** finish. For the *Water Lilies* look above, choose **Antique gold**, then **Double mat**, **Wide** and **Deep indigo**.

<p>
  <img src="design/screenshots/frame-and-mat.jpg" width="49%" alt="The frame picker with Pale oak selected for The Great Wave">
  <img src="design/screenshots/mat.png" width="49%" alt="Choosing the mat finish, width and colour for Water Lilies">
</p>

You can give each picture its own look or set one for the whole gallery under **Settings → Frame & mat for all artwork**. [See how the frame, mat and image fit work together](design/global-appearance.md).

## Adding your own photos

Open **Add photos** on the TV. Scan the QR code with your phone, or type the address into a browser on your computer. Approve the connection with the remote, then choose a collection or start a new one.

The first time you use uploads, you’ll need to [set up the TV’s certificate](design/install.md#set-up-photo-uploads) and trust it on each device you send photos from. After that, you can send photos straight from your phone with the computer switched off.

SART keeps a display copy on the TV. Your originals stay where they are. There’s no cloud library, advertising or analytics.

## If you have The Frame

On supported models, open a picture and choose **Samsung Art Mode**. Turn on **Include SART frame & mat** to keep the look you chose, right down to the width of the mat. SART makes a 4K copy with the frame and mat in the picture. If that version is already in Samsung’s **My Photos**, SART uses it again.

Samsung takes care of the display, motion sensor and sleep settings in Art Mode. You can manage those saved pictures in **Settings → Samsung Art Mode → Manage collection**. [More about Art Mode](design/native-art.md)

## Install on a TV

SART is an independent project for Samsung TVs running Tizen 6.5 or later. You build and sign the app yourself using Samsung’s Developer Mode. The installer currently supports a small number of models, so check yours before you start.

[Check your model and install SART](design/install.md) · [Compatibility notes](design/tizen-compatibility.md)

## Local preview

You can try the gallery with a keyboard before setting up a TV. You’ll need Python 3.11 or newer and a current patch release of Node.js 22 or 24. If you use nvm, run `nvm install` and `nvm use` in the project folder.

On macOS or Linux, open a terminal in the project folder and run these commands.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install --require-hashes -r requirements.lock
npm ci --ignore-scripts
.venv/bin/python tools/package_app.py
.venv/bin/python companion/server.py
```

Open [the local preview](http://127.0.0.1:8767/preview/). Use the arrow keys to move, **Enter** to select and **Esc** to go back. Press **Ctrl+C** in the terminal when you’re finished.

The first build downloads and verifies [Samsung’s public certificates](design/install.md#samsung-certificate-prerequisite). The preview runs on your computer. You’ll need a TV to try direct uploads or Samsung Art Mode.

## Help and development

On the TV, open **Settings → About → Help guide**. For a bug report, please [remove personal details from screenshots and logs](SUPPORT.md). [Report security issues privately](SECURITY.md).

[Contributing and tests](CONTRIBUTING.md) · [Engineering guide](design/engineering-handover.html) · [CI workflow](.github/workflows/ci.yml)

To see the latest test results, open **Actions → CI** on GitHub.

<details>
<summary>Rebuilding the two TLS modules on an Apple silicon Mac</summary>

The repository includes both compiled modules. To rebuild them from [the adapters and configuration](tools/tls/), verify these downloads against their SHA-256 hashes before extracting them.

1. [Mbed TLS 3.6.8](https://github.com/Mbed-TLS/mbedtls/releases/download/mbedtls-3.6.8/mbedtls-3.6.8.tar.bz2) — `bc54b818e87f49c0b3281dd85d24adaede0e63b4e822e3fbd49c005a38b9595b`. Keep the archive at `/private/tmp/sart-mbedtls-3.6.8.tar.bz2` and extract the source into `.local/tls-build/mbedtls/mbedtls-3.6.8`.
2. [WASI SDK 34.0 for ARM macOS](https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-34/wasi-sdk-34.0-arm64-macos.tar.gz) — `9c59398106b417f8f14913380fdf0097a8cc0ff4af9eb3ce0065a859e88d49e9`. Extract the SDK under `.local/tls-build/wasi/`.

```sh
.venv/bin/python tools/build_tls.py
.venv/bin/python tools/build_native_art_tls.py
.venv/bin/python tools/package_app.py
```

</details>

## Developing SART Gallery with AI

If you use Codex, the [SART Gallery maintenance skill](skills/sart-gallery-maintenance/SKILL.md) helps you find the code behind a feature and choose the right tests. For example, adding a frame affects the picker, the slideshow and the picture sent to Samsung Art Mode. The skill explains how those pieces fit together and what to check on a real TV.

<details>
<summary>Install the skill in Codex and try it</summary>

1. Clone this repository or use **Code → Download ZIP** on GitHub and unzip it. Open the project folder in Codex.
2. Paste this request into Codex to install the copy that came with the project.

   ```text
   Install the Codex skill from the local folder skills/sart-gallery-maintenance
   for my user account. Include the entire folder and check with me before
   replacing an existing copy.
   ```

3. In your next message, type `$sart-gallery-maintenance` followed by your request. If the skill doesn’t appear, restart Codex. [How Codex skills work](https://learn.chatgpt.com/docs/build-skills)

Try one of these prompts in the project folder.

- `$sart-gallery-maintenance` Add a maple frame. Keep existing frame choices intact and check the Art Mode preview.
- `$sart-gallery-maintenance` Check whether pressing Down in the mat picker skips Done. If you can reproduce it, fix the navigation and add a regression test.
- `$sart-gallery-maintenance` Check the Settings layout at 720p and 1080p, with and without Art Mode. Tell me what still needs a TV test.

The skill doesn’t grant access to your TV, GitHub account or Samsung account. Keep signing keys, device identifiers and personal photos out of commits and screenshots.

</details>

## Licence and artwork

SART’s code, documentation and original interface assets use the [GNU AGPL v3 only](LICENSE). If you distribute a build, make its corresponding source and build materials available. See sections 6 and 13 for distribution and use of modified versions over a network. Third-party components retain [their own licences](NOTICE).

The software licence doesn’t cover the artwork or your photos. See [artwork rights](ARTWORK-RIGHTS.md) and [individual credits](app/assets/provenance.json) before reusing the images. The [Artvee review](app/assets/artvee-rights-review.json) leaves some US publication dates unverified.
