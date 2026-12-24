import os
from pathlib import Path
import subprocess
import tempfile
import unittest


class LocalSetup(unittest.TestCase):
    def test_private_and_repeatable_configuration(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)/"store"
            env = {**os.environ,"MAPOCHO_HOME":str(root)}
            command = ["python3","scripts/review.py","configure"]
            first = subprocess.check_output(command,env=env,text=True)
            admin, service = root/"db-admin", root/"db-service"
            before = [p.read_text() for p in (admin,service)]
            self.assertNotEqual(*before)
            self.assertEqual(len(before[0]),64)
            self.assertTrue(all(secret not in first for secret in before))
            self.assertEqual(root.stat().st_mode & 0o077,0)
            self.assertEqual(service.stat().st_mode & 0o077,0)
            subprocess.check_call(command, env=env)
            self.assertEqual(before,[p.read_text() for p in (admin,service)])
            os.chmod(admin, 0o644)
            self.assertNotEqual(subprocess.run(command,env=env,capture_output=True).returncode,0)

    def test_never_store_secrets_in_web_assets(self):
        for root in ["web/dist","web/public","server"]:
            result=subprocess.run(["python3","scripts/review.py","configure"],env={
                **os.environ,"MAPOCHO_HOME":root},capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn("outside",result.stderr)


if __name__ == "__main__":
    unittest.main()
