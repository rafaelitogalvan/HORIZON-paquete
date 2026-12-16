# horizon_desktop.py · Lanzador de escritorio Windows para HORIZON RF Dynamics Studio v1.2.0
from __future__ import annotations

import os
import socket
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

import uvicorn

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Import explícito para garantizar empaquetado de la aplicación FastAPI
from p3_dashboard.backend.api_fastapi import app as horizon_app  # noqa: E402


def find_free_port(start_port: int = 8765) -> int:
    for port in range(start_port, start_port + 40):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def wait_for_health(url: str, timeout_s: float = 15.0) -> bool:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.25)
    return False


def main() -> None:
    port = int(os.environ.get("HORIZON_PORT", "0")) or find_free_port(8765)
    base_url = f"http://127.0.0.1:{port}"
    print("============================================================")
    print("  HORIZON RF Dynamics Studio v1.2.0 (HORIZON-Core v1.1.0)")
    print(f"  Iniciando servidor científico en {base_url} ...")
    print("============================================================", flush=True)

    config = uvicorn.Config(horizon_app, host="127.0.0.1", port=port, log_level="warning")
    server = uvicorn.Server(config)

    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    if wait_for_health(f"{base_url}/api/health", timeout_s=20.0):
        print(f"[OK] Servidor listo en {base_url}", flush=True)
        if os.environ.get("HORIZON_NO_BROWSER", "0") != "1":
            webbrowser.open(base_url)
    else:
        print("[AVISO] El servidor tardó más de lo esperado en responder /api/health.", flush=True)

    print("Cierre esta ventana para salir.", flush=True)
    try:
        while thread.is_alive():
            thread.join(timeout=0.5)
    except KeyboardInterrupt:
        server.should_exit = True
        thread.join(timeout=3.0)


if __name__ == "__main__":
    main()
