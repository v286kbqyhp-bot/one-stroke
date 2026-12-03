import copy
import importlib.util
import json
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('editor_server', ROOT / 'scripts/editor_server.py')
server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)


class StorageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / 'levels.sqlite3'
        self.db = server.Database(self.path)
        pack = json.loads((ROOT / 'work/final-levels-1-15.json').read_text())
        self.snapshot = dict(version=2, revisitDefaultsVersion=1,
                             library=[dict(id=i, level=l) for i, l in zip(pack['levelIds'], pack['levels'])],
                             draft=dict(id=pack['draft']['id'], level=pack['draft']['level']),
                             deleted=[dict(record=dict(id='recoverable', level=pack['levels'][0]), index=0)])

    def tearDown(self):
        self.temp.cleanup()

    def test_restart_preserves_every_field_order_draft_and_recovery(self):
        self.db.write(self.snapshot, bootstrap=True)
        self.assertEqual(server.Database(self.path).read()['snapshot'], self.snapshot)

    def test_bootstrap_never_overwrites_an_existing_library(self):
        first = self.db.write(self.snapshot, bootstrap=True)
        stale = copy.deepcopy(self.snapshot)
        stale['library'] = []
        self.assertEqual(self.db.write(stale, bootstrap=True), first)

    def test_transaction_rolls_back_after_delete_if_serialization_fails(self):
        first = self.db.write(self.snapshot, bootstrap=True)
        bad = copy.deepcopy(self.snapshot)
        bad['library'][0]['level']['bad'] = {object()}
        with self.assertRaises(TypeError):
            self.db.write(bad, first['revision'], first['databaseId'])
        self.assertEqual(self.db.read(), first)

    def test_stale_window_cannot_overwrite_newer_data(self):
        first = self.db.write(self.snapshot, bootstrap=True)
        revised = copy.deepcopy(self.snapshot)
        revised['library'].reverse()
        saved = self.db.write(revised, first['revision'], first['databaseId'])
        with self.assertRaises(server.Conflict):
            self.db.write(self.snapshot, first['revision'], first['databaseId'])
        self.assertEqual(self.db.read(), saved)

    def test_simultaneous_saves_accept_exactly_one(self):
        first = self.db.write(self.snapshot, bootstrap=True)
        def save(_):
            try:
                self.db.write(self.snapshot, first['revision'], first['databaseId'])
                return 'saved'
            except server.Conflict:
                return 'conflict'
        with ThreadPoolExecutor(max_workers=2) as executor:
            self.assertCountEqual(list(executor.map(save, range(2))), ['saved', 'conflict'])


if __name__ == '__main__':
    unittest.main()
