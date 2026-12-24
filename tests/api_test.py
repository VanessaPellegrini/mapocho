import json
import os
import unittest
from urllib.request import urlopen, Request
from urllib.error import HTTPError

BASE=os.environ.get("MAPOCHO_URL","http://127.0.0.1:4182/")

def load(path):
    with urlopen(BASE+path) as r:
        return json.load(r)

class API(unittest.TestCase):
    def test_read(self):
        release=load("api/release")
        self.assertEqual(release["canals"],len(load("data/basin.json")["canals"]))
        self.assertTrue(release["release"])
        self.assertIn("openapi",load("api/openapi.json"))
        self.assertEqual(load("api/reports"),load("data/basin.json")["reports"])
        with urlopen(BASE) as page:
            self.assertIn("Mapocho",page.read().decode())
    def test_trace(self):
        trace=load("api/trace/sf?upstream=false")
        self.assertNotIn("molina",trace["reachable"])
        branch=load("api/trace/dolores?upstream=false")["reachable"]
        self.assertNotIn("sf-upper",branch)
        self.assertEqual(branch["bajo"],"open")
        above=load("api/trace/sf?upstream=true")["reachable"]
        self.assertEqual(set(above),{"sf","sf-upper","dolores"})
        self.assertEqual(trace["reachable"]["bajo"],"open")
        with self.assertRaises(HTTPError) as err:
            load("api/trace/no-such-reach?upstream=true")
        self.assertEqual(err.exception.code,404)
    def test_upstream_and_downstream_intakes(self):
        for start,count in [("sf",142),("mapocho",136),("bajo",49),("maipo",300),("molina",138)]:
            routes=load("api/trace/"+start+"?upstream=false")["reachable"]
            self.assertEqual(list(routes.values()).count("unknown"),count)
        lower=load("api/trace/05700010031010000000000?upstream=true")["reachable"]
        self.assertEqual(lower["maipo"],"unknown")
        self.assertEqual(lower["sf"],"unknown")
    def test_run(self):
        with open("fixtures/transport.json","rb") as f:
            data=json.load(f)
            data.pop("kind")
            req=Request(BASE+"api/experiment",data=json.dumps(data).encode(),headers={"content-type":"application/json"})
        with urlopen(req) as r:
            self.assertLess(abs(json.load(r)["residual_kg"]),1e-9)
if __name__ == "__main__":
    unittest.main()
