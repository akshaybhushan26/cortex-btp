import json
from types import SimpleNamespace as NS

import pytest
from fastapi.testclient import TestClient

from backend import live_smoke, providers
from backend.main import app


class Provider:
    failure = ""

    async def __aenter__(self):
        self.responses = self.embeddings = self
        return self

    async def __aexit__(self, *args):
        pass

    async def parse(self, **args):
        assert args["text_format"] is providers.Extraction and not args["store"]
        value = "accelerometer" if args["input"] == live_smoke.SETUP else "microphone"
        if self.failure == "refusal":
            return NS(output_parsed=None)
        return NS(
            output_parsed=providers.Extraction(
                candidate=providers.Inference(
                    category="fact" if value == "accelerometer" else "decision",
                    subject="Vibration Sensor",
                    value=value,
                    confidence=1,
                    importance=0.9 if self.failure != "invalid" else 2,
                    reason="",
                )
            )
        )

    async def create(self, **args):
        if not args.get("stream"):
            if self.failure == "embedding":
                raise TimeoutError
            return NS(
                data=[
                    NS(
                        index=i,
                        embedding=[1, 0] if isinstance(args["input"], list) else [0, 1],
                    )
                    for i in range(
                        len(args["input"]) if isinstance(args["input"], list) else 1
                    )
                ]
            )
        assert not args["store"]
        context, q = args["input"].split("Question:\n")
        if q == live_smoke.MOTORS:
            answer = "Induction motors have slip. Synchronous motors run at synchronous speed. Their rotors differ."
        elif "sensor" in q:
            assert "Current · sensor: accelerometer" in context
            if "confirmed" in q:
                assert "Alternative, not confirmed · sensor: microphone" in context
            answer = "The accelerometer is confirmed."
        elif "classifier" in q:
            assert "Previously · classifier: k-NN" in context
            assert "Current · classifier: SVM" in context and "margin-based" in context
            answer = "SVM replaced k-NN to study margin-based classification."
        else:
            assert "enough confirmed evidence" in context
            answer = "No diameter recorded."

        async def events():
            for part in [answer[:5], answer[5:]]:
                yield NS(type="response.output_text.delta", delta=part)
            if self.failure != "stream":
                yield NS(type="response.completed")

        return events()


@pytest.fixture
def lab(tmp_path, monkeypatch):
    provider = Provider()
    for k, v in {
        "CORTEX_DB": str(tmp_path / "lab.sqlite"),
        "DATABASE_URL": "",
        "SUPABASE_URL": "",
        "CORTEX_PHONE_PIN": "",
        "OPENAI_API_KEY": "fixture",
        "OPENAI_MODEL": "fixture",
        "EMBEDDING_MODEL": "fixture",
    }.items():
        monkeypatch.setenv(k, v)
    monkeypatch.setattr(providers.openai, "AsyncOpenAI", lambda **kw: provider)
    with TestClient(app) as client:
        yield client, provider


def test_simulated_lifecycle(lab):
    live_smoke.exercise(lab[0])


@pytest.mark.parametrize("failure", ["stream", "embedding", "refusal", "invalid"])
def test_atomic_failure(lab, failure):
    client, provider = lab
    provider.failure = failure
    p = client.post("/v1/projects", json={"name": "test"}).json()
    path = "/v1/projects/" + p["id"]
    url = path + "/sessions/" + p["sessions"][0]["id"] + "/messages?stream=true"
    prompt = live_smoke.MOTORS if failure == "stream" else live_smoke.SETUP
    response = client.post(url, json={"text": prompt, "revision": 1, "live": True})
    assert "error" in json.loads(response.text.splitlines()[-1])
    assert client.get(path).json() == p


@pytest.mark.parametrize(
    ("prompt", "subject", "value", "reason"),
    [
        (
            "For our motor fault detection project, we have settled on using an accelerometer to capture vibration signals.",
            "sensor",
            "accelerometer",
            "to capture vibration signals",
        ),
        (
            "Our experiments will use a sampling frequency of 12.8 kHz.",
            "sampling frequency",
            "12.8 kHz",
            "",
        ),
        (
            "We are currently exploring Random Forest as another possible classification algorithm.",
            "classifier",
            "Random Forest",
            "",
        ),
        (
            "We will be using an 80/20 training and testing split.",
            "train/test split",
            "80/20",
            "",
        ),
    ],
)
def test_sdk_structured_response(monkeypatch, prompt, subject, value, reason):
    """Exercise the installed SDK's schema serialization and parsing without a network."""
    import asyncio

    import httpx
    import openai

    from backend.memory import Project

    def handle(request):
        payload = json.loads(request.content)
        if request.url.path.endswith("/embeddings"):
            return httpx.Response(
                200, json={"data": [{"index": 0, "embedding": [1.0, 0.0]}]}
            )
        assert request.url.path.endswith("/responses") and payload["input"] == prompt
        assert payload["text"]["format"]["strict"] and not payload["store"]
        parsed = {
            "candidate": {
                "subject": subject,
                "category": "decision",
                "value": value,
                "reason": reason,
                "confidence": 0.96,
                "importance": 0.75,
            }
        }
        return httpx.Response(
            200,
            json={
                "id": "resp_test",
                "object": "response",
                "status": "completed",
                "output": [
                    {
                        "type": "message",
                        "role": "assistant",
                        "status": "completed",
                        "id": "msg_test",
                        "content": [
                            {
                                "type": "output_text",
                                "text": json.dumps(parsed),
                                "annotations": [],
                            }
                        ],
                    }
                ],
            },
        )

    async def run():
        async with openai.AsyncOpenAI(
            api_key="fixture",
            base_url="https://example.invalid/v1",
            http_client=httpx.AsyncClient(transport=httpx.MockTransport(handle)),
        ) as client:
            project = Project(name="Synthetic")
            session = project.sessions[0]
            reply = await providers.generate(project, session.id, prompt, client=client)
            assert reply.mode == "model extraction · template"
            item = project.memories[0]
            assert (item.subject, item.value, item.reason) == (subject, value, reason)
            assert (item.confidence, item.importance) == (0.96, 0.75)
            assert (
                item.sources == [session.messages[0].id] and item.status == "proposed"
            )
            assert item.vector == [1, 0]

    monkeypatch.setenv("OPENAI_MODEL", "gpt-5.4-mini")
    monkeypatch.setenv("EMBEDDING_MODEL", "text-embedding-3-small")
    asyncio.run(run())
