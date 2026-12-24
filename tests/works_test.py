from pathlib import Path
import json
import sys
import unittest

sys.path.insert(0, str(Path("scripts").resolve()))
import works


class Works(unittest.TestCase):
    def test_psad56_attributes_are_distinct_from_the_returned_geometry(self):
        source = {"datum":"PSAD56","huso":"19S","este":330882,"norte":6291850}
        measured = works.project(source)
        self.assertAlmostEqual(measured[0],330698.82,places=1)
        self.assertAlmostEqual(measured[1],6291476.68,places=1)
        for bad in [{"datum":"WGS84"},{"huso":"18S"},{"norte":None},{"este":-1}]:
            with self.assertRaises(ValueError):
                works.project({**source,**bad})

    def test_nearest_segment_respects_gaps_between_parts(self):
        lines = [[[0,0],[2,0]],[[4,0],[6,0]]]
        self.assertEqual(works.offset([1,0.25],lines),0.25)
        self.assertEqual(works.offset([3,0],lines),1)
        self.assertEqual(works.offset([0,1],[[[0,0],[0,0]]]),1)

    def test_name_and_distance_checks(self):
        self.assertEqual(works.flags("Río", "RIO", 100),[])
        self.assertEqual(works.flags("Las Mercedes","Las Mercedes",101),["distance"])
        self.assertEqual(works.flags("San José", "San Jose Dos", 150),["name","distance"])

    def test_fail_closed_on_drift_in_response_or_code(self):
        page={"spatialReference":{"wkid":32719},"features":[{"attributes":{}}]}
        for patch in [{"spatialReference":{"wkid":4326}},{"exceededTransferLimit":True},{"features":[]}]:
            with self.assertRaises(ValueError):
                works.checked({**page,**patch},1)
        with self.assertRaises(ValueError):
            works.canal_id("0"*25, {})
        with self.assertRaises(ValueError):
            works.canal_id("0"*26, {"0"*23:"test"})

    def test_all_sources_and_pages(self):
        inv = json.loads(Path("web/public/data/irrigation.json").read_text())
        rows = inv["works"]
        self.assertEqual(len(rows),3449)
        self.assertEqual(len({(w["layer"],w["code"]) for w in rows}),3449)
        self.assertEqual(sum(r["layer"]==0 for r in rows),61)
        self.assertEqual(sum(r["canal"].startswith("05700010011") for r in rows),2032)

    def test_inventory(self):
        inv = json.loads(Path("web/public/data/irrigation.json").read_text())
        basin = json.loads(Path("web/public/data/basin.json").read_text())
        rows = [r for r in inv["works"] if r["code"].startswith("05753010001")]
        self.assertEqual(len(rows),923)
        self.assertEqual(len(set((r["layer"],r["code"]) for r in rows)),len(rows))
        self.assertEqual(sum(row["kind"]=="Compuerta" for row in rows),372)
        self.assertEqual(inv["network"],basin["release"])
        self.assertEqual(sum(row["layer"]==0 for row in rows),23)
        intake=next(r for r in rows if r["name"]=="Las Mercedes" and r["layer"]==0)
        self.assertEqual(intake["canal"],"05753010001100000000000")
        self.assertGreater(intake["disagreement"],60000)
        self.assertEqual(intake["point"],[543.4941,382.6166])
        self.assertFalse(intake["flags"])
        self.assertTrue(any("name" in row["flags"] for row in rows))
        self.assertTrue(any("distance" in row["flags"] for row in rows))
        for row in rows:
            self.assertNotIn("state",row)
            self.assertEqual(row["code"][:23],row["canal"])

if __name__=="__main__":
    unittest.main()
