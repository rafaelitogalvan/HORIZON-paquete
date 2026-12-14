# p3_dashboard/backend/server.py · Lanzador oficial de HORIZON-Core FastAPI + Web App local
import os
import sys
from pathlib import Path
import uvicorn

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT))

if __name__ == "__main__":
    port = int(os.environ.get("HORIZON_PORT", "8765"))
    print(f"HORIZON FastAPI escuchando en http://127.0.0.1:{port}", flush=True)
    uvicorn.run("p3_dashboard.backend.api_fastapi:app", host="127.0.0.1", port=port, log_level="warning")
