"""Regression checks for fail-closed dependency monitoring."""
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import check_dependencies as deps


class DependencyChecks(unittest.TestCase):
    def test_service_redirects_cannot_downgrade_or_leave_the_official_hosts(self):
        handler = deps.ServiceRedirects()
        for url in ('http://api.osv.dev/result', 'https://example.invalid/result',
                    'https://user:password@raw.githubusercontent.com/result'):
            with self.subTest(url=url), self.assertRaises(ValueError):
                handler.redirect_request(None, None, 302, 'redirect', {}, url)

    def test_action_production_dependencies_exclude_development_only_records(self):
        lock = {'packages': {'': {'name': 'fixture'}, 'node_modules/runtime': {'version': '1'},
                             'node_modules/dev': {'version': '2', 'dev': True},
                             'node_modules/workspace': {'link': True, 'resolved': 'workspace'},
                             'workspace': {'name': 'local-code'},
                             'node_modules/a/node_modules/runtime': {'version': '3'}}}
        self.assertEqual(deps.npm_packages(lock, production_only=True), {('runtime', '1'), ('runtime', '3')})

    def test_mutable_or_missing_action_pins_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            folder = root / '.github/workflows'
            folder.mkdir(parents=True)
            file = folder / 'check.yml'
            for action in ('actions/checkout@main', 'actions/checkout@v7', './local-action'):
                file.write_text('steps:\n  - uses: ' + action + '\n')
                with self.assertRaisesRegex(RuntimeError, 'full commit pin'):
                    deps.action_pins(root)
            file.write_text('steps:\n  - uses: example/action/init@' + 'a' * 40 + ' # reviewed\n')
            self.assertEqual(deps.action_pins(root), {('example/action', 'a' * 40)})

    def test_network_failure_or_incomplete_reply_never_passes(self):
        packages = [('npm', 'fixture', '1')]
        for reply in ({}, {'results': []}, {'results': [{'error': 'unavailable'}]}):
            with patch.object(deps, 'fetch_json', return_value=reply):
                with self.assertRaises(RuntimeError):
                    deps.check(packages)
        with patch.object(deps, 'fetch_json', side_effect=OSError('network down')):
            with self.assertRaises(OSError):
                deps.check(packages)

    def test_known_advisories_fail_and_empty_results_pass(self):
        packages = [('PyPI', 'fixture', '1')]
        with patch.object(deps, 'fetch_json', return_value={'results': [{'vulns': [{'id': 'TEST-ADVISORY'}]}]}):
            with self.assertRaisesRegex(RuntimeError, 'TEST-ADVISORY'):
                deps.check(packages)
        with patch.object(deps, 'fetch_json', return_value={'results': [{}]}):
            deps.check(packages)
