import json
from pathlib import Path
import unittest

class Details(unittest.TestCase):
    def test_tiles_and_index(self):
        folder=Path('web/public/data')
        index=json.loads((folder/'context.json').read_text())
        self.assertTrue(index['streets'])
        self.assertGreater(len(index['tiles']),10)
        counts=set()
        for key in index['tiles']:
            features=json.loads((folder/'tiles'/f'{key}.json').read_text())
            for kind,geometry in features:
                self.assertGreaterEqual(len(geometry),2)
                counts.add(kind)
        self.assertTrue({'building','road','bridge','park','field'}<=counts)
        self.assertEqual(index['release'],json.loads((folder/'basin.json').read_text())['release'])

if __name__ == '__main__':
    unittest.main()
