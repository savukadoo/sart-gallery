# Installing SART Gallery on a Samsung TV

If you just want to see how the gallery works, [try the browser preview](../README.md#local-preview). You can do that without a Samsung account.

## Check your model first

The app targets Tizen 6.5 and later. The installer also checks the exact model code. Follow the [local preview setup](../README.md#local-preview) through the build step, then use the help command to see which models the installer accepts.

```sh
.venv/bin/python tools/tv.py --help
```

Compare the choices under `--model` with the model code in **About This TV**. If yours is missing, the current installer won’t connect to it. A similar model name won’t work. [How SART checks compatibility](tizen-compatibility.md)

Run the commands below from the project folder. Replace `TV_ADDRESS` with the TV’s local IP address and `REGISTERED_MODEL` with its exact model code. You can also set `SART_TV_HOST` in place of `--tv TV_ADDRESS`. Keep any local defaults in `.local/developer-targets.json` out of Git.

## Connect the TV

1. Connect the TV and your computer to the same home network.
2. Follow [Samsung’s Developer Mode instructions](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html) in the TV’s Apps screen. For **Host PC IP**, enter the address of the computer you’re using to install SART.
3. Fully restart the TV and check the connection from your computer.

```sh
.venv/bin/python tools/tv.py status --tv TV_ADDRESS --model REGISTERED_MODEL
```

If the connection fails, check the two addresses. The TV needs the computer’s address for Developer Mode. The command above needs the TV’s address.

## Sign and install

If `signing_profile_present` is true and you’re updating an existing installation, keep that profile and skip to the install command.

For a first installation on the default model, request a [Samsung signing profile](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html).

```sh
.venv/bin/python tools/tv.py certs --tv TV_ADDRESS --model REGISTERED_MODEL
```

The installer saves a temporary sign-in link in `.local/samsung-sign-in-url.txt`. Leave the command running, open that link on the same computer and sign in with Samsung. Wait for the terminal to confirm that the profile was saved.

For the other registered model, the current tool requires an existing SART author profile. Use the command below **instead of** the first certificate command. Replace `EXISTING_PROFILE` with the directory containing that profile. If you don’t have one, this installer can’t create a first profile for that model yet.

```sh
.venv/bin/python tools/tv.py certs --tv TV_ADDRESS --model REGISTERED_MODEL --reuse-author-from EXISTING_PROFILE
```

Build the app if you haven’t already, then install and open it.

```sh
.venv/bin/python tools/package_app.py
.venv/bin/python tools/tv.py install --tv TV_ADDRESS --model REGISTERED_MODEL
.venv/bin/python tools/tv.py launch --tv TV_ADDRESS --model REGISTERED_MODEL
```

**For updates**, keep your signing profile, build the new version and install it over the existing app. Uninstalling can erase your photos, preferences and upload certificate. Back up the private `.local/` folder securely and keep it off GitHub.

## Set up photo uploads

Skip this section if you only want to display the included art or use **Find art**. The upload page uses a certificate specific to your TV. It’s separate from the Samsung certificates used to build and sign SART.

### On your computer

After installation, start the TV inspector in one terminal and leave it running.

```sh
.venv/bin/python tools/tv_inspector.py --tv TV_ADDRESS --model REGISTERED_MODEL --port 9223
```

Once SART is open, run the following in a second terminal from the same project folder. The first command prepares the TV’s public certificate. The second closes the inspector and returns SART to normal use. Run the stop command even if setup fails.

```sh
node tools/tv_https_setup.mjs --tv TV_ADDRESS --model REGISTERED_MODEL --port 9223
.venv/bin/python tools/tv_inspector.py --stop --tv TV_ADDRESS --model REGISTERED_MODEL
```

### On each phone, tablet or computer

1. On the TV, choose **Add photos → Set up this device**. Scan the setup QR code or open the displayed setup address.
2. Download the public certificate. This setup page uses HTTP. **Compare the certificate’s SHA-256 fingerprint with Certificate details on the TV before trusting it.** Stop if they differ or you can’t verify the fingerprint.
3. Install and trust the verified certificate on the sending device. See the [device instructions](https.md#identity-and-manual-trust).
4. On the TV, choose **Back to connection**. Scan the connection QR code, or use the HTTPS address and code. Approve the matching device with your remote.
5. Pick a collection, choose your photos and keep both screens open until the TV confirms the transfer.

The TV hosts the upload page. Pairing uses HTTPS and photos travel directly over WebRTC. You can switch off the development computer after setup. You’ll need it again to renew the certificate or if the TV’s IP address changes. [How uploads and renewals work](https.md)

## Samsung certificate prerequisite

The first build downloads the [official Samsung Certificate Extension 2.0.75](https://download.tizen.org/sdk/extensions/tizen-certificate-extension_2.0.75.zip) (about 44 MB). Review Samsung’s licence terms in the archive’s `pkg_list_ubuntu-64` manifest before use.

The build tool checks the archive’s SHA-256 hash and keeps the two public CA certificates, the licence manifest and a source record under `.local/samsung-ca/2.0.75/`. It doesn’t run any SDK software. Subsequent builds recheck these files and can run offline.

If you already have the official ZIP, you can prepare the cache yourself.

```sh
.venv/bin/python tools/samsung_ca.py --archive /path/to/tizen-certificate-extension_2.0.75.zip
.venv/bin/python tools/samsung_ca.py --check
```

An altered or incomplete cache stops the build. Supply the official archive again or run `.venv/bin/python tools/samsung_ca.py --refresh` to fetch a verified copy.

The older public copies in `vendor/aerotizen/ca/` remain in the source tree. The build and signing tools use only the verified cache. Samsung’s certificates have separate terms, and downloading them for a build doesn’t establish permission to redistribute them. See [NOTICE](../NOTICE).
