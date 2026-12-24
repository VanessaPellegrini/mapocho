from pathlib import Path
import json, unittest

DATA = Path("web/public/data")

class BasinTest(unittest.TestCase):
    def test_corridor(self):
        data = json.loads((DATA / "basin.json").read_text())
        self.assertTrue(data["release"])
        self.assertEqual([r["id"] for r in data["rivers"]], ["sf", "molina", "mapocho", "maipo", "bajo"])
        for river in data["rivers"]:
            self.assertGreater(len(river["lines"]), 0)
        def vertices(reach):
            return {tuple(p) for line in reach["lines"] for p in line}
        sf, molina, mapocho, upper, lower = map(vertices, data["rivers"])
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
