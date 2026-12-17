"""Install checksum-pinned official runtimes on the Ubuntu 24.04 x64 CI runner.

No npm setup Actions, dependency caches, credentials or upstream setup scripts
are used. The application does not import or ship this helper.
"""
from pathlib import Path
import argparse
import hashlib
import json
import os
import platform
import shutil
import subprocess
import tarfile
import tempfile
import time
import urllib.parse
import urllib.request

PINS = Path(__file__).with_name('ci-runtimes.json')
MAX_ARCHIVE = 160 * 1024 * 1024
ALLOWED_HOSTS = {'nodejs.org', 'github.com', 'release-assets.githubusercontent.com',
                 'objects.githubusercontent.com', 'github-releases.githubusercontent.com'}


def check_url(url):
    parts = urllib.parse.urlsplit(url)
    if (parts.scheme != 'https' or parts.hostname not in ALLOWED_HOSTS
            or parts.username or parts.password or parts.port not in (None, 443)):
        raise ValueError('Runtime downloads require an official HTTPS host')


class OfficialRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, message, headers, new_url):
        check_url(new_url)
        return super().redirect_request(request, fp, code, message, headers, new_url)


def download(record, destination):
    check_url(record['url'])
    deadline = time.monotonic() + 120
    opener = urllib.request.build_opener(OfficialRedirects)
    request = urllib.request.Request(record['url'], headers={'User-Agent': 'SART-CI'})
    size = 0
    with opener.open(request, timeout=20) as response, destination.open('wb') as output:
        while chunk := response.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_ARCHIVE or time.monotonic() > deadline:
                raise RuntimeError('Runtime download exceeded its size or time limit')
            output.write(chunk)


def extract_verified(archive, digest, destination):
    # Verify compressed bytes before parsing an archive header or writing a member.
    if hashlib.sha256(archive.read_bytes()).hexdigest() != digest:
        raise RuntimeError('Runtime archive checksum mismatch')
    with tarfile.open(archive) as source:
        members = source.getmembers()
        if len(members) > 40000 or sum(m.size for m in members) > 1536 * 1024 * 1024:
            raise RuntimeError('Runtime archive is too large')
        source.extractall(destination, members=members, filter='data')


def install(kind, record, directory):
    home = directory / (kind + '-' + record['version'])
    if home.exists():
        raise RuntimeError('Runtime destination must be new: ' + home.name)
    with tempfile.TemporaryDirectory(prefix='sart-runtime-', dir=directory) as scratch:
        scratch = Path(scratch)
        archive = scratch / 'runtime.tar'
        download(record, archive)
        unpacked = scratch / 'unpacked'
        unpacked.mkdir()
        extract_verified(archive, record['sha256'], unpacked)
        source = unpacked / ('node-v' + record['version'] + '-linux-x64') if kind == 'node' else unpacked
        binary = source / 'bin' / ('node' if kind == 'node' else 'python' + '.'.join(record['version'].split('.')[:2]))
        if not binary.is_file():
            raise RuntimeError('Official runtime layout has changed')
        shutil.move(str(source), home)
    if kind == 'python' and not (home / 'bin/python').exists():
        (home / 'bin/python').symlink_to(binary.name)
    return home


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--node', choices=('22', '24'), required=True)
    parser.add_argument('--python', choices=('3.11', '3.13'), required=True)
    args = parser.parse_args()
    if (os.environ.get('GITHUB_ACTIONS') != 'true' or platform.system() != 'Linux'
            or platform.machine() not in ('x86_64', 'AMD64')
            or 'VERSION_ID="24.04"' not in Path('/etc/os-release').read_text()):
        raise RuntimeError('This helper is only for the Ubuntu 24.04 x64 GitHub runner')
    pins = json.loads(PINS.read_text())
    directory = Path(os.environ['RUNNER_TEMP']) / 'sart-runtimes'
    directory.mkdir(exist_ok=False)
    node = install('node', pins['node'][args.node], directory)
    python = install('python', pins['python'][args.python], directory)
    env = {**os.environ, 'PATH': str(node / 'bin') + ':' + str(python / 'bin') + ':' + os.environ['PATH'],
           'LD_LIBRARY_PATH': str(python / 'lib') + (':' + os.environ['LD_LIBRARY_PATH'] if os.environ.get('LD_LIBRARY_PATH') else '')}
    for command, expected in (([str(node / 'bin/node'), '-p', 'process.versions.node'], pins['node'][args.node]['version']),
                              ([str(python / 'bin/python'), '-c', 'import platform; print(platform.python_version())'], pins['python'][args.python]['version'])):
        actual = subprocess.check_output(command, env=env, text=True).strip()
        if actual != expected:
            raise RuntimeError('Installed runtime version does not match the pin')
    with Path(os.environ['GITHUB_PATH']).open('a') as output:
        output.write(str(node / 'bin') + '\n' + str(python / 'bin') + '\n')
    with Path(os.environ['GITHUB_ENV']).open('a') as output:
        output.write('LD_LIBRARY_PATH=' + env['LD_LIBRARY_PATH'] + '\n')
    print('Verified Node ' + pins['node'][args.node]['version'] + ' and Python ' + pins['python'][args.python]['version'])


if __name__ == '__main__':
    main()
