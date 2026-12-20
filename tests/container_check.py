"""Runs inside the hosted container (see .github/workflows/container.yml), not under pytest."""

from __future__ import annotations

import json
import os
import pathlib
import sys
import tempfile
import time
import urllib.error
import urllib.request
import uuid
from unittest.mock import MagicMock

sys.path[:0] = ["/app", "/app/tests"]
sys.modules["pytest"] = MagicMock()  # the video makers live in test files; pytest is not installed here
import cv2  # noqa: E402
import numpy as np  # noqa: E402
from test_breathing_engine import _generate_synthetic_infant_video  # noqa: E402
from test_ppg_engine import _synthesize_ppg_video  # noqa: E402

BASE = "http://127.0.0.1:7860"
# What the server sees when Vercel forwards a request: its own Host, the visitor's Origin.
VERCEL = {"Origin": "https://matri-nova-iota.vercel.app", "Sec-Fetch-Site": "same-origin", "Host": "api.example"}


def send(path, data=None, cookie="", headers=None, kind="application/json"):
    body = json.dumps(data).encode() if isinstance(data, dict) else data
    head = {**VERCEL, "Cookie": cookie, "Content-Type": kind, **(headers or {})}
    try:
        reply = urllib.request.urlopen(urllib.request.Request(BASE + path, body, head), timeout=120)
    except urllib.error.HTTPError as exc:
        reply = exc
    return reply.status, reply.read(), reply.headers


def scan(module, name, mime, media, context, cookie):
    mark = uuid.uuid4().hex
    form = (
        f'--{mark}\r\nContent-Disposition: form-data; name="context"\r\n\r\n{json.dumps(context)}\r\n'
        f'--{mark}\r\nContent-Disposition: form-data; name="media"; filename="{name}"\r\nContent-Type: {mime}\r\n\r\n'
    ).encode() + media + f"\r\n--{mark}--\r\n".encode()
    started = time.time()
    status, body, _ = send(f"/api/{module}/analyze", form, cookie, kind=f"multipart/form-data; boundary={mark}")
    print(f"  {module}: {status} in {time.time() - started:.1f}s")
    return status, json.loads(body)


def login(username, password):
    status, body, headers = send("/api/auth/login", {"username": username, "password": password})
    assert status == 200, (username, status, body[:300])
    cookie = headers["Set-Cookie"]
    assert "Secure" in cookie and "HttpOnly" in cookie
    return cookie.split(";")[0]


for page in ("/", "/passport", "/screen/anemia"):
    status, body, _ = send(page)
    assert status == 200 and b'id="root"' in body, page
asset = body.split(b'src="/assets/')[1].split(b'"')[0].decode()
assert "javascript" in send(f"/assets/{asset}")[2]["Content-Type"]
assert send("/assets/missing.js")[0] == 404
assert send("/api/records")[0] == 401
refused = send("/api/auth/login", {"username": "a", "password": "b"}, headers={"Sec-Fetch-Site": "cross-site"})
assert refused[0] == 403 and "Access-Control-Allow-Origin" not in refused[2]

admin = login("admin", os.environ["MATRINOVA_ADMIN_PASSWORD"])
demo = os.environ["MATRINOVA_DEMO_PASSWORD"]
mother, worker, lab = login("fatema", demo), login("nasima", demo), login("savarlab", demo)
families = json.loads(send("/api/admin/families", cookie=admin)[1])
assert "old-1" in json.dumps(families), "records of the earlier version must be kept"
for path in ("/api/supervisor/analytics", "/api/admin/users", "/api/supervisor/export"):
    assert send(path, cookie=admin)[0] == 200, path
assert [p["id"] for p in json.loads(send("/api/records", cookie=mother)[1])["patients"]] == ["fatema-ayesha"]
assert send("/api/vouchers/MN-OGTT-4821", cookie=lab)[0] == 200

with tempfile.TemporaryDirectory() as folder:
    pulse = _synthesize_ppg_video(pathlib.Path(folder) / "p.mp4", hr_bpm=72).read_bytes()
    breath = _generate_synthetic_infant_video(pathlib.Path(folder) / "b.mp4", bpm=55.0).read_bytes()
answers = {"age": 28, "bmi": "normal", "pregnant": True, "family": False}
status, body = scan("ppg", "p.mp4", "video/mp4", pulse, {"answers": answers}, mother)
assert status == 200 and abs(body["metrics"]["hr"] - 72) <= 3, body
status, body = scan("breathing", "b.mp4", "video/mp4", breath, {"patient": {"babyMonths": 4}}, mother)
assert status == 200 and abs(body["metrics"]["rr"] - 55) <= 2, body
# No eye photo may be stored in this public repository: the models must load and refuse this one.
noise = cv2.imencode(".jpg", np.random.default_rng(1).integers(0, 255, (700, 900, 3), dtype=np.uint8))[1].tobytes()
eye = {"patient": {"weeks": 0}, "answers": {"iron": False, "pallor": False, "family": False}, "debug_overlay": False}
status, body = scan("anemia", "e.jpg", "image/jpeg", noise, eye, mother)
assert status == 422 and body["detail"]["code"] == "roi_missing", (status, body)
assert scan("anemia", "e.jpg", "image/jpeg", noise, eye, lab)[0] == 403
print("ALL PASSED")
