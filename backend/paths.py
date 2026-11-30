import os
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent
# Point MOMODANCE_DATA_DIR at a mounted volume (e.g. /data on Railway) so the
# SQLite DB and uploads survive redeploys. Defaults to the backend folder.
DATA_DIR = Path(os.getenv("MOMODANCE_DATA_DIR") or BACKEND_ROOT).resolve()
DATA_DIR.mkdir(parents=True, exist_ok=True)
