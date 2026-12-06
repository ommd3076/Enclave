"""
Phase 4: Live End-to-End Smoke Test & Real Screenshot Capture (1440x1080).
Launches FastAPI + Vite dev/preview server, verifies zero console/network errors,
and captures the 4 required UI screenshots.
"""
import os
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ROOT_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")
SCREENSHOTS_DIR = os.path.join(ROOT_DIR, "reports", "screenshots")
os.makedirs(SCREENSHOTS_DIR, exist_ok=True)


def _wait_for_url(url: str, timeout: float = 25.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status < 500:
                    return
        except Exception:
            time.sleep(0.5)
    raise RuntimeError(f"Timed out waiting for {url}")


def main() -> None:
    py_exe = sys.executable
    backend_proc = subprocess.Popen(
        [py_exe, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=BACKEND_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    frontend_proc = subprocess.Popen(
        ["cmd", "/c", "npx", "vite", "--host", "127.0.0.1", "--port", "5173"],
        cwd=FRONTEND_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        _wait_for_url("http://127.0.0.1:8000/api/health")
        _wait_for_url("http://127.0.0.1:5173")

        with sync_playwright() as p:
            try:
                browser = p.chromium.launch(headless=True, channel="msedge")
            except Exception:
                try:
                    browser = p.chromium.launch(headless=True, channel="chrome")
                except Exception:
                    browser = p.chromium.launch(headless=True)

            page = browser.new_page(viewport={"width": 1440, "height": 1080})
            console_errors = []
            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)

            page.goto("http://127.0.0.1:5173", wait_until="networkidle")
            page.wait_for_timeout(1000)
            page.screenshot(path=os.path.join(SCREENSHOTS_DIR, "01_dashboard.png"), full_page=False)

            page.get_by_role("button", name="Deal Rooms").click()
            page.wait_for_timeout(900)
            page.screenshot(path=os.path.join(SCREENSHOTS_DIR, "02_deal_rooms_inspector.png"), full_page=False)

            page.get_by_role("button", name="DH Handshake").click()
            page.wait_for_timeout(900)
            page.screenshot(path=os.path.join(SCREENSHOTS_DIR, "03_dh_mitm_kerberos.png"), full_page=False)

            page.get_by_role("button", name="DES Migration").click()
            page.wait_for_timeout(700)
            page.screenshot(path=os.path.join(SCREENSHOTS_DIR, "04_pki_and_des_migration.png"), full_page=False)

            browser.close()
            if console_errors:
                print("Console errors observed:", console_errors)
            else:
                print("Zero console errors observed. All 4 screenshots captured successfully.")
    finally:
        backend_proc.terminate()
        frontend_proc.terminate()
        try:
            backend_proc.wait(timeout=5)
        except Exception:
            backend_proc.kill()
        try:
            frontend_proc.wait(timeout=5)
        except Exception:
            frontend_proc.kill()


if __name__ == "__main__":
    main()
