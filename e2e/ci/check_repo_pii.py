"""
The repository is public: before it is published, nothing personal or hidden may be in its files.

Checks every text file of the repository (the files git tracks, or the folder without what is never published):
- e-mail addresses: only example ones (@example.com) and GitHub's no-reply ones; the contact e-mail on the site is
  put together in the browser from two parts (src/content/profile.ts), so it is never written whole in a file;
- invisible characters (zero-width spaces, bidirectional controls), which can hide text from a reviewer.

Run from e2e/: python ci/check_repo_pii.py (exit code 1 when anything is found).
"""

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

TEXT_SUFFIXES = {
    ".py",
    ".ts",
    ".js",
    ".mjs",
    ".cjs",
    ".css",
    ".html",
    ".md",
    ".json",
    ".yaml",
    ".yml",
    ".toml",
    ".ini",
    ".txt",
    ".in",
    ".svg",
}
TEXT_NAMES = {".gitignore", "LICENSE"}
# never published: dependencies, the build, private files, local results of the tests
SKIPPED_DIRS = {
    ".git",
    "node_modules",
    "dist",
    "_private",
    ".venv",
    "__pycache__",
    ".pytest_cache",
    ".ruff_cache",
    "logs",
    "screenshots",
    "traces",
    "axe-reports",
}
SKIPPED_FILES = {"package-lock.json", "requirements.txt", "report.html", "junit.xml"}

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
ALLOWED_EMAIL_RE = re.compile(r"@(example\.(com|org|net)|users\.noreply\.github\.com)$", re.IGNORECASE)
# written as code points, so this file holds no invisible character itself
INVISIBLE = {
    *range(0x200B, 0x2010),  # zero-width space, joiners, left-to-right / right-to-left marks
    *range(0x202A, 0x202F),  # bidirectional embedding and override
    *range(0x2066, 0x206A),  # bidirectional isolates
    0x00AD,  # soft hyphen
    0x2060,  # word joiner
    0xFEFF,  # zero-width no-break space (except a byte order mark at the start of a file)
}


def _files() -> list[Path]:
    try:
        listed = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout.decode()
        candidates = [ROOT / name for name in listed.split("\0") if name]
    except (OSError, subprocess.CalledProcessError):
        candidates = [path for path in ROOT.rglob("*") if not SKIPPED_DIRS.intersection(path.relative_to(ROOT).parts)]
    return sorted(
        path
        for path in candidates
        if path.is_file() and (path.suffix.lower() in TEXT_SUFFIXES or path.name in TEXT_NAMES) and path.name not in SKIPPED_FILES
    )


def _problems(path: Path) -> list[str]:
    try:
        text = path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return ["not UTF-8 text"]
    problems = []
    for number, line in enumerate(text.splitlines(), start=1):
        problems += [f"line {number}: e-mail address '{email}'" for email in EMAIL_RE.findall(line) if not ALLOWED_EMAIL_RE.search(email)]
        start = 1 if number == 1 and line.startswith(chr(0xFEFF)) else 0
        hidden = sorted({f"U+{ord(char):04X}" for char in line[start:] if ord(char) in INVISIBLE})
        if hidden:
            problems.append(f"line {number}: invisible character(s) {', '.join(hidden)}")
    return problems


def main() -> int:
    files = _files()
    found = {path: problems for path in files if (problems := _problems(path))}
    for path, problems in found.items():
        for problem in problems:
            print(f"{path.relative_to(ROOT).as_posix()}: {problem}")
    print(f"Checked {len(files)} file(s): {'nothing found' if not found else f'problems in {len(found)} file(s)'}.")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
