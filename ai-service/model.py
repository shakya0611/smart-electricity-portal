"""Dependency-free text models for electricity complaint triage."""
from __future__ import annotations

import csv
import hashlib
import math
import random
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

TOKEN_RE = re.compile(r"[a-z0-9]+")
PRIORITIES = ("Low", "Medium", "High", "Critical")
STOP_WORDS = {"a", "an", "the", "and", "or", "of", "to", "in", "on", "at", "for", "is", "are", "has", "have", "with", "from", "near", "our", "my", "it", "this", "that", "by", "after"}
SAFETY_RULES = (
    ("fallen_or_downed_live_wire", ("fallen wire", "downed wire", "live wire", "live cable", "exposed live", "hanging live")),
    ("electric_shock_or_electrocution", ("electric shock", "electrocut", "electrocution")),
    ("fire_or_smoke", ("electrical fire", "transformer fire", "fire from", "smoke from", "sparking fire", "flames")),
    ("sparking_in_public_area", ("sparking", "spark", "arcing")),
)


def tokens(text: str) -> list[str]:
    words = [word for word in TOKEN_RE.findall(str(text).lower()) if word not in STOP_WORDS]
    # Small suffix normalization makes common forms (spark/sparking, wire/wires)
    # share learned features without requiring a runtime NLP package.
    normalized = []
    for word in words:
        if len(word) > 5 and word.endswith("ing"):
            word = word[:-3]
        elif len(word) > 4 and word.endswith("ed"):
            word = word[:-2]
        elif len(word) > 4 and word.endswith("s"):
            word = word[:-1]
        normalized.append(word)
    terms = normalized[:]
    terms.extend(f"{left}_{right}" for left, right in zip(normalized, normalized[1:]))
    return terms


class Tfidf:
    def __init__(self) -> None:
        self.idf: dict[str, float] = {}

    def fit(self, documents: list[str]) -> "Tfidf":
        document_frequency: Counter[str] = Counter()
        for document in documents:
            document_frequency.update(set(tokens(document)))
        count = max(len(documents), 1)
        self.idf = {term: math.log((1 + count) / (1 + seen)) + 1 for term, seen in document_frequency.items()}
        return self

    def transform(self, document: str) -> dict[str, float]:
        counts = Counter(tokens(document))
        weighted = {term: (1 + math.log(freq)) * self.idf[term] for term, freq in counts.items() if term in self.idf}
        norm = math.sqrt(sum(value * value for value in weighted.values()))
        return {term: value / norm for term, value in weighted.items()} if norm else {}


def cosine(left: dict[str, float], right: dict[str, float]) -> float:
    if len(left) > len(right):
        left, right = right, left
    return max(0.0, min(1.0, sum(value * right.get(term, 0.0) for term, value in left.items())))


def _unigram_similarity(left: str, right: str) -> float:
    left_terms = {term for term in tokens(left) if "_" not in term}
    right_terms = {term for term in tokens(right) if "_" not in term}
    if not left_terms or not right_terms:
        return 0.0
    return len(left_terms & right_terms) / len(left_terms | right_terms)


def _address_similarity(left: str, right: str) -> float:
    left_terms = {term for term in TOKEN_RE.findall(str(left).lower()) if term not in STOP_WORDS}
    right_terms = {term for term in TOKEN_RE.findall(str(right).lower()) if term not in STOP_WORDS}
    if not left_terms or not right_terms:
        return 0.0
    return len(left_terms & right_terms) / len(left_terms | right_terms)


def _coordinate(value: object) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _distance_km(left: dict, right: dict) -> float | None:
    lat1, lon1 = _coordinate(left.get("latitude")), _coordinate(left.get("longitude"))
    lat2, lon2 = _coordinate(right.get("latitude")), _coordinate(right.get("longitude"))
    if None in (lat1, lon1, lat2, lon2):
        return None
    radius = 6371.0
    d_lat, d_lon = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(d_lat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    return radius * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _time_similarity(value: object) -> float:
    if not value:
        return 0.0
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        age_hours = abs((datetime.now(timezone.utc) - parsed.astimezone(timezone.utc)).total_seconds()) / 3600
    except (TypeError, ValueError):
        return 0.0
    if age_hours <= 24:
        return 1.0
    if age_hours <= 24 * 7:
        return 0.65
    if age_hours <= 24 * 30:
        return 0.25
    return 0.0


def duplicate_analysis(complaint: dict, candidates: list[dict], threshold: float) -> dict:
    query_category = str(complaint.get("complaint_type", "")).strip().lower()
    query_district = complaint.get("district_id")
    eligible = [item for item in candidates if
                str(item.get("complaint_type", "")).strip().lower() == query_category
                and query_district is not None
                and str(item.get("district_id")) == str(query_district)
                and str(item.get("status", "")).lower() not in {"resolved", "rejected"}]
    query_text = f"{query_category} {complaint.get('description', '')} {complaint.get('address', '')}"
    docs = [query_text] + [f"{item.get('complaint_type', '')} {item.get('description', '')} {item.get('address', '')}" for item in eligible]
    vectorizer = Tfidf().fit(docs)
    query_vector = vectorizer.transform(query_text)
    matches = []
    for item, doc in zip(eligible, docs[1:]):
        phrase_score = cosine(query_vector, vectorizer.transform(doc))
        word_score = _unigram_similarity(query_text, doc)
        text_score = (phrase_score + word_score) / 2
        address_score = _address_similarity(complaint.get("address", ""), item.get("address", ""))
        distance = _distance_km(complaint, item)
        if distance is None:
            proximity_score = 0.4 if complaint.get("division_id") and str(complaint.get("division_id")) == str(item.get("division_id")) else 0.0
        elif distance <= 0.25:
            proximity_score = 1.0
        elif distance <= 1:
            proximity_score = 0.8
        elif distance <= 5:
            proximity_score = 0.45
        else:
            proximity_score = 0.0
        recent_score = _time_similarity(item.get("created_at"))
        # Same category and district are mandatory gates above. The weighted score
        # makes a phrase match alone insufficiently decisive in a different place.
        score = 0.10 + 0.65 * text_score + 0.10 * address_score + 0.10 * proximity_score + 0.05 * recent_score
        signals = ["same_category", "same_district", f"text_similarity:{text_score:.2f}"]
        if address_score: signals.append(f"address_similarity:{address_score:.2f}")
        if distance is not None: signals.append(f"distance_km:{distance:.2f}")
        elif proximity_score: signals.append("same_division")
        if recent_score: signals.append("recent_active_incident")
        matches.append({"complaint_id": item.get("id"), "public_id": item.get("public_id"), "similarity": round(min(score, 1.0), 4), "signals": signals})
    matches.sort(key=lambda item: (-item["similarity"], str(item.get("public_id") or "")))
    top_score = matches[0]["similarity"] if matches else 0.0
    qualifying = [item for item in matches if item["similarity"] >= threshold]
    return {"threshold": threshold, "max_similarity": top_score, "is_duplicate": bool(qualifying), "matches": qualifying[:5]}


def safety_indicators(complaint: dict) -> list[str]:
    text = " ".join((str(complaint.get("complaint_type", "")), str(complaint.get("description", "")), str(complaint.get("address", "")))).lower()
    indicators = [name for name, phrases in SAFETY_RULES if any(phrase in text for phrase in phrases)]
    # "Sparking" on its own may be a minor meter issue; retain the critical
    # safety rule only where people, road, public, or a live conductor is also mentioned.
    if "sparking_in_public_area" in indicators and not any(word in text for word in ("road", "street", "public", "people", "pedestrian", "live", "cable", "wire")):
        indicators.remove("sparking_in_public_area")
    return indicators


class PriorityModel:
    """Multinomial logistic regression trained from the included CSV labels."""
    def __init__(self, data_path: Path, epochs: int = 240, regularization: float = 0.002, rows: list[dict] | None = None) -> None:
        self.data_path = data_path
        self.labels = list(PRIORITIES)
        self.vectorizer = Tfidf()
        self.weights: dict[str, dict[str, float]] = {label: {} for label in self.labels}
        self.bias = {label: 0.0 for label in self.labels}
        self.training_rows = 0
        self.categories: tuple[str, ...] = ()
        self.category_centroids: dict[str, dict[str, float]] = {}
        self.model_version = ""
        self._provided_rows = rows
        self.train(epochs, regularization)

    @staticmethod
    def _features(vector: dict[str, float], category: str) -> dict[str, float]:
        features = dict(vector)
        features[f"category_{category.lower()}"] = 1.0
        return features

    def train(self, epochs: int, regularization: float) -> None:
        if self._provided_rows is None:
            with self.data_path.open(newline="", encoding="utf-8") as source:
                rows = list(csv.DictReader(source))
        else:
            rows = list(self._provided_rows)
        if len(rows) < 12 or not set(PRIORITIES).issubset({row["priority"] for row in rows}):
            raise ValueError("Training CSV must contain at least 12 examples and all four priority labels.")
        self.training_rows = len(rows)
        self.categories = tuple(sorted({row["complaint_type"].strip() for row in rows}))
        version_data = self.data_path.read_bytes() if self._provided_rows is None else repr(sorted(rows, key=lambda row: (row.get("complaint_type", ""), row.get("description", ""), row.get("priority", "")))).encode()
        self.model_version = hashlib.sha256(version_data + Path(__file__).read_bytes()).hexdigest()[:12]
        self.vectorizer.fit([row["description"] for row in rows])
        examples = [(self._features(self.vectorizer.transform(row["description"]), row["complaint_type"]), row["priority"]) for row in rows]
        category_features: dict[str, Counter[str]] = {category: Counter() for category in self.categories}
        category_counts: Counter[str] = Counter()
        for row in rows:
            category = row["complaint_type"].strip()
            category_features[category].update(self.vectorizer.transform(row["description"]))
            category_counts[category] += 1
        self.category_centroids = {
            category: {feature: value / category_counts[category] for feature, value in features.items()}
            for category, features in category_features.items()
        }
        rng = random.Random(1729)
        for epoch in range(epochs):
            order = list(range(len(examples)))
            rng.shuffle(order)
            rate = 0.22 / (1 + epoch * 0.012)
            for index in order:
                features, expected = examples[index]
                probabilities = self._probabilities(features)
                for label in self.labels:
                    error = (1.0 if label == expected else 0.0) - probabilities[label]
                    weights = self.weights[label]
                    for feature, value in features.items():
                        weights[feature] = weights.get(feature, 0.0) + rate * (error * value - regularization * weights.get(feature, 0.0))
                    self.bias[label] += rate * error

    def predict_category(self, description: str) -> str:
        text = description.lower()
        category_cues = (
            ("power_theft", ("theft", "illegal connection", "meter bypass", "power bypass")),
            ("transformer_fault", ("transformer",)),
            ("meter_problem", ("meter", "metering")),
            ("damaged_pole", ("pole",)),
            ("wire_damage", ("wire", "cable", "power line")),
            ("power_outage", ("outage", "blackout", "no electricity", "no power", "power cut")),
        )
        for category, cues in category_cues:
            if category in self.categories and any(cue in text for cue in cues):
                return category
        vector = self.vectorizer.transform(description)
        if not vector:
            return "other"
        return max(self.categories, key=lambda category: cosine(vector, self.category_centroids[category]))

    def _probabilities(self, features: dict[str, float]) -> dict[str, float]:
        logits = {label: self.bias[label] + sum(self.weights[label].get(feature, 0.0) * value for feature, value in features.items()) for label in self.labels}
        maximum = max(logits.values())
        exp = {label: math.exp(max(-60.0, score - maximum)) for label, score in logits.items()}
        total = sum(exp.values()) or 1.0
        return {label: score / total for label, score in exp.items()}

    def predict(self, complaint: dict, manual_review_threshold: float = 0.65) -> dict:
        description = str(complaint.get("description", ""))
        category = str(complaint.get("complaint_type", "other"))
        features = self._features(self.vectorizer.transform(description), category)
        probabilities = self._probabilities(features)
        label = max(self.labels, key=lambda item: probabilities[item])
        contributions = sorted(((self.weights[label].get(feature, 0.0) * value, feature) for feature, value in features.items()), reverse=True)
        explanation = [term.removeprefix("category_").replace("_", " ") for value, term in contributions if value > 0.025][:4]
        if not explanation:
            explanation = ["category and complaint description learned from labeled training examples"]
        indicators = safety_indicators(complaint)
        if indicators:
            return {"label": "Critical", "confidence": 1.0,
                    "scores": {key: 1.0 if key == "Critical" else 0.0 for key in self.labels},
                    "explanation": ["deterministic public-safety rule: " + indicator.replace("_", " ") for indicator in indicators],
                    "safety_override": True, "safety_indicators": indicators, "requires_manual_review": False}
        return {"label": label, "confidence": round(probabilities[label], 4),
                "scores": {key: round(value, 4) for key, value in probabilities.items()},
                "explanation": explanation, "safety_override": False, "safety_indicators": [],
                "requires_manual_review": probabilities[label] < manual_review_threshold}
