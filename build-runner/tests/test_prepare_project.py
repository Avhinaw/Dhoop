import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path


SCRIPT = Path(__file__).parents[1] / "scripts" / "prepare_project.py"


class PrepareProjectTests(unittest.TestCase):
    def run_script(self, *args: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, str(SCRIPT), *args],
            check=False,
            capture_output=True,
            text=True,
        )

    def make_cli_archive(self, path: Path) -> None:
        files = {
            "MyApp/package.json": '{"name":"my-app","dependencies":{"react-native":"0.76.9"}}',
            "MyApp/android/gradlew": "#!/bin/sh\n",
            "MyApp/android/settings.gradle": "rootProject.name = 'MyApp'\n",
            "MyApp/android/app/build.gradle": (
                'android {\n defaultConfig {\n applicationId "com.old.app"\n '
                "versionCode 1\n versionName \"1.0\"\n }\n}\n"
            ),
            "MyApp/android/app/src/main/res/values/strings.xml": (
                '<resources><string name="app_name">MyApp</string></resources>'
            ),
            "MyApp/android/app/src/main/AndroidManifest.xml": (
                '<manifest xmlns:android="http://schemas.android.com/apk/res/android">'
                '<application android:label="Old name" /></manifest>'
            ),
        }
        with zipfile.ZipFile(path, "w") as archive:
            for name, content in files.items():
                archive.writestr(name, content)

    def test_extract_and_configure_valid_cli_project(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            archive = root / "source.zip"
            destination = root / "project"
            self.make_cli_archive(archive)

            result = self.run_script(
                "extract",
                "--archive",
                str(archive),
                "--destination",
                str(destination),
                "--mode",
                "upload",
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertTrue((destination / "android" / "gradlew").is_file())

            result = self.run_script(
                "configure",
                "--project",
                str(destination),
                "--app-name",
                "Dhoop & Notes",
                "--package-name",
                "com.example.notes",
                "--version-name",
                "1.2.3",
                "--version-code",
                "12",
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            gradle = (destination / "android" / "app" / "build.gradle").read_text()
            strings = (destination / "android" / "app" / "src" / "main" / "res" / "values" / "strings.xml").read_text()
            manifest = (destination / "android" / "app" / "src" / "main" / "AndroidManifest.xml").read_text()
            self.assertIn('applicationId "com.example.notes"', gradle)
            self.assertIn("versionCode 12", gradle)
            self.assertIn('versionName "1.2.3"', gradle)
            self.assertIn("Dhoop &amp; Notes", strings)
            self.assertIn('android:label="@string/app_name"', manifest)

    def test_rejects_traversal_before_extracting_files(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            archive = root / "traversal.zip"
            destination = root / "project"
            with zipfile.ZipFile(archive, "w") as zipped:
                zipped.writestr("../outside.txt", "unsafe")

            result = self.run_script(
                "extract",
                "--archive",
                str(archive),
                "--destination",
                str(destination),
                "--mode",
                "upload",
            )
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse((root / "outside.txt").exists())

    def test_extracts_only_editor_app_source(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            archive = root / "editor.zip"
            destination = root / "editor"
            with zipfile.ZipFile(archive, "w") as zipped:
                zipped.writestr("App.tsx", "export default function App() { return null; }\n")

            result = self.run_script(
                "extract",
                "--archive",
                str(archive),
                "--destination",
                str(destination),
                "--mode",
                "editor",
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(
                (destination / "App.tsx").read_text(),
                "export default function App() { return null; }\n",
            )

    def test_rejects_secrets_and_dependency_folders(self) -> None:
        for unsafe in (".env.production", "node_modules/pkg/index.js", "android/release.keystore"):
            with self.subTest(path=unsafe), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                archive = root / "unsafe.zip"
                with zipfile.ZipFile(archive, "w") as zipped:
                    zipped.writestr(unsafe, "private")
                result = self.run_script(
                    "extract",
                    "--archive",
                    str(archive),
                    "--destination",
                    str(root / "project"),
                    "--mode",
                    "upload",
                )
                self.assertNotEqual(result.returncode, 0)


if __name__ == "__main__":
    unittest.main()
