# Dependency maintenance

The TV widget, optional desktop tools and CI have different dependencies. Keep their results separate when reviewing an update. A clean package scan is useful evidence; it is not proof that every possible vulnerability has been ruled out.

## Project packages

Install the locked npm packages with lifecycle scripts disabled, and install Python packages with all distribution hashes checked. `.nvmrc` selects the supported local Node release. Update it when the selected Node line receives a security release.

```sh
nvm install
nvm use
npm ci --ignore-scripts
.venv/bin/python -m pip install --require-hashes -r requirements.lock
.venv/bin/python tools/check_dependencies.py
```

The dependency check sends public package names and versions to OSV. It checks the root npm/Python locks and the production dependency lockfile of each remote Action pinned in the workflows. Missing, malformed or unsuccessful responses fail the check. It needs network access; an unavailable database must not be recorded as a clean audit. CI runs it on pushes and pull requests, and the weekly CodeQL workflow runs it as well.

When updating a package, retain the complete upstream licence text, update NOTICE and the relevant records in `LICENSES/provenance.json`, and run the full regression checks. Update both Python requirements files together. Verify the installed wheel's embedded OpenSSL version after a cryptography update; parent-package advisory databases may not reflect vulnerabilities in an embedded library.

## CI runtimes and source checkout

The public-repository workflows use Git to fetch and verify the exact event commit without a persisted credential. They do not use the checkout, setup-node or setup-python npm Actions. The change removes those Actions' dependency trees from the build path, including dependencies that still had alerts in their latest published releases.

`tools/setup_ci.py` is restricted to the Ubuntu 24.04 x64 GitHub runner. It downloads the official Node archives and the official GitHub `actions/python-versions` archives pinned in `tools/ci-runtimes.json`. It verifies compressed archive hashes before extraction, rejects unsafe archive paths and links, and installs into that job's temporary directory. It does not run upstream setup scripts, upgrade pip implicitly, use dependency caches or change another project's runtime. Its files are development tools; none are imported into the TV app.

To update the pins:

1. Check the supported Node 22 and 24 security releases and Python 3.11/3.13 patch releases.
2. Obtain Node archive hashes from the official release's `SHASUMS256.txt`. Obtain Python archive URLs from `actions/python-versions` and verify each release asset's published SHA-256 digest.
3. Review the pinned archives' layout and verify safe extraction. Keep the Ubuntu version and architecture aligned with the workflows.
4. Update `tools/ci-runtimes.json` and `.nvmrc` as applicable. Run the installer tests, the established app checks and the Linux CI jobs before publishing a release.

The CodeQL Action remains pinned to an official upstream commit with the dependency fixes following 4.39.6. Moving it requires reviewing the upstream changes and auditing its production lockfile, not just checking its release number. An override in SART's package.json cannot alter code bundled inside a remote Action.

## Shipped libraries and acceptance

Mbed TLS and the linked WASI libc/compiler builtins are compiled into the two TLS WASM modules. The QR generator is vendored JavaScript. Review their upstream advisories and provenance separately; OSV and npm/PyPI scans do not comprehensively cover all vendored C code or optional codecs in Python wheels. Keep both TLS modules, source pins, notices and build records consistent when changing their shared library.

Run logic/Python tests, real loopback TLS fixtures, build/reproducibility/licence checks and browser layout/navigation checks after dependency changes. Use a disposable library. Changes to uploaded photos, collections, saved settings, signing identities or HTTPS trust are not part of a routine package update.

Do not equate a local browser pass with physical-TV acceptance or a locally validated workflow with a completed GitHub Actions run. Record any pending Linux CI, Samsung sign-in, phone or TV checks plainly. Keep private QA records outside public source exports.
