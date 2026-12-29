"""Opt-in, synthetic OpenAI integration check. Uses a disposable SQLite database."""

import json
import os
import re
import tempfile

from fastapi.testclient import TestClient

from .main import app
from .memory import Project, extract

MOTORS = "Explain the difference between an induction motor and a synchronous motor in three sentences."
SETUP = "Our experimental setup uses an accelerometer mounted on the motor housing to measure vibrations."
ALTERNATIVE = "We could also explore using a microphone for acoustic fault detection."


def exercise(client):
    p = client.post("/v1/projects", json={"name": "Synthetic motor lab"}).json()
    path = "/v1/projects/" + p["id"]

    def post(endpoint, **body):
        nonlocal p
        response = client.post(
            path + endpoint, json={"revision": p["revision"], **body}
        )
        response.raise_for_status()
        p = response.json()

    def send(prompt, mode=None):
        nonlocal p
        sid = p["sessions"][-1]["id"]
        response = client.post(
            path + f"/sessions/{sid}/messages?stream=true",
            json={"revision": p["revision"], "text": prompt, "live": True},
        )
        response.raise_for_status()
        events = [json.loads(line) for line in response.iter_lines()]
        if "error" in events[-1]:
            raise RuntimeError(events[-1]["error"])
        p = events[-1]["project"]
        user, reply = p["sessions"][-1]["messages"][-2:]
        assert user["text"] == prompt
        assert reply["mode"] == (mode or os.environ["OPENAI_MODEL"])
        if not mode:
            assert reply["text"] and reply["text"] == "".join(
                e["delta"] for e in events[:-1]
            )
        return user["id"], reply

    def propose(prompt, value):
        assert extract(Project.model_validate(p), prompt) is None
        source, reply = send(prompt, "model extraction · template")
        item = next(m for m in p["memories"] if m["id"] in reply["changes"])
        assert item["subject"] == "sensor" and item["category"] == "decision"
        assert item["status"] == "proposed" and item["sources"] == [source]
        assert value in item["value"].lower() and isinstance(item["reason"], str)
        assert all(0 <= item[k] <= 1 for k in ("confidence", "importance"))
        return item, source

    _, reply = send(MOTORS)
    answer = reply["text"].lower()
    assert "induction" in answer and "synchronous" in answer
    assert len(re.findall(r"[.!?](?:\s|$)", answer)) == 3
    print("A passed", reply["text"])
    item, original = propose(SETUP, "accelerometer")
    post("/memories/" + item["id"], action="confirm", session=p["sessions"][0]["id"])
    confirmed = p["memories"][-1]
    assert confirmed["status"] == "confirmed" and original in confirmed["sources"]
    print("B passed", item["subject"], item["value"])
    post("/sessions")
    p = client.get(path).json()
    assert not p["sessions"][-1]["messages"]
    _, reply = send("Which sensor are we using in our experimental setup?")
    assert "accelerometer" in reply["text"].lower() and original in reply["sources"]
    print("C passed", reply["text"])
    propose(ALTERNATIVE, "microphone")
    _, reply = send("Which sensor have we currently confirmed?")
    assert "accelerometer" in reply["text"].lower() and original in reply["sources"]
    assert [m["id"] for m in p["memories"] if m["status"] == "confirmed"] == [
        confirmed["id"]
    ]
    print("D passed", reply["text"])
    old, _ = send("Decision: classifier = k-NN", "offline template")
    new, _ = send(
        "We have decided to replace KNN with SVM because we want to investigate margin-based classification.",
        "offline template",
    )
    previous, current = client.get(path + "/history?subject=classifier").json()
    assert previous["status"] == "superseded" and previous["value"] == "k-NN"
    assert current["parent"] == previous["id"] and current["status"] == "confirmed"
    assert current["value"] == "SVM" and "margin" in current["reason"]
    _, reply = send("Why was k-NN replaced and which classifier is current?")
    assert {old, new} <= set(reply["sources"])
    assert all(
        word in reply["text"].lower().replace("-", "")
        for word in ("knn", "svm", "margin")
    )
    print("E passed", reply["text"])
    _, reply = send("What rotor diameter did we record for our project?")
    assert not reply["sources"]
    assert re.search(
        r"not|never|no |unknown|insufficient|haven.t|don.t|isn.t|missing",
        reply["text"],
        re.IGNORECASE,
    )
    print("F passed", reply["text"])


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        os.environ.update(
            CORTEX_DB=tmp + "/lab.sqlite",
            SUPABASE_URL="",
            DATABASE_URL="",
            CORTEX_PHONE_PIN="",
        )
        with TestClient(app) as client:
            if not client.get("/v1/health").json()["live"]:
                raise SystemExit(
                    "Live checks pending. Set OPENAI_API_KEY in the repository root .env and check model settings."
                )
            exercise(client)
