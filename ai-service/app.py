"""HTTP API for NLP duplicate matching and trained fault priority classification."""
from __future__ import annotations

import json
import logging
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from model import PriorityModel, duplicate_analysis

ROOT = Path(__file__).resolve().parent
MODEL = PriorityModel(ROOT / "data" / "priority_training.csv")
DUPLICATE_THRESHOLD = float(os.environ.get("AI_DUPLICATE_THRESHOLD", "0.60"))
if not 0.0 <= DUPLICATE_THRESHOLD <= 1.0:
    raise ValueError("AI_DUPLICATE_THRESHOLD must be between 0 and 1")
PRIORITY_MANUAL_REVIEW_THRESHOLD = float(os.environ.get("AI_PRIORITY_MANUAL_REVIEW_THRESHOLD", "0.65"))
if not 0.0 <= PRIORITY_MANUAL_REVIEW_THRESHOLD <= 1.0:
    raise ValueError("AI_PRIORITY_MANUAL_REVIEW_THRESHOLD must be between 0 and 1")
API_KEY = os.environ.get("AI_SERVICE_API_KEY", "")
MAX_BODY_BYTES = 1_000_000
logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"), format="%(asctime)s %(levelname)s %(message)s")


def analyze(payload: dict) -> dict:
    complaint = payload.get("complaint")
    candidates = payload.get("candidates", [])
    if not isinstance(complaint, dict):
        raise ValueError("complaint must be an object")
    category = complaint.get("complaint_type")
    description = complaint.get("description")
    if not isinstance(category, str) or not category.strip():
        raise ValueError("complaint_type is required and must be a supported category.")
    category = category.strip()
    if category not in MODEL.categories:
        supported = ", ".join(MODEL.categories)
        raise ValueError(f"Unsupported complaint_type '{category}'. Supported categories: {supported}.")
    complaint = {**complaint, "complaint_type": category}
    if not isinstance(description, str) or not 3 <= len(description.strip()) <= 10000:
        raise ValueError("description must be a string between 3 and 10000 characters")
    if not isinstance(candidates, list) or len(candidates) > 500:
        raise ValueError("candidates must be an array containing at most 500 records")
    for item in candidates:
        if not isinstance(item, dict) or not isinstance(item.get("description"), str):
            raise ValueError("each candidate must include a description")
    return {
        "model_version": MODEL.model_version,
        "priority": MODEL.predict(complaint, PRIORITY_MANUAL_REVIEW_THRESHOLD),
        "duplicate": duplicate_analysis(complaint, candidates, DUPLICATE_THRESHOLD),
    }


def predict(payload: dict) -> dict:
    description = payload.get("description")
    if not isinstance(description, str) or not 3 <= len(description.strip()) <= 10000:
        raise ValueError("description must be a string between 3 and 10000 characters")
    complaint = {"complaint_type": MODEL.predict_category(description), "description": description}
    priority = MODEL.predict(complaint, PRIORITY_MANUAL_REVIEW_THRESHOLD)
    return {
        "category": complaint["complaint_type"],
        "priority": "High" if priority["label"] == "Critical" else priority["label"],
        "confidence": priority["confidence"],
        "model_version": MODEL.model_version,
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "ElectricityAI/1.0"

    def _send(self, status: int, body: dict) -> None:
        raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        if urlparse(self.path).path != "/health":
            self._send(404, {"error": "Not found"})
            return
        self._send(200, {"status": "ok", "model_version": MODEL.model_version, "training_rows": MODEL.training_rows,
                         "duplicate_threshold": DUPLICATE_THRESHOLD, "priority_manual_review_threshold": PRIORITY_MANUAL_REVIEW_THRESHOLD})

    def do_POST(self) -> None:
        endpoint = urlparse(self.path).path
        if endpoint not in {"/v1/analyze", "/predict"}:
            self._send(404, {"error": "Not found"})
            return
        if endpoint == "/v1/analyze" and API_KEY and self.headers.get("X-AI-Service-Key", "") != API_KEY:
            self._send(401, {"error": "Invalid AI service key"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size <= 0 or size > MAX_BODY_BYTES:
                self._send(413 if size > MAX_BODY_BYTES else 400, {"error": "Request body size is invalid"})
                return
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict):
                raise ValueError("request must be a JSON object")
            self._send(200, predict(payload) if endpoint == "/predict" else analyze(payload))
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
            self._send(400, {"error": str(error)})
        except (BrokenPipeError, ConnectionResetError):
            logging.info("Client disconnected before AI response was sent")
        except Exception:
            logging.exception("AI request failed")
            self._send(500, {"error": "AI analysis failed"})

    def log_message(self, fmt: str, *args: object) -> None:
        logging.info("%s %s", self.address_string(), fmt % args)


def main() -> None:
    host = os.environ.get("AI_SERVICE_HOST", "127.0.0.1")
    port = int(os.environ.get("AI_SERVICE_PORT", "5000"))
    server = ThreadingHTTPServer((host, port), Handler)
    logging.info("AI service listening on http://%s:%s using model %s (%s examples)", host, port, MODEL.model_version, MODEL.training_rows)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logging.info("Shutting down AI service")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
