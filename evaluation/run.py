"""Offline, source-level experiment with an identical rule-based reader."""

import json
import re
import time
from pathlib import Path

import numpy as np
import pandas as pd
import tiktoken

from backend import memory as mem

ROOT = Path(__file__).resolve().parent
CASES = [
    (
        "Induction motor fault detection",
        "classifier",
        "k-NN",
        "SVM",
        "test a margin-based classifier",
        "rotor speed",
    ),
    (
        "Battery state of charge",
        "estimator",
        "EKF",
        "UKF",
        "propagate nonlinear uncertainty",
        "cell supplier",
    ),
    (
        "Load forecasting",
        "horizon",
        "24 hours",
        "48 hours",
        "support day-ahead bids",
        "station",
    ),
    (
        "Solar power prediction",
        "feature",
        "irradiance",
        "cloud cover",
        "study cloud transients",
        "inverter",
    ),
    (
        "Agent memory",
        "vector store",
        "FAISS",
        "Qdrant",
        "filter by project",
        "tokenizer",
    ),
    (
        "Software architecture",
        "database",
        "PostgreSQL",
        "MongoDB",
        "support flexible documents",
        "frontend",
    ),
    (
        "Bearing diagnosis",
        "sensor",
        "accelerometer",
        "microphone",
        "avoid contact mounting",
        "bearing size",
    ),
    (
        "Battery state of charge II",
        "dataset",
        "CALCE",
        "NASA",
        "include more cycling profiles",
        "charger",
    ),
    (
        "Solar forecasting",
        "metric",
        "RMSE",
        "MAE",
        "limit outlier sensitivity",
        "sampling interval",
    ),
    (
        "Agent memory II",
        "index",
        "HNSW",
        "IVF",
        "reduce memory overhead",
        "language model",
    ),
]


def dataset():
    for i, (project, subject, a, b, reason, unknown) in enumerate(CASES):
        first = (
            f"Decision: {subject} = {a}"
            if i % 2
            else f"We selected {a} as the {subject}."
        )
        sessions = [
            first,
            "Task: Prepare the appendix",
            "Observation: Calibration will be documented on Monday",
            f"Proposal: {subject} = {b}",
            f"Correction: {subject} = {b} because {reason}",
            "Task: Update figures",
            "Observation: Documentation is ready",
        ]
        for group, end, question, evidence, answer, why in [
            ("recall", 3, f"Which {subject} did we select?", [0], a, ""),
            ("tentative", 4, f"What is our confirmed {subject}?", [0, 3], a, ""),
            ("update", 7, f"Which {subject} are we using now?", [4], b, ""),
            (
                "history",
                7,
                f"Why did we replace {a} as our {subject}?",
                [0, 4],
                b,
                reason,
            ),
            ("unknown", 7, f"What is the chosen {unknown}?", [], None, ""),
        ]:
            yield {
                "project": project,
                "group": group,
                "sessions": sessions[:end],
                "question": question,
                "evidence": evidence,
                "answer": answer,
                "reason": why,
            }


def flat(texts, q):
    tokens = [re.findall(r"\w+", s.lower()) for s in [*texts, q]]
    vocab = sorted(set().union(*tokens))
    matrix = np.array([[line.count(t) for t in vocab] for line in tokens], dtype=float)
    matrix *= 1 + np.log((len(texts) + 1) / (1 + (matrix[:-1] > 0).sum(axis=0)))
    matrix /= np.maximum(np.linalg.norm(matrix, axis=1, keepdims=True), 1e-9)
    scores = matrix[:-1] @ matrix[-1]
    return [int(i) for i in np.argsort(-scores, kind="stable") if scores[i] > 0]


def index(variant, texts):
    p = mem.Project(name="anonymous", sessions=[])
    if variant in ("C", "D"):
        for text in texts:
            s = mem.Session()
            p.sessions.append(s)
            mem.turn(p, s.id, text, aware=variant == "D")
    return p


def search(variant, p, texts, q):
    if variant == "A":
        order = list(reversed(range(len(texts))))
    elif variant == "B":
        order = flat(texts, q)
    else:
        _, items = mem.retrieve(p, q)
        lookup = {s.messages[0].id: i for i, s in enumerate(p.sessions)}
        order = list(
            dict.fromkeys(lookup[src] for m in items for src in reversed(m.sources))
        )
    result = []
    budget = 256
    for i in order:
        size = len(texts[i].encode()) + 1
        if len(result) >= 3 or size > budget:
            break
        result.append(i)
        budget -= size
    return sorted(result)


def read(texts, q):
    # Same reader across all arms. Only original retrieved user text is supplied.
    p = mem.Project(name="reader")
    for text in texts:
        mem.turn(p, p.sessions[0].id, text)
    _, items = mem.retrieve(p, q)
    accepted = [m for m in items if m.status == "confirmed"]
    return (
        (accepted[0].value, accepted[0].reason, accepted[0].parent is not None)
        if accepted
        else (None, "", False)
    )


def run():
    codec = tiktoken.get_encoding("cl100k_base")
    cases = list(dataset())
    (ROOT / "synthetic.json").write_text(json.dumps(cases, indent=2))
    results = []
    for case in cases:
        for variant in "ABCD":
            texts, q = case["sessions"], case["question"]
            p = index(variant, texts)
            start = time.perf_counter_ns()
            found = search(variant, p, texts, q)
            latency = (time.perf_counter_ns() - start) / 1e6
            context = [texts[i] for i in found]
            answer, why, parent = read(context, q)
            gold = set(case["evidence"])
            hits = len(gold.intersection(found))
            good = answer == case["answer"] and (
                not case["reason"] or (why == case["reason"] and parent)
            )
            results.append(
                {
                    "project": case["project"],
                    "group": case["group"],
                    "variant": variant,
                    "sources": found,
                    "answer": answer,
                    "reason": why,
                    "correct": good,
                    "precision": hits / len(found) if found else None,
                    "recall": hits / len(gold) if gold else None,
                    "false_update": (answer is not None and not good)
                    if case["group"] == "tentative"
                    else None,
                    "missed_update": (not good) if case["group"] == "update" else None,
                    "latency_ms": latency,
                    "context_tokens": len(codec.encode("\n".join(context))),
                    "context_bytes": sum(len(x.encode()) + 1 for x in context),
                }
            )
    folder = ROOT / "results"
    folder.mkdir(exist_ok=True)
    df = pd.DataFrame(results)
    df.to_csv(folder / "records.csv", index=False)
    (folder / "records.json").write_text(json.dumps(results, indent=2))
    scores = df.groupby("variant")[
        [
            "correct",
            "precision",
            "recall",
            "latency_ms",
            "context_bytes",
            "context_tokens",
            "false_update",
            "missed_update",
        ]
    ].mean()
    summary = scores.join(
        df.pivot_table(
            index="variant",
            columns="group",
            values="correct",
            aggfunc="mean",
            observed=True,
        ).add_prefix("accuracy_")
    ).round(4)
    summary.to_csv(folder / "summary.csv")
    summary.reset_index().to_json(folder / "summary.json", orient="records", indent=2)
    print(summary.to_string())
    bars = []
    for i, (name, row) in enumerate(summary.iterrows()):
        y = 52 + i * 40
        bars.append(
            f'<text x="10" y="{y + 15}">{name}</text><rect x="42" y="{y}" height="20" width="{row.correct * 300}" fill="#146858"/><text x="355" y="{y + 15}">{row.correct:.0%}</text>'
        )
    (folder / "accuracy.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" width="430" height="215"><rect width="100%" height="100%" fill="white"/><text x="10" y="25">Synthetic · shared rule reader accuracy (50 questions)</text>'
        + "".join(bars)
        + "</svg>"
    )


if __name__ == "__main__":
    run()
