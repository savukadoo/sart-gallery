"""Check locked packages and pinned Actions' production dependencies with OSV.

Only public package names, versions and upstream references leave the machine.
Vendored C/WASM and embedded wheel libraries still need upstream advisory review.
"""
from pathlib import Path
import json
import re
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
ACTION = re.compile(r'^\s*(?:-\s*)?uses:\s*([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)(?:/[A-Za-z0-9_./-]+)?@([a-f0-9]{40})(?:\s|$)', re.M)


def check_service_url(url):
    parts = urllib.parse.urlsplit(url)
    if (parts.scheme != 'https' or parts.hostname not in {'api.osv.dev', 'raw.githubusercontent.com'}
            or parts.username or parts.password or parts.port not in (None, 443)):
        raise ValueError('Dependency checks require an official HTTPS service')


class ServiceRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, message, headers, new_url):
        check_service_url(new_url)
        return super().redirect_request(request, fp, code, message, headers, new_url)


def fetch_json(url, body=None):
    check_service_url(url)
    headers = {'User-Agent': 'SART-dependency-check', 'Accept': 'application/json'}
    if body is not None:
        headers['Content-Type'] = 'application/json'
    request = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), headers=headers)
    with urllib.request.build_opener(ServiceRedirects).open(request, timeout=30) as response:
        data = response.read(8 * 1024 * 1024 + 1)
    if len(data) > 8 * 1024 * 1024:
        raise RuntimeError('Dependency service response is too large')
    return json.loads(data)


def npm_packages(lock, production_only=False):
    packages = set()
    for path, record in lock['packages'].items():
        # Workspace links are local code, not another published npm package.
        # Their external dependencies still have normal node_modules records.
        if ('node_modules/' not in path or record.get('link')
                or (production_only and record.get('dev'))):
            continue
        if not isinstance(record.get('version'), str):
            raise RuntimeError('A locked npm dependency has no version: ' + path)
        packages.add((record.get('name', path.split('node_modules/')[-1]), record['version']))
    return packages


def action_pins(root):
    pins = set()
    for file in (root / '.github/workflows').glob('*.yml'):
        text = file.read_text()
        matches = list(ACTION.finditer(text))
        if len(matches) != len(re.findall(r'^\s*(?:-\s*)?uses:', text, re.M)):
            raise RuntimeError('Every remote Action must have a full commit pin: ' + file.name)
        pins.update((m[1], m[2]) for m in matches)
    return pins


def collect(root=ROOT):
    packages = {('npm', n, v) for n, v in npm_packages(json.loads((root / 'package-lock.json').read_text()))}
    packages.update(('PyPI', n, v) for n, v in re.findall(
        r'^([A-Za-z0-9_.-]+)==([^\s\\]+)', (root / 'requirements.lock').read_text(), re.M))
    pins = action_pins(root)
    for repository, commit in sorted(pins):
        lock = fetch_json('https://raw.githubusercontent.com/' + repository + '/' + commit + '/package-lock.json')
        packages.update(('npm', n, v) for n, v in npm_packages(lock, production_only=True))
    return sorted(packages), pins


def check(packages):
    problems = []
    # Bound batches; do not interpret a failed/incomplete service response as clean.
    for start in range(0, len(packages), 500):
        batch = packages[start:start + 500]
        queries = [{'package': {'ecosystem': e, 'name': n}, 'version': v} for e, n, v in batch]
        response = fetch_json('https://api.osv.dev/v1/querybatch', {'queries': queries})
        results = response.get('results')
        if not isinstance(results, list) or len(results) != len(batch):
            raise RuntimeError('Incomplete OSV response; dependency status is unknown')
        for package, result in zip(batch, results):
            if not isinstance(result, dict) or result.get('error') or not isinstance(result.get('vulns', []), list):
                raise RuntimeError('Invalid OSV result; dependency status is unknown')
            for vulnerability in result.get('vulns', []):
                problems.append({'ecosystem': package[0], 'name': package[1], 'version': package[2],
                                 'advisory': vulnerability['id']})
    if problems:
        raise RuntimeError('Dependency advisories require review: ' + json.dumps(problems, sort_keys=True))


if __name__ == '__main__':
    packages, pins = collect()
    check(packages)
    print(json.dumps({'passed': True, 'packageVersionsChecked': len(packages),
                      'remoteActionCommitsChecked': len(pins)}, indent=2))
