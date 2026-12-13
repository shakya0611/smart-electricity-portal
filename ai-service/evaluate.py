"""Repeatable, group-aware evaluation for the complaint-priority model.

The shipped CSV is small and training-style data. This utility reports that
limitation explicitly; it never promotes the output to a production KPI.
"""
from __future__ import annotations

import argparse
import csv
import json
import random
from collections import Counter, defaultdict
from pathlib import Path

from model import PRIORITIES, PriorityModel


def group_key(row: dict[str, str]) -> str:
    explicit = (row.get("incident_id") or row.get("duplicate_group_id") or "").strip()
    if explicit:
        return explicit
    # Existing training rows lack incident IDs. Normalize a stable surrogate so
    # exact repeated reports cannot leak between splits.
    return "text:" + " ".join((row.get("description") or "").lower().split())


def split_rows(rows: list[dict[str, str]], seed: int) -> tuple[list[dict], list[dict], list[dict]]:
    grouped: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        grouped[group_key(row)].append(row)
    by_label: dict[str, list[tuple[str, list[dict]]]] = defaultdict(list)
    for key, group in grouped.items():
        label = group[0]["priority"]
        by_label[label].append((key, group))
    rng = random.Random(seed)
    train: list[dict] = []
    validation: list[dict] = []
    test: list[dict] = []
    for label in PRIORITIES:
        groups = by_label[label]
        rng.shuffle(groups)
        # Preserve at least one group per class for training when possible.
        train_count = max(1, round(len(groups) * 0.60))
        validation_count = round(len(groups) * 0.20)
        for _, group in groups[:train_count]: train.extend(group)
        for _, group in groups[train_count:train_count + validation_count]: validation.extend(group)
        for _, group in groups[train_count + validation_count:]: test.extend(group)
    return train, validation, test


def metrics(model: PriorityModel, rows: list[dict]) -> dict:
    confusion = {actual: {predicted: 0 for predicted in PRIORITIES} for actual in PRIORITIES}
    for row in rows:
        predicted = model.predict(row)["label"]
        confusion[row["priority"]][predicted] += 1
    total = max(len(rows), 1)
    per_class = {}
    for label in PRIORITIES:
        tp = confusion[label][label]
        fp = sum(confusion[actual][label] for actual in PRIORITIES if actual != label)
        fn = sum(confusion[label][predicted] for predicted in PRIORITIES if predicted != label)
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        per_class[label] = {"precision": round(precision, 4), "recall": round(recall, 4), "f1": round(f1, 4), "support": sum(confusion[label].values())}
    return {"rows": len(rows), "accuracy": round(sum(confusion[label][label] for label in PRIORITIES) / total, 4),
            "macro_f1": round(sum(per_class[label]["f1"] for label in PRIORITIES) / len(PRIORITIES), 4),
            "critical_recall": per_class["Critical"]["recall"], "per_class": per_class, "confusion_matrix": confusion}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path(__file__).parent / "data" / "priority_training.csv")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--seed", type=int, default=1729)
    args = parser.parse_args()
    with args.data.open(newline="", encoding="utf-8") as source:
        rows = list(csv.DictReader(source))
    labels = Counter(row.get("priority") for row in rows)
    if len(rows) < 40 or any(labels[label] < 3 for label in PRIORITIES):
        raise SystemExit("Evaluation requires at least 40 labeled rows and at least three examples of each priority class.")
    train, validation, test = split_rows(rows, args.seed)
    model = PriorityModel(args.data, rows=train)
    report = {
        "dataset": str(args.data), "dataset_origin": "unverified training-style data unless an operator supplies the reviewed template fields",
        "seed": args.seed, "grouping": "incident_id/duplicate_group_id when present; normalized description fallback otherwise",
        "label_distribution": dict(labels), "split_sizes": {"train": len(train), "validation": len(validation), "test": len(test)},
        "validation": metrics(model, validation), "test": metrics(model, test),
        "interpretation": "This result is not a production accuracy claim without independently reviewed incident-level labels."
    }
    raw = json.dumps(report, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(raw, encoding="utf-8")
    else:
        print(raw, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
