import asyncio
import json
import os
import re
import secrets
import time
from collections import deque
from pathlib import Path
from typing import Literal
from uuid import UUID

import httpx
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from . import memory, providers
from .repository import save, store

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
os.environ.setdefault("OPENAI_MODEL", "gpt-5.4-mini")
os.environ.setdefault("EMBEDDING_MODEL", "text-embedding-3-small")
if os.getenv("CORTEX_LIVE_PHONE") and not os.getenv("OPENAI_API_KEY", "").strip():
    print(
        "Live AI unavailable. Set OPENAI_API_KEY in the root .env and restart phone:live.",
        flush=True,
    )
app = FastAPI(title="Cortex", version="1.0")
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=["localhost", "127.0.0.1", "testserver", "10.0.2.2"]
    + os.getenv("CORTEX_HOSTS", "").split(","),
)
origins = ["http://localhost:8081", "http://127.0.0.1:8081", "http://127.0.0.1:8090"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_headers=["authorization", "content-type"],
    allow_methods=["GET", "POST", "DELETE", "PATCH"],
)
requests = deque()


@app.middleware("http")
async def guard(request: Request, call_next):
    if request.headers.get("origin") and request.headers["origin"] not in origins + [
        str(request.base_url).rstrip("/")
    ]:
        return JSONResponse({"detail": "Origin denied"}, 403)
    if request.method in ("POST", "PATCH", "DELETE") or os.getenv("CORTEX_PHONE_PIN"):
        size = request.headers.get("content-length", "0")
        if (
            not size.isdecimal()
            or len(size) > 6
            or int(size) > 32000
            or "transfer-encoding" in request.headers
        ):
            return JSONResponse({"detail": "Request too large"}, 413)
        t = time.monotonic()
        while requests and requests[0] < t - 60:
            requests.popleft()
        if len(requests) >= 120:
            return JSONResponse({"detail": "Retry in one minute"}, 429)
        requests.append(t)
    return await call_next(request)


async def identity(request: Request, authorization: str = Header("")):
    url = os.getenv("SUPABASE_URL")
    if not url:
        pin = os.getenv("CORTEX_PHONE_PIN")
        if pin and not os.getenv("DATABASE_URL"):
            if not secrets.compare_digest(
                authorization.encode(), f"Pair {pin}".encode()
            ):
                raise HTTPException(401, "Enter the current Mac pairing code.")
            return "00000000-0000-4000-8000-000000000001"
        if (
            os.getenv("DATABASE_URL")
            or not request.client
            or request.client.host not in ("127.0.0.1", "::1", "testclient")
        ):
            raise HTTPException(403, "Local mode requires loopback")
        return "00000000-0000-4000-8000-000000000001"
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Sign in required")
    async with httpx.AsyncClient(timeout=8) as client:
        try:
            response = await client.get(
                url.rstrip("/") + "/auth/v1/user",
                headers={
                    "Authorization": authorization,
                    "apikey": os.environ["SUPABASE_ANON_KEY"],
                },
            )
        except httpx.HTTPError:
            raise HTTPException(503, "Auth service unavailable")
        if response.status_code != 200:
            raise HTTPException(401, "Session expired")
        return str(UUID(response.json()["id"]))


class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Name(Input):
    name: str = Field(min_length=1, max_length=90)


class Change(Input):
    revision: int = Field(ge=1, strict=True)


class Patch(Change):
    name: str | None = Field(None, min_length=1, max_length=90)
    archived: bool | None = None


class Send(Change):
    text: str = Field(min_length=1, max_length=1500)
    live: bool = False


class Review(Change):
    action: Literal["confirm", "reject", "edit", "delete", "restore"]
    session: UUID
    value: str = Field("", max_length=400)
    reason: str = Field("", max_length=600)


class Note(Change):
    text: str = Field("", max_length=3000)
    source: UUID | None = None


async def load(owner, pid, data=None, allow=False):
    projects = await store(owner, str(pid))
    if not projects:
        raise HTTPException(404, "Project unavailable")
    p = projects[0]
    if data and data.revision != p.revision:
        raise HTTPException(409, "Workspace changed. Refresh and retry.")
    if data and p.archived and not allow:
        raise HTTPException(409, "Restore project first")
    return p


def public(p):
    return p.model_dump(exclude={"memories": {"__all__": {"vector"}}})


principal = Depends(identity)


@app.get("/v1/health")
async def health():
    return {
        "ok": True,
        "auth": "supabase" if os.getenv("SUPABASE_URL") else "local",
        "live": all(
            os.getenv(k, "").strip()
            for k in ("OPENAI_API_KEY", "OPENAI_MODEL", "EMBEDDING_MODEL")
        ),
    }


@app.get("/v1/me")
async def me(owner=principal):
    return {"id": owner}


@app.get("/v1/projects")
async def projects(owner=principal):
    return [
        p.model_dump(include={"id", "name", "revision", "demo", "archived"})
        for p in await store(owner)
    ]


@app.post("/v1/projects")
async def create(data: Name, owner=principal):
    return public(await save(owner, memory.Project(name=data.name)))


@app.get("/v1/projects/{pid}")
async def get(pid: UUID, owner=principal):
    return public(await load(owner, pid))


@app.patch("/v1/projects/{pid}")
async def update(pid: UUID, data: Patch, owner=principal):
    p = await load(owner, pid, data, True)
    if data.name:
        p.name = data.name
    if data.archived is not None:
        p.archived = data.archived
    return public(await save(owner, p))


@app.delete("/v1/projects/{pid}")
async def delete(pid: UUID, revision: int, owner=principal):
    p = await load(owner, pid, None, True)
    if revision != p.revision:
        raise HTTPException(409, "Stale project")
    await save(owner, p, True)
    return {"deleted": True}


@app.post("/v1/demo")
async def seed(owner=principal):
    return public(await save(owner, memory.demo()))


@app.post("/v1/projects/{pid}/reset")
async def reset(pid: UUID, data: Change, owner=principal):
    previous = await load(owner, pid, data)
    if not previous.demo:
        raise HTTPException(403, "Only synthetic workspaces can be reset")
    p = memory.demo()
    p.id, p.revision = previous.id, previous.revision
    return public(await save(owner, p))


@app.post("/v1/projects/{pid}/sessions")
async def session(pid: UUID, data: Change, owner=principal):
    p = await load(owner, pid, data)
    p.sessions.append(memory.Session())
    return public(await save(owner, p))


@app.post("/v1/projects/{pid}/sessions/{sid}/messages")
async def send(pid: UUID, sid: UUID, data: Send, stream: bool = False, owner=principal):
    p = await load(owner, pid, data)
    if str(sid) not in [s.id for s in p.sessions]:
        raise HTTPException(404, "Session unavailable")
    if re.search(
        r"(?:api[_ -]?key|password|secret)\s*[:=]|sk-[A-Za-z0-9_-]{16,}|Bearer\s+\S+",
        data.text,
        re.IGNORECASE,
    ):
        raise HTTPException(422, "Remove sensitive credentials before sending.")
    if data.live and not (await health())["live"]:
        raise HTTPException(503, "Configure OpenAI or select offline mode")

    async def execute(emit=None):
        try:
            if data.live:
                async with asyncio.timeout(60):
                    await providers.generate(p, str(sid), data.text, emit)
            else:
                memory.turn(p, str(sid), data.text)
        except ValidationError:
            if data.live:
                raise HTTPException(
                    502,
                    "Invalid memory output. Nothing saved. Retry or use offline mode.",
                ) from None
            raise HTTPException(422, "Shorten the memory subject, value or reason.")
        except Exception as exc:  # noqa: BLE001 - redact provider responses
            raise HTTPException(502, providers.failure(exc)) from None
        return public(await save(owner, p))

    if not stream:
        return await execute()

    async def chunks():
        queue = asyncio.Queue()

        async def run():
            try:
                result = await execute(queue.put)
                await queue.put({"project": result})
            except HTTPException as e:
                await queue.put({"error": e.detail})
            except Exception:  # noqa: BLE001 - never expose provider or DB details at the API boundary
                await queue.put({"error": "Storage failed"})

        task = asyncio.create_task(run())
        try:
            while True:
                item = await queue.get()
                yield (
                    json.dumps(item if isinstance(item, dict) else {"delta": item})
                    + "\n"
                )
                if isinstance(item, dict):
                    break
        finally:
            task.cancel()

    return StreamingResponse(chunks(), media_type="application/x-ndjson")


@app.get("/v1/projects/{pid}/memories")
async def memories(pid: UUID, q: str = "", owner=principal):
    p = await load(owner, pid)
    items = memory.retrieve(p, q)[1] if q else p.memories
    return [m.model_dump(exclude={"vector"}) for m in items]


@app.get("/v1/projects/{pid}/history")
async def history(pid: UUID, subject: str, owner=principal):
    return [
        m
        for m in await memories(pid, "", owner)
        if m["subject"] == memory.norm(subject) and m["effective"]
    ]


@app.post("/v1/projects/{pid}/memories/{mid}")
async def review(pid: UUID, mid: UUID, data: Review, owner=principal):
    p = await load(owner, pid, data)
    try:
        memory.review(
            p, str(mid), data.action, str(data.session), data.value, data.reason
        )
    except (ValueError, StopIteration):
        raise HTTPException(422, "Check memory status, value and session")
    return public(await save(owner, p))


@app.post("/v1/projects/{pid}/notes")
async def note(pid: UUID, data: Note, owner=principal):
    p = await load(owner, pid, data)
    msg = next(
        (m for s in p.sessions for m in s.messages if m.id == str(data.source)), None
    )
    if (data.source and not msg) or (not msg and not data.text):
        raise HTTPException(422, "Missing note or message")
    p.notes.append(
        {
            "id": memory.uid(),
            "text": msg.text if msg else data.text,
            "source": msg.id if msg else None,
            "created": memory.now(),
        }
    )
    return public(await save(owner, p))


@app.get("/v1/evaluation")
async def results(owner=principal):
    file = Path(__file__).resolve().parents[1] / "evaluation/results/summary.json"
    if not file.exists():
        raise HTTPException(404, "Run the offline evaluation first")
    return json.loads(file.read_text())


@app.get("/v1/projects/{pid}/sessions/{sid}/summary")
async def summary(pid: UUID, sid: UUID, owner=principal):
    p = await load(owner, pid)
    session = next((s for s in p.sessions if s.id == str(sid)), None)
    if not session:
        raise HTTPException(404, "Session unavailable")
    source_ids = {m.id for m in session.messages}
    return {
        "messages": len(session.messages),
        "entries": [
            {
                "subject": m.subject,
                "value": m.value,
                "status_now": m.status,
                "evidence": [src for src in m.sources if src in source_ids],
            }
            for m in p.memories
            if m.status != "deleted" and source_ids.intersection(m.sources)
        ],
    }


evaluation_lock = asyncio.Lock()


@app.post("/v1/evaluation")
async def evaluate(owner=principal):
    if os.getenv("SUPABASE_URL") or os.getenv("CORTEX_PHONE_PIN"):
        raise HTTPException(403, "Synthetic reruns are local only")
    from evaluation.run import run

    if evaluation_lock.locked():
        raise HTTPException(409, "Evaluation running")
    async with evaluation_lock:
        await asyncio.to_thread(run)
        return await results(owner)
