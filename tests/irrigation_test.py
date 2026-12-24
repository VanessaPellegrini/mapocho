import json
import unittest
import sys
from pathlib import Path
sys.path.insert(0,str(Path('scripts').resolve()))
import irrigation

class StudyArea(unittest.TestCase):
    def test_cannot_silently_drop_or_repeat_a_page(self):
        for ids in [[1,2], [1,1,2], [1,2,3,4]]:
            with self.assertRaises(ValueError):
                irrigation.validate([{'id':i} for i in ids],3)
    def test_preserve_holes_and_separate_parts(self):
        rings=[[[0,0],[10,10],[20,10],[0,0]],[[1,1],[2,1],[2,2],[1,1]]]
        feature={'id':1,'geometry':{'type':'MultiPolygon','coordinates':[rings,rings]},'properties':{'nom_prov':'TEST','area_ha':2.5}}
        data=irrigation.zone(feature,lambda p:p)
        self.assertEqual(len(data['parts']),2)
        self.assertEqual(len(data['parts'][0]),2)
        self.assertNotIn('canal',data)
    def test_local_snapshot(self):
        d=json.loads(Path('web/public/data/irrigation.json').read_text())
        self.assertEqual(d['zoneCount'],len(d['zones']))
        self.assertEqual(d['intakeCount'],len(d['intakes']))
        self.assertTrue(d['zones'])
        self.assertTrue(any(i['name']=='LAS MERCEDES' for i in d['intakes']))
        for zone in d['zones']:
            self.assertTrue(zone['parts'])
            self.assertNotIn('canal',zone)
        self.assertTrue(d["version"])
if __name__ == "__main__":
    unittest.main()
