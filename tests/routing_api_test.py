import json
from pathlib import Path
import subprocess
import unittest
from urllib.error import HTTPError
from urllib.request import Request,urlopen
from api_test import BASE,load


def route(data):
    req=Request(BASE+"api/routing",data=json.dumps(data).encode(),headers={"content-type":"application/json"})
    with urlopen(req) as res:
        return json.load(res)


class Routing(unittest.TestCase):
    def setUp(self):
        self.data=json.loads(Path("fixtures/routing.json").read_text())
        self.data.pop("kind")

    def test_fixture_matches_native_and_spec(self):
        schemas=load("api/openapi.json")
        self.assertIn("/api/routing",schemas["paths"])
        ref=schemas["paths"]["/api/routing"]["post"]["requestBody"]["content"]["application/json"]
        self.assertEqual(ref["example"],self.data)
        expected=json.loads(subprocess.check_output(["target/debug/mapocho"],input=Path("fixtures/routing.json").read_bytes()))
        self.assertEqual(route(self.data),expected)

    def test_cycles_and_unbounded_requests_rejected(self):
        for props,expected in [({"steps":721},422),({"solver":"old"},422),({"solver":"a"*65536},413)]:
            with self.assertRaises(HTTPError) as exc:
                route({**self.data,**props})
            self.assertEqual(exc.exception.code,expected)
        self.data["links"][0]["to"]="upper"
        with self.assertRaises(HTTPError) as exc:
            route(self.data)
        self.assertEqual(exc.exception.code,422)


if __name__=="__main__":
    unittest.main()
