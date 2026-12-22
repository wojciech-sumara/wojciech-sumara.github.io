"""
Serves the built site (dist/) for the local environment with "vite preview", like "npm run preview".

Started once per run by the main pytest process (conftest: pytest_configure), so that parallel workers share
it, and stopped when the run ends. When something already answers at the address (e.g. "npm run preview" in
another terminal), that server is used and left running.
"""

import logging
import shutil
import subprocess
import time
from pathlib import Path
from urllib.parse import urlparse

import requests

logger = logging.getLogger("SiteServer")


class SiteServer:
    def __init__(self, url: str, repo_dir: Path, log_file: Path, start_timeout_s: int = 60):
        self.url = url
        self._repo_dir = repo_dir
        self._log_file = log_file
        self._start_timeout_s = start_timeout_s
        self._process: subprocess.Popen | None = None

    # ------------------------------------ internal helper utilities ------------------------------------
    def _is_up(self) -> bool:
        try:
            return requests.get(self.url, timeout=2).status_code < 500
        except requests.RequestException:
            return False

    def _command(self) -> list[str]:
        node = shutil.which("node")
        vite = self._repo_dir / "node_modules" / "vite" / "bin" / "vite.js"
        if node is None:
            raise RuntimeError("Node.js is needed to serve the site: install it, or serve the site yourself (npm run preview).")
        if not vite.exists():
            raise RuntimeError(f"Vite is not installed in {self._repo_dir}: run 'npm install' there first.")
        port = str(urlparse(self.url).port or 80)
        # node runs vite directly (not through npm), so stopping the process stops the server
        return [node, str(vite), "preview", "--port", port, "--strictPort"]

    # ------------------------------------ actions ------------------------------------
    def start(self) -> None:
        if self._is_up():
            logger.info(f"The site already answers at {self.url} - using that server.")
            return
        if not (self._repo_dir / "dist" / "index.html").exists():
            raise RuntimeError(f"There is no built site in {self._repo_dir / 'dist'}: run 'npm run build' first.")
        command = self._command()
        logger.info(f"Starting the site server: {' '.join(command)}")
        self._log_file.parent.mkdir(exist_ok=True)
        with self._log_file.open("a", encoding="utf-8") as log:
            self._process = subprocess.Popen(command, cwd=self._repo_dir, stdout=log, stderr=subprocess.STDOUT)
        deadline = time.monotonic() + self._start_timeout_s
        while time.monotonic() < deadline:
            if self._process.poll() is not None:
                raise RuntimeError(f"The site server stopped at start (exit code {self._process.returncode}), see {self._log_file}.")
            if self._is_up():
                logger.info(f"The site server answers at {self.url}.")
                return
            time.sleep(0.5)
        self.stop()
        raise RuntimeError(f"The site server did not answer at {self.url} within {self._start_timeout_s} s, see {self._log_file}.")

    def stop(self) -> None:
        if self._process is None:
            return
        logger.info("Stopping the site server.")
        self._process.terminate()
        try:
            self._process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            self._process.kill()
        self._process = None
