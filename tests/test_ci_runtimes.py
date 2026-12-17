"""Security boundaries for the small CI runtime installer; no network required."""
from pathlib import Path
import hashlib
import io
import json
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import setup_ci


class RuntimeArchiveTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def archive(self, name, link=None):
        path = self.root / 'fixture.tar.gz'
        with tarfile.open(path, 'w:gz') as archive:
            info = tarfile.TarInfo(name)
            if link:
                info.type = tarfile.SYMTYPE
                info.linkname = link
                archive.addfile(info)
            else:
                info.size = 5
                archive.addfile(info, io.BytesIO(b'bytes'))
        return path, hashlib.sha256(path.read_bytes()).hexdigest()

    def test_checksum_failure_precedes_archive_parsing(self):
        archive, _ = self.archive('safe')
        with patch.object(setup_ci.tarfile, 'open', side_effect=AssertionError('must not parse')):
            with self.assertRaisesRegex(RuntimeError, 'checksum mismatch'):
                setup_ci.extract_verified(archive, '0' * 64, self.root / 'out')

    def test_verified_archive_extracts_and_escape_is_rejected(self):
        archive, digest = self.archive('bin/program')
        setup_ci.extract_verified(archive, digest, self.root / 'out')
        self.assertEqual((self.root / 'out/bin/program').read_bytes(), b'bytes')
        archive, digest = self.archive('../outside')
        with self.assertRaises(tarfile.FilterError):
            setup_ci.extract_verified(archive, digest, self.root / 'out')
        self.assertFalse((self.root / 'outside').exists())

    def test_symlink_outside_installation_is_rejected(self):
        archive, digest = self.archive('escape', '../outside')
        with self.assertRaises(tarfile.FilterError):
            setup_ci.extract_verified(archive, digest, self.root / 'out')

    def test_runtime_download_host_and_scheme_are_restricted(self):
        setup_ci.check_url('https://nodejs.org/dist/v24.24.0/node.tar.xz')
        setup_ci.check_url('https://release-assets.githubusercontent.com/asset')
        for url in ('http://nodejs.org/runtime', 'https://example.invalid/runtime',
                    'https://user:password@github.com/runtime', 'https://github.com:444/runtime'):
            with self.subTest(url=url), self.assertRaises(ValueError):
                setup_ci.check_url(url)

    def test_existing_destination_is_never_overwritten(self):
        directory = self.root / 'node-24.24.0'
        directory.mkdir()
        sentinel = directory / 'sentinel'
        sentinel.write_text('keep')
        with self.assertRaisesRegex(RuntimeError, 'must be new'):
            setup_ci.install('node', {'version': '24.24.0'}, self.root)
        self.assertEqual(sentinel.read_text(), 'keep')

    def test_runtime_pins_use_official_sources_and_full_hashes(self):
        pins = json.loads(setup_ci.PINS.read_text())
        self.assertEqual(set(pins['node']), {'22', '24'})
        self.assertEqual(set(pins['python']), {'3.11', '3.13'})
        for kind, versions in pins.items():
            for series, record in versions.items():
                self.assertTrue(record['version'].startswith(series + '.'))
                setup_ci.check_url(record['url'])
                self.assertRegex(record['sha256'], r'^[a-f0-9]{64}$')
                self.assertIn('nodejs.org/dist/' if kind == 'node' else 'github.com/actions/python-versions/releases/download/', record['url'])
