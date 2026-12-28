import asyncio

import pytest
from fastapi.testclient import TestClient

from backend import memory as m
from backend.main import app, identity
from backend.repository import save, store


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("CORTEX_DB", str(tmp_path / "test.db"))
    for key in ("DATABASE_URL", "SUPABASE_URL", "OPENAI_API_KEY"):
        monkeypatch.delenv(key, raising=False)
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def talk(p, text):
    return m.turn(p, p.sessions[-1].id, text)


def test_demo():
    p = m.demo()
    assert len(p.sessions) == 8
    responses = [s.messages[-1] for s in p.sessions]
    assert "Current · classifier: k-NN" in responses[3].text
    assert "not confirmed" in responses[3].text
    assert "SVM" in responses[6].text and "k-NN" not in responses[6].text
    assert "margin-based" in responses[7].text and "k-NN" in responses[7].text
    assert p.sessions[0].messages[0].id in responses[7].sources
    first, second = [x for x in p.memories if x.effective]
    assert second.parent == first.id and first.ended == second.effective


def test_database():
    p = m.Project(name="Software")
    for line in [
        "We have decided to use PostgreSQL.",
        "Let's explore MongoDB as an alternative.",
        "MongoDB seems interesting.",
        "Should we switch to MongoDB?",
    ]:
        p.sessions.append(m.Session())
        talk(p, line)
    assert len(p.memories) == 2
    assert (
        "Current · database: PostgreSQL"
        in talk(p, "Which database are we currently using?").text
    )
    talk(
        p,
        "We have officially decided to replace PostgreSQL with MongoDB because we need a more flexible document structure.",
    )
    answer = talk(p, "Which database are we using and why did we change?")
    assert (
        "Previously · database: PostgreSQL" in answer.text and "flexible" in answer.text
    )
    talk(p, "Replace PostgreSQL with Redis.")
    assert p.memories[-1].status == "uncertain"


def test_review_duplicate_and_restore():
    p = m.Project(name="X")
    sid = p.sessions[0].id
    for _ in range(2):
        talk(p, "Decision: motor = M1")
    assert len(p.memories) == 1 and len(p.memories[0].sources) == 2
    talk(p, "Proposal: motor = M2")
    alt = p.memories[-1]
    m.review(p, alt.id, "reject", sid)
    assert "M2" not in talk(p, "Which motor?").text
    m.review(p, alt.id, "restore", sid)
    current = p.memories[-1]
    m.review(p, current.id, "edit", sid, "M3")
    assert "M3" in talk(p, "Which motor?").text
    m.review(p, p.memories[-1].id, "delete", sid)
    assert not talk(p, "Which motor?").sources


def test_multi_and_budget():
    p = m.Project(name="Lab")
    for value in ("test", "verify"):
        talk(p, "Task: " + value)
        m.review(p, p.memories[-1].id, "confirm", p.sessions[0].id)
    assert len(m.retrieve(p, "What are the next steps?")[1]) == 2
    assert not m.working(p.sessions[0], p.memories, "current", 3)[0]
    assert m.score(p.memories[0], "task", None, 0) > m.score(
        p.memories[0], "xyz", None, 5
    )
    assert m.cosine([1, 0], [1, 0]) == 1


def test_no_implicit_confirmation():
    p = m.Project(name="Lab")
    for question in [
        "Do we use MySQL?",
        "Maybe we should use MySQL",
        "API key: secret",
        "I have not decided to use MySQL.",
    ]:
        talk(p, question)
    assert not p.memories
    assert not talk(p, "What is our database?").sources


def test_auth_and_scope(client):
    app.dependency_overrides[identity] = lambda: "one"
    a = client.post("/v1/demo").json()
    b = client.post("/v1/projects", json={"name": "Other"}).json()
    path = "/v1/projects/" + b["id"]
    assert client.get(path + "/memories").json() == []
    assert (
        client.post(
            path + "/sessions/" + a["sessions"][0]["id"] + "/messages",
            json={"text": "Hi", "revision": 1},
        ).status_code
        == 404
    )
    assert client.post(path + "/reset", json={"revision": 1}).status_code == 403
    app.dependency_overrides[identity] = lambda: "two"
    assert client.get(path).status_code == 404
    assert client.get("/v1/projects").json() == []


def test_api(client, monkeypatch):
    assert client.post("/v1/projects", json={"name": " "}).status_code == 422
    p = client.post("/v1/demo").json()
    path = "/v1/projects/" + p["id"]
    url = path + "/sessions/" + p["sessions"][0]["id"] + "/messages"
    data = {"text": "Which classifier?", "revision": 1, "live": True}
    assert client.post(url, json=data).status_code == 503
    for k in ("OPENAI_API_KEY", "OPENAI_MODEL", "EMBEDDING_MODEL"):
        monkeypatch.setenv(k, "test")

    async def fail(*args):
        raise TimeoutError()

    monkeypatch.setattr("backend.providers.generate", fail)
    assert client.post(url, json=data).status_code == 502
    assert client.get(path).json() == p
    data["live"] = False
    assert client.post(url, json=data).status_code == 200
    assert client.post(url, json=data).status_code == 409
    assert client.post(path + "/reset", json={"revision": 2}).json()["revision"] == 3
    assert client.delete(path + "?revision=3").status_code == 200
    assert client.get(path).status_code == 404


def test_persistent_conflict(client):
    async def check():
        p = await save("u", m.demo())
        other = (await store("u", p.id))[0]
        assert p == other
        p.name = "First"
        await save("u", p)
        with pytest.raises(Exception, match="409"):
            await save("u", other)
        assert (await store("u", p.id))[0].name == "First"

    asyncio.run(check())


def test_api_restore_and_summary(client):
    p = client.post("/v1/demo").json()
    path = "/v1/projects/" + p["id"]
    sid = p["sessions"][1]["id"]
    item = p["memories"][1]
    response = client.post(
        path + "/memories/" + item["id"],
        json={"session": sid, "revision": 1, "action": "confirm"},
    )
    assert response.status_code == 200
    summary = client.get(path + "/sessions/" + sid + "/summary").json()
    assert any(m["status_now"] == "confirmed" for m in summary["entries"])
    url = path + "/sessions/" + sid + "/messages"
    assert (
        client.post(url, json={"revision": 2, "text": "password=sample"}).status_code
        == 422
    )
    assert client.get(path).json()["revision"] == 2


def test_model_proposal_and_stream(monkeypatch):
    from types import SimpleNamespace

    from backend import providers

    monkeypatch.setenv("OPENAI_MODEL", "offline-test")
    monkeypatch.setenv("EMBEDDING_MODEL", "offline-embed")
    p = m.Project(name="lab")
    sid = p.sessions[0].id
    talk(p, "Decision: database = PostgreSQL")

    class Fake:
        async def parse(self, **kwargs):
            return SimpleNamespace(
                output_parsed=providers.Extraction(
                    candidate=providers.Inference(
                        category="decision",
                        subject="database",
                        value="MongoDB",
                        reason="",
                        confidence=1,
                        importance=1,
                    )
                )
            )

        async def create(self, **kwargs):
            if not kwargs.get("stream"):
                return SimpleNamespace(
                    data=[SimpleNamespace(index=0, embedding=[1, 0])]
                )
            assert "Current · database: PostgreSQL" in kwargs["input"]

            async def events():
                yield SimpleNamespace(
                    type="response.output_text.delta", delta="Fixture"
                )
                yield SimpleNamespace(type="response.completed")

            return events()

    async def exercise():
        client = SimpleNamespace(responses=Fake(), embeddings=Fake())
        await providers.generate(p, sid, "A new suggestion", client=client)
        assert p.memories[-1].status == "proposed"
        reply = await providers.generate(p, sid, "Which database?", client=client)
        assert reply.text == "Fixture"
        assert p.memories[0].status == "confirmed"

    asyncio.run(exercise())


def test_synthetic_balance_and_blind_inputs():
    from collections import Counter

    from evaluation.run import dataset, index, search

    cases = list(dataset())
    assert len(cases) == 50 and set(Counter(x["group"] for x in cases).values()) == {10}
    for case in cases:
        for variant in "ABCD":
            p = index(variant, case["sessions"])
            found = search(variant, p, case["sessions"], case["question"])
            assert len(found) <= 3
            assert sum(len(case["sessions"][i].encode()) + 1 for i in found) <= 256


def test_lan_session_requires_current_code(client, monkeypatch):
    monkeypatch.setenv("CORTEX_PHONE_PIN", "12340123")
    headers = {"Authorization": "Pair 12340123"}
    assert client.get("/v1/projects").status_code == 401
    assert (
        client.get("/v1/projects", headers={"Authorization": "Pair wrong"}).status_code
        == 401
    )
    assert client.post("/v1/demo").status_code == 401
    assert (
        client.post("/v1/projects", json={"name": "Phone"}, headers=headers).status_code
        == 200
    )
    assert client.get("/v1/projects", headers=headers).json()[0]["name"] == "Phone"
    assert client.post("/v1/evaluation", headers=headers).status_code == 403
    monkeypatch.setenv("CORTEX_PHONE_PIN", "99999999")
    assert client.get("/v1/projects", headers=headers).status_code == 401
