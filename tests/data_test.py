from pathlib import Path
import json, unittest

import sys
sys.path.insert(0,str(Path("scripts").resolve()))
import headwaters

DATA = Path("web/public/data")

class BasinTest(unittest.TestCase):
    def test_disconnected_branches_are_rejected(self):
        main=[[(1,2),(2,2)],[(2,2),(3,2)]]
        for branch in [[[(1,1),(2,1)]],[[(2,2),(1,1)]],[[(1,1),(2,2)],[(3,1),(4,1)]]]:
            with self.assertRaises(ValueError):
                headwaters.split(main,branch,lambda line,_:[line])

    def test_source_sections_and_unmatched_canals(self):
        from collections import Counter
        data = json.loads((DATA / "basin.json").read_text())
        channels = data["canals"]
        self.assertEqual(Counter(c["supply"] for c in channels),
                         {"sf":6,"molina":2,"mapocho":87,"maipo":251,"bajo":49})
        self.assertEqual({c["name"]:c["origin"] for c in data["unresolved"]},
                         {"Paine":"tuc quinta viluco"})
        rows = {c["id"]:c for c in channels}
        for row in channels:
            if row["parent"] != row["supply"]:
                self.assertEqual(row["source"],rows[row["parent"]]["source"])
        dispute=rows["05700010031010300000000"]
        self.assertEqual(dispute["origin"],"san jose alto")
        self.assertGreater(dispute["gapMeters"],40000)

    def test_source_drift_is_an_error(self):
        import sections
        row = {"codcan":"05753020001010000000000","fuentehid":"rio san francisco"}
        self.assertEqual(sections.supply(row),"sf")
        with self.assertRaises(ValueError):
            sections.supply({**row,"fuentehid":"rio mapocho"})

    def test_short_canal_parts_retain_their_geometry(self):
        data=json.loads((DATA / "basin.json").read_text())
        rows={r["name"]:r for r in data["canals"]}
        self.assertEqual(len(rows["D La Estancilla"]["lines"]),3)
        for row in data["canals"]+data["unresolved"]:
            for part in row["lines"]:
                self.assertGreater(len(set(map(tuple,part))),1,row["name"])

    def test_corridor(self):
        data = json.loads((DATA / "basin.json").read_text())
        self.assertTrue(data["release"])
        self.assertEqual([r["id"] for r in data["rivers"]], ["sf", "molina", "mapocho", "maipo", "bajo", "sf-upper", "dolores"])
        for river in data["rivers"]:
            self.assertGreater(len(river["lines"]), 0)
        def vertices(reach):
            return {tuple(p) for line in reach["lines"] for p in line}
        sf, molina, mapocho, upper, lower, headwater, dolores = map(vertices, data["rivers"])
        self.assertEqual(len(sf & headwater & dolores),1)
        self.assertEqual(sf & dolores, headwater & dolores)
        points = data["inspection"]["sites"]
        self.assertEqual([s["ph"] for s in points[1:]], [6.5,6.34,6.3])
        for site in points:
            x,y=site["point"]
            self.assertEqual(data["west"]+x*data["step"],site["east"])
            self.assertEqual(data["north"]-y*data["step"],site["north"])
        self.assertNotIn(tuple(points[2]["point"]),dolores)
        self.assertTrue(sf & molina & mapocho)
        self.assertTrue(mapocho & upper & lower)
        self.assertGreater(len(data["canals"]), 50)
        ids = [c["id"] for c in data["canals"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertTrue(any(c["parent"] != "mapocho" for c in data["canals"]))
        self.assertTrue(any(c["name"] == "Las Mercedes" for c in data["canals"]))
        self.assertTrue(data["reports"])
        self.assertTrue(all(r["url"].startswith("https://firmador.mop.gob.cl/") for r in data["reports"]))
        self.assertEqual(len((DATA / "height.bin").read_bytes()), data["width"]*data["height"]*2)
if __name__ == "__main__":
    unittest.main()
