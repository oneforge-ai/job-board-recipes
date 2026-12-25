import os
import pathlib
import shutil
import subprocess
import sys
import unittest

HERE = pathlib.Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))


class Names(unittest.TextTestResult):
    def startTest(self, test):
        unittest.TestResult.startTest(self, test)

    def report(self, word, test):
        print(f"{word:<5} python: {test._testMethodName.removeprefix('test_').replace('_', ' ')}", flush=True)

    def addSuccess(self, test):
        unittest.TestResult.addSuccess(self, test)
        self.report("ok", test)

    def addFailure(self, test, error):
        unittest.TestResult.addFailure(self, test, error)
        self.report("FAIL", test)

    def addError(self, test, error):
        unittest.TestResult.addError(self, test, error)
        self.report("FAIL", test)


def python_tests_pass():
    suite = unittest.defaultTestLoader.loadTestsFromName("test_job_boards")
    return unittest.TextTestRunner(stream=sys.stdout, resultclass=Names).run(suite).wasSuccessful()


def find_node():
    from_vs_code = pathlib.Path.home().glob(".vscode-server/cli/servers/*/server/node")
    return os.environ.get("NODE") or shutil.which("node") or shutil.which("nodejs") or next(map(str, from_vs_code), None)


def google_sheets_tests_pass():
    node = find_node()
    if node is None:
        print("FAIL  google-sheets: no test ran. Install Node.js, or put its path into the variable NODE")
        return False
    return subprocess.run([node, str(HERE / "test_google_sheets.js")]).returncode == 0


if __name__ == "__main__":
    results = [python_tests_pass(), google_sheets_tests_pass()]
    print("All tests passed." if all(results) else "One test or more failed.")
    sys.exit(0 if all(results) else 1)
