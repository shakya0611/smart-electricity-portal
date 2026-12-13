# Electricity complaint AI service

This service is a separate Python HTTP process. It provides two data-driven modules:

1. **Duplicate complaint detection:** word and adjacent-word TF-IDF vectors with cosine similarity. The Node backend sends recent active complaints from the same complaint category and district. The service returns scored likely matches above the configurable `AI_DUPLICATE_THRESHOLD` (default `0.60`). Resolved/rejected items and other districts are excluded by the backend and filtered again by the service.
2. **Fault priority recommendation:** a multinomial logistic regression classifier trained when the service starts from `data/priority_training.csv`. Its output includes learned class probabilities, raw (uncalibrated) softmax confidence, a model version derived from the training data and algorithm source, and strongest positive learned text/category signals. The Node backend stores the recommendation and confidence and uses the learned label as initial operational priority. This is a triage aid for officer verification, not a claim that sample training labels represent a utility's validated safety policy.

The training CSV contains synthetic educational examples. Replace or extend it with reviewed, representative, privacy-scrubbed, labeled historical data before operational use. Restart the service to train a new model version. Predictions are computed at runtime; no complaint-to-prediction lookup table is used. The service uses only the Python standard library. The backend sends the complaint description, category, district scope, and limited candidate descriptions; it does not send the citizen's name, phone, consumer number, or street address. Current labels are based on text, not telemetry from grid sensors.

## Setup

Python 3.9 or newer is required. From the project root:

```sh
python3 -m venv ai-service/.venv
ai-service/.venv/bin/python -m pip install -r ai-service/requirements.txt
ai-service/.venv/bin/python ai-service/app.py
```

`requirements.txt` documents that there are no third-party runtime packages. The install command is optional if using the system Python. The service listens on `127.0.0.1:5000` by default.

Configure the Node backend (`backend/.env`) with:

```dotenv
AI_SERVICE_URL=http://127.0.0.1:5000
AI_SERVICE_TIMEOUT_MS=1200
AI_DUPLICATE_LOOKBACK_DAYS=30
```

To share the service across hosts, bind it deliberately with `AI_SERVICE_HOST` and protect it using the same random `AI_SERVICE_API_KEY` value in both processes. Keep it on a trusted private network. The Node complaint submit route degrades safely if AI is unavailable: it accepts the citizen complaint with the existing Medium operational default and reports `ai_analysis.available: false`; it does not fabricate a classifier result.

## API

`GET /health` returns readiness, model version, number of training rows, and duplicate threshold.

`POST /predict` accepts a JSON `description` and returns an inferred complaint `category` and a `priority` recommendation (`High`, `Medium`, or `Low`). This endpoint enables CORS for direct browser requests and is available without the Node backend.

`POST /v1/analyze` accepts JSON:

```json
{
  "complaint": {
    "complaint_type": "wire_damage",
    "description": "A broken live cable is sparking beside a busy road.",
    "address": "Example locality",
    "district_id": 3
  },
  "candidates": [
    {
      "id": 19,
      "public_id": "CMP-EXAMPLE-19",
      "complaint_type": "wire_damage",
      "description": "A live cable has fallen and is sparking near the main road.",
      "address": "Example locality",
      "district_id": 3,
      "status": "Submitted"
    }
  ]
}
```

The response contains `priority.label`, its learned class `scores`, `confidence`, `explanation`, and `duplicate.matches` with similarity scores. Candidates sent by the backend contain only records from the configured recent lookback window, same category and district, and active statuses. Citizen-facing complaint responses return a match count and warning without disclosing another citizen's complaint ID.

## Tests

Run model and local HTTP endpoint tests (no network download or MySQL needed):

```sh
python3 -m unittest discover -s ai-service/tests -v
```

Run Node client contract tests:

```sh
cd backend
npm test
```
