import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path("scripts").resolve()))
import monitoring


class Monitoring(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.canals = json.loads(Path("web/public/data/basin.json").read_text())["canals"]
        cls.raw = Path("target/sources/achipia-12.pdf").read_bytes()
        cls.data = monitoring.snapshot(cls.raw, cls.canals)

    def test_rounds(self):
        stations = self.data["stations"]
        self.assertEqual(set(stations), {"MAL","BC7","LAG","EBA"})
        readings = [sample for station in stations.values() for sample in station["samples"]]
        self.assertEqual(len(readings), 8)
        self.assertTrue(all(len(s["values"]) == 9 for s in readings))
        early, late = stations["MAL"]["samples"]
        self.assertEqual(early["values"]["Cd"], "<0.00004")
        self.assertEqual(early["values"]["CE"], "1359")
        self.assertEqual(late["values"]["Cd"], "0.0001")
        self.assertIsNone(stations["MAL"]["canal"])
        self.assertEqual(stations["BC7"]["samples"][0]["time"], "05:45")
        self.assertEqual(stations["EBA"]["samples"][1]["values"]["pH"], "7.26")
        self.assertEqual(stations["LAG"]["samples"][0]["values"]["Cu"], "3.190")
        self.assertEqual(self.data["units"]["CE"], "µS/cm")
        self.assertEqual(self.data["units"]["Cd"], "mg/L")
        self.assertEqual(self.data["units"]["pH"], "")
        self.assertEqual(self.data["issued"], "2026-12-22")
        self.assertEqual(self.data["date"], "2026-12-21")

    def test_model_check(self):
        rows = self.data["comparison"]
        self.assertEqual(len(rows),5)
        self.assertEqual(rows["Cu"], dict(p50="0.365", MAL="-0.3386", LAG="2.825"))
        self.assertNotIn("Cd",rows)

    def test_stop_on_revision_or_ambiguity(self):
        with self.assertRaisesRegex(ValueError, "revision"):
            monitoring.snapshot(self.raw+b"!", self.canals)
        with self.assertRaisesRegex(ValueError, "Las Mercedes"):
            monitoring.snapshot(self.raw, self.canals+[dict(id="duplicate",name="Las Mercedes",parent="mapocho")])
        with self.assertRaises(ValueError):
            monitoring.number("0.0,12")

    def test_reject_mismatched_observation(self):
        with self.assertRaises(ValueError):
            monitoring.compare(["Cu 0,365 0,0264 3,191 121×"],self.data["stations"])

if __name__ == "__main__":
    unittest.main()
