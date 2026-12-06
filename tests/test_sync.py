import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from scripts import sync


class SyncTests(unittest.TestCase):
    def test_same_task_has_stable_key(self):
        p = {"contestId": 17, "index": "A", "name": "Example"}
        self.assertEqual(sync.cf_problem(p)["id"], "17/A")
        self.assertEqual(sync.cf_problem(p)["url"], "https://codeforces.com/problemset/problem/17/A")

    def test_failed_source_retains_data_and_timestamp(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory) / "data.json"
            old = {"data": [], "updated": 42, "owner": ""}
            out.write_text(json.dumps({"sources": {"ccEvents": old}}))
            with patch.object(sync, "OUTPUT", out), patch.object(sync, "get", side_effect=ValueError("offline")), patch.object(sync, "cf", side_effect=ValueError("offline")), patch.dict("os.environ", {"ALGOTRAIL_PREVIOUS_SNAPSHOT": ""}):
                self.assertEqual(sync.refresh(), 1)
            saved = json.loads(out.read_text())["sources"]["ccEvents"]
            self.assertEqual(saved["updated"], 42)
            self.assertEqual(saved["data"], [])
            self.assertEqual(saved["error"], "offline")

    def test_profile_change_clears_old_accounts(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory) / "data.json"
            out.write_text(json.dumps({"sources": {"cfActivity": {"owner": "other", "data": {"problems": [1]}, "updated": 1}}}))
            with patch.object(sync, "OUTPUT", out), patch.object(sync, "get", side_effect=ValueError("offline")), patch.object(sync, "cf", side_effect=ValueError("offline")), patch.dict("os.environ", {"ALGOTRAIL_PREVIOUS_SNAPSHOT": ""}):
                sync.refresh()
            self.assertIsNone(json.loads(out.read_text())["sources"]["cfActivity"]["data"])

    def test_contest_eligibility_uses_published_wording(self):
        self.assertEqual(sync.cf_eligibility("Test (Rated for Div. 2)"), "Rated for Div. 2")
        self.assertEqual(sync.cf_eligibility("Test round"), "See rules")
