"""Windowless background runner for Windows (pythonw.exe)."""

from __future__ import annotations

import os
import sys
from pathlib import Path

NOTIFIER_DIR = Path(__file__).resolve().parent
REPO_ROOT = NOTIFIER_DIR.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from notifier.server import run_server


def main() -> None:
    data_dir = Path(os.environ.get("NOTIFIER_DATA_DIR") or (NOTIFIER_DIR / "data"))
    data_dir.mkdir(parents=True, exist_ok=True)
    pid_file = data_dir / "notifier.pid"
    log_file = data_dir / "notifier.log"

    pid_file.write_text(str(os.getpid()), encoding="utf-8")
    try:
        run_server(log_file=log_file)
    finally:
        try:
            if pid_file.exists() and pid_file.read_text(encoding="utf-8").strip() == str(os.getpid()):
                pid_file.unlink()
        except Exception:
            pass


if __name__ == "__main__":
    main()
