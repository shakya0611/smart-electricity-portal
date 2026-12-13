import json
import sys
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app
from model import PriorityModel, duplicate_analysis


class ModelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model = PriorityModel(Path(app.ROOT / "data" / "priority_training.csv"))

    def test_training_data_covers_all_priority_classes(self):
        self.assertGreaterEqual(self.model.training_rows, 40)
        self.assertEqual(len(self.model.model_version), 12)

    def test_learned_classifier_prioritizes_a_described_live_hazard(self):
        result = self.model.predict({
            "complaint_type": "wire_damage",
            "description": "A broken live cable is sparking on a busy road and pedestrians are at risk.",
        })
        self.assertEqual(result["label"], "Critical")
        self.assertGreater(result["confidence"], 0.5)
        self.assertAlmostEqual(sum(result["scores"].values()), 1.0, places=3)
        self.assertTrue(result["explanation"])

    def test_duplicate_nlp_matches_similar_active_complaint_in_same_district(self):
        result = duplicate_analysis(
            {"complaint_type": "power_outage", "description": "No electricity in our lane since morning", "district_id": 7},
            [{"id": 4, "public_id": "CMP-SAMPLE-4", "complaint_type": "power_outage",
              "description": "Our lane has no electricity since this morning", "district_id": 7, "status": "Submitted"}],
            0.60,
        )
        self.assertTrue(result["is_duplicate"])
        self.assertEqual(result["matches"][0]["public_id"], "CMP-SAMPLE-4")

    def test_duplicate_detection_excludes_other_district_and_closed_records(self):
        candidate = {"id": 8, "complaint_type": "power_outage", "description": "No electricity in our lane since morning", "district_id": 8, "status": "Submitted"}
        closed = {**candidate, "id": 9, "district_id": 7, "status": "Resolved"}
        result = duplicate_analysis({"complaint_type": "power_outage", "description": candidate["description"], "district_id": 7}, [candidate, closed], 0.60)
        self.assertFalse(result["is_duplicate"])
        self.assertEqual(result["max_similarity"], 0.0)

    def test_supported_categories_are_derived_from_training_data(self):
        self.assertEqual(set(self.model.categories), {
            "power_outage", "damaged_pole", "transformer_fault", "wire_damage",
            "power_theft", "meter_problem", "other",
        })

    def test_category_prediction_uses_complaint_description(self):
        self.assertEqual(
            self.model.predict_category("A transformer is smoking and sparks are visible."),
            "transformer_fault",
        )


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), app.Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def test_health_and_analyze_endpoints(self):
        with urlopen(self.base + "/health") as response:
            health = json.load(response)
        self.assertEqual(health["status"], "ok")
        self.assertGreaterEqual(health["training_rows"], 40)
        body = json.dumps({"complaint": {"complaint_type": "wire_damage", "description": "Live wire is sparking across a crowded road"}, "candidates": []}).encode()
        request = Request(self.base + "/v1/analyze", data=body, headers={"Content-Type": "application/json", "X-AI-Service-Key": app.API_KEY})
        with urlopen(request) as response:
            result = json.load(response)
        self.assertEqual(result["priority"]["label"], "Critical")
        self.assertFalse(result["duplicate"]["is_duplicate"])
        self.assertIn("model_version", result)

    def test_predict_endpoint_detects_category_and_priority_with_cors(self):
        request = Request(self.base + "/predict", data=json.dumps({
            "description": "A transformer is smoking with flames beside nearby homes."
        }).encode(), headers={"Content-Type": "application/json"})
        with urlopen(request) as response:
            result = json.load(response)
            self.assertEqual(response.headers["Access-Control-Allow-Origin"], "*")
        self.assertEqual(result["category"], "transformer_fault")
        self.assertEqual(result["priority"], "High")
        preflight = Request(self.base + "/predict", method="OPTIONS")
        with urlopen(preflight) as response:
            self.assertEqual(response.status, 204)
            self.assertEqual(response.headers["Access-Control-Allow-Origin"], "*")

    def test_invalid_payload_returns_400(self):
        request = Request(self.base + "/v1/analyze", data=b'{"complaint":{}}', headers={"Content-Type": "application/json", "X-AI-Service-Key": app.API_KEY})
        with self.assertRaises(HTTPError) as error:
            urlopen(request)
        self.assertEqual(error.exception.code, 400)
        error.exception.close()

    def test_unknown_category_returns_clear_400_error(self):
        body = json.dumps({"complaint": {"complaint_type": "imaginary_category", "description": "An electricity fault is reported."}, "candidates": []}).encode()
        request = Request(self.base + "/v1/analyze", data=body, headers={"Content-Type": "application/json", "X-AI-Service-Key": app.API_KEY})
        with self.assertRaises(HTTPError) as error:
            urlopen(request)
        self.assertEqual(error.exception.code, 400)
        response = json.load(error.exception)
        self.assertIn("Unsupported complaint_type 'imaginary_category'", response["error"])
        self.assertIn("wire_damage", response["error"])
        error.exception.close()

    def test_every_training_category_remains_accepted_by_api(self):
        for category in app.MODEL.categories:
            with self.subTest(category=category):
                body = json.dumps({"complaint": {"complaint_type": category, "description": "A reported electricity fault needs review."}, "candidates": []}).encode()
                request = Request(self.base + "/v1/analyze", data=body, headers={"Content-Type": "application/json", "X-AI-Service-Key": app.API_KEY})
                with urlopen(request) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn(json.load(response)["priority"]["label"], {"Low", "Medium", "High", "Critical"})


if __name__ == "__main__":
    unittest.main()
