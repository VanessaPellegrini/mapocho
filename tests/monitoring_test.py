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

    def test_later_rounds_keep_individual_sources_and_dry_visit(self):
        series = monitoring.series(Path("target/sources"), self.canals)
        second, third = series["followups"]
        self.assertEqual([second["date"], third["date"]], ["2026-12-22", "2026-12-23"])
        self.assertEqual(third["issued"], "2026-12-23")
        self.assertEqual(third["published"], "2026-12-24")
        early, late = second["stations"]["BC7"]["samples"]
        self.assertEqual((early["time"],early["values"]["Cu"]), ("05:25","0.625"))
        self.assertEqual((late["time"],late["values"]["Mn"]), ("17:15","0.490"))
        self.assertNotIn("pH", late["values"])
        self.assertNotIn("Al", early["values"])
        self.assertIn("013_", early["source"])
        self.assertIn("014_", late["source"])
        self.assertEqual(second["stations"]["LAG"]["samples"][0]["page"],10)
        flagged = second["stations"]["MAL"]["samples"][1]
        self.assertEqual(flagged["values"]["Al"], "<0.062")
        self.assertEqual(flagged["values"]["CE"], "870")
        self.assertEqual(flagged["review"]["page"], 9)
        stations = third["stations"]
        self.assertEqual(stations["EBA"]["samples"], [])
        self.assertEqual(stations["EBA"]["dry"]["time"], "05:43")
        self.assertEqual(stations["MAL"]["samples"][0]["values"]["Cd"], "<0.00004")
        self.assertEqual(stations["MAL"]["samples"][0]["values"]["CE"], "2000")
        self.assertIsNone(stations["MAL"]["canal"])
        self.assertEqual(stations["LAG"]["samples"][0]["values"]["Cu"],"0.308")
        self.assertEqual(sum(len(site["samples"]) for day in (series,second,third)
                             for site in day["stations"].values()),19)

    def test_reject_new_revision(self):
        with self.assertRaisesRegex(ValueError, "revision"):
            monitoring.reviewed(14, self.raw)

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
