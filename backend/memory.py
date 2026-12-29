"""Provider-independent memory transitions. Call on a private project snapshot."""

import math
import os
import re
from datetime import UTC, datetime
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, Field


def uid():
    return str(uuid4())


def now():
    return datetime.now(UTC).isoformat()


def norm(s):
    return " ".join(s.casefold().split()).strip(" .!?")


def contains(text, value):
    return bool(re.search(r"(?<!\w)" + re.escape(norm(value)) + r"(?!\w)", norm(text)))


Category = Literal[
    "fact",
    "preference",
    "research objective",
    "decision",
    "observation",
    "hypothesis",
    "constraint",
    "task",
    "research finding",
    "open question",
]


class Candidate(BaseModel):
    category: Category = "decision"
    subject: str = Field(min_length=1, max_length=100)
    value: str = Field(min_length=1, max_length=400)
    reason: str = Field(default="", max_length=600)
    status: Literal[
        "confirmed", "proposed", "uncertain", "rejected", "superseded", "deleted"
    ] = "proposed"
    importance: float = Field(default=0.8, ge=0, le=1)
    confidence: float = Field(default=0.8, ge=0, le=1)


class Memory(Candidate):
    id: str = Field(default_factory=uid)
    sources: list[str]
    created: str = Field(default_factory=now)
    updated: str = Field(default_factory=now)
    effective: str | None = None
    ended: str | None = None
    parent: str | None = None
    vector: list[float] = []


class Message(BaseModel):
    id: str = Field(default_factory=uid)
    text: str
    role: Literal["user", "assistant"] = "user"
    created: str = Field(default_factory=now)
    sources: list[str] = []
    memories: list[str] = []
    changes: list[str] = []
    mode: str = "user"
    intent: str = ""


class Session(BaseModel):
    id: str = Field(default_factory=uid)
    messages: list[Message] = []


class Project(BaseModel):
    id: str = Field(default_factory=uid)
    name: str
    demo: bool = False
    archived: bool = False
    revision: int = 0
    sessions: list[Session] = Field(default_factory=lambda: [Session()])
    memories: list[Memory] = []
    notes: list[dict] = []

    def session(self, sid):
        return next(s for s in self.sessions if s.id == sid)


ALIASES = {
    "classifier": ["method", "classification method", "classification algorithm"],
    "database": ["db", "database engine"],
}
DOMAINS = {
    "classifier": [
        "k-nn",
        "knn",
        "svm",
        "random forest",
        "logistic regression",
        "xgboost",
    ],
    "database": ["postgresql", "postgres", "mongodb", "sqlite", "mysql", "redis"],
    "vector store": ["faiss", "qdrant", "pinecone"],
}
MULTI = {"observation", "task", "open question", "research finding", "hypothesis"}


def canonical(label):
    name = norm(label)
    return next((k for k, v in ALIASES.items() if name in v and name != "method"), name)


def subject_for(p, value):
    found = {
        m.subject
        for m in p.memories
        if m.status != "deleted" and norm(m.value) == norm(value)
    }
    if len(found) == 1:
        return found.pop()
    return next((k for k, v in DOMAINS.items() if norm(value) in v), None)


def extract(p, text):
    raw = text.strip().rstrip(".!")
    if raw.lower().startswith("open question:"):
        raw = raw.rstrip("?")
    if (
        not raw
        or "?" in raw
        or re.search(r"password|secret|api[_ -]?key|bearer |sk-|@", raw, re.IGNORECASE)
    ):
        return None
    parts = re.split(r"\s+because\s+", raw, maxsplit=1, flags=re.IGNORECASE)
    body = parts[0]
    reason = parts[1] if len(parts) > 1 else ""
    if not re.match(
        r"(?:Observation|Hypothesis|Constraint|Open question|Task):",
        body,
        re.IGNORECASE,
    ) and re.search(
        r"\b(might|maybe|probably|possibly|could|should|if|not|never|unless|considering)\b",
        body,
        re.IGNORECASE,
    ):
        return None
    tagged = re.fullmatch(
        r"(Fact|Preference|Research objective|Observation|Hypothesis|Constraint|Task|Research finding|Open question):\s*(.+)",
        body,
        re.IGNORECASE,
    )
    if tagged:
        kind = tagged[1].lower()
        return Candidate(
            category=kind,
            subject=kind,
            value=tagged[2],
            reason=reason,
            status="proposed",
        )
    explicit = re.fullmatch(
        r"(Decision|Correction|Proposal|Consider):\s*([^:=]+)\s*[:=]\s*(.+)",
        body,
        re.IGNORECASE,
    )
    if explicit:
        return Candidate(
            subject=canonical(explicit[2]),
            value=explicit[3].strip(),
            reason=reason,
            status="confirmed"
            if explicit[1].lower() in ("decision", "correction")
            else "proposed",
        )
    replacement = re.fullmatch(
        r"(?:(?:we|i) (?:have )?(?:officially )?(?:decided to )?)?(?:replace (.+?) with|switch(?:ed)? from (.+?) to) (.+)",
        body,
        re.IGNORECASE,
    )
    if replacement:
        old = replacement[1] or replacement[2]
        label = subject_for(p, old)
        if label:
            valid = any(
                m.subject == label
                and m.status == "confirmed"
                and (
                    norm(m.value) == norm(old)
                    or (
                        label == "classifier"
                        and {norm(m.value), norm(old)} == {"knn", "k-nn"}
                    )
                )
                for m in p.memories
            )
            return Candidate(
                subject=label,
                value=replacement[3],
                reason=reason,
                status="confirmed" if valid else "uncertain",
            )
        return None
    choice = re.fullmatch(
        r"(?:we|i) (?:have )?(?:officially )?(?:decided to use|chose|selected|choose|confirm|switched to|switch to|will use) (.+?)(?: as (?:the |our |an? )?(?:initial )?(.+))?",
        body,
        re.IGNORECASE,
    )
    proposal = re.fullmatch(
        r"(?:let['’]s (?:explore|consider|evaluate|try)|consider|we propose) (.+?)(?: as (?:an? |the )?(?:alternative|.+?))?",
        body,
        re.IGNORECASE,
    )
    vague = re.fullmatch(r"(?:we (?:use|are using)|i use) (.+)", body, re.IGNORECASE)
    match = choice or proposal or vague
    if match:
        value = match[1]
        label = canonical(choice[2]) if choice and choice[2] else subject_for(p, value)
        if label:
            return Candidate(
                subject=label,
                value=value,
                reason=reason,
                status="confirmed"
                if choice
                else "proposed"
                if proposal
                else "uncertain",
            )
    return None


def apply(p, c, source):
    if not norm(c.subject) or not norm(c.value):
        raise ValueError("Enter a subject and a value")
    related = [
        m for m in p.memories if m.subject == c.subject and m.category == c.category
    ]
    current = next((m for m in related if m.status == "confirmed"), None)
    same = [m for m in related if norm(m.value) == norm(c.value)]
    for m in reversed(same):
        if m.status == "confirmed" or m.status == c.status:
            if source not in m.sources:
                m.sources.append(source)
            if c.status == "confirmed" and c.reason and not m.reason:
                m.reason = c.reason
            m.updated = now()
            return m
    item = Memory(**c.model_dump(), sources=[source])
    if c.status == "confirmed":
        item.effective = now()
        if current and c.category not in MULTI:
            current.status = "superseded"
            current.ended = current.updated = item.effective
            item.parent = current.id
        for prior in same:
            if prior.status in ("proposed", "uncertain"):
                prior.status = "superseded"
                prior.ended = prior.updated = item.effective
                item.sources = list(dict.fromkeys(prior.sources + item.sources))
    p.memories.append(item)
    return item


def review(p, mid, action, sid, value="", reason=""):
    item = next(m for m in p.memories if m.id == mid)
    allowed = {
        "reject": {"proposed", "uncertain"},
        "confirm": {"proposed", "uncertain"},
        "edit": {"confirmed", "proposed", "uncertain"},
        "restore": {"deleted", "superseded", "rejected"},
        "delete": {"confirmed", "proposed", "uncertain", "rejected", "superseded"},
    }
    if item.status not in allowed[action]:
        raise ValueError("Invalid memory transition")
    value = value.strip() if action == "edit" else item.value
    if action == "edit" and norm(value) == norm(item.value):
        raise ValueError("Enter a different value")
    msg = Message(
        text=f"{action.title()} · {item.subject} = {value}"
        + (f" because {reason}" if reason else "")
    )
    if action in ("delete", "reject"):
        item.status = "deleted" if action == "delete" else "rejected"
        item.updated = item.ended = now()
        item.sources.append(msg.id)
        result = item
    else:
        c = Candidate(
            category=item.category,
            subject=item.subject,
            value=value,
            reason=reason or (item.reason if action == "confirm" else ""),
            status="confirmed",
            confidence=1,
        )
        result = apply(p, c, msg.id)
        if action == "edit" and item.status in ("proposed", "uncertain"):
            item.status = "rejected"
            item.updated = item.ended = now()
    p.session(sid).messages.append(msg)
    return result


def intent(q):
    for name, pattern in [
        ("reasoning", "why|reason|rationale"),
        (
            "historical",
            "history|earlier|before|previous|previously|original|originally|replaced|change|changed|switch|switched|rejected",
        ),
        ("temporal", "when|date|yesterday|last week"),
        ("document", "document|paper|pdf"),
        ("planning", "plan|next steps|tasks"),
        ("synthesis", "summary|summarize|across sessions"),
        ("current", "what|which|current|now|using|selected|chosen|confirmed"),
    ]:
        if re.search(r"\b(" + pattern + r")\b", q, re.IGNORECASE):
            return name
    return "general"


def cosine(a, b):
    if not a or len(a) != len(b):
        return 0
    return max(
        0,
        min(
            1, sum(x * y for x, y in zip(a, b)) / (math.hypot(*a) * math.hypot(*b) or 1)
        ),
    )


def score(m, q, vector, age):
    lexical = len(
        set(norm(q).split()) & set(norm(m.subject + " " + m.value).split())
    ) / max(1, len(set(norm(q).split())))
    similarity = max(lexical, cosine(vector, m.vector))
    weights = [
        float(x) for x in os.getenv("CORTEX_WEIGHTS", "0.55,0.15,0.2,0.1").split(",")
    ]
    if len(weights) != 4 or min(weights) < 0 or not 0 < sum(weights) < math.inf:
        raise ValueError("Invalid score weights")
    return sum(
        w * v
        for w, v in zip(
            weights, [similarity, 1 / (1 + age), m.importance, m.confidence]
        )
    ) / sum(weights)


def retrieve(p, q, vector=None):
    route = intent(q)
    historical = route in ("reasoning", "historical", "temporal")
    pool = [m for m in p.memories if m.status != "deleted"]
    topics = {
        m.subject
        for m in pool
        if contains(q, m.subject)
        or any(contains(q, a) for a in ALIASES.get(m.subject, []))
    }
    # Explicit subject matches have priority over the general method alias.
    exact = {m.subject for m in pool if contains(q, m.subject)}
    if exact:
        topics = {
            t
            for t in exact
            if not any(t != other and contains(other, t) for other in exact)
        }
    if not topics and historical:
        topics = {m.subject for m in pool if contains(q, m.value)}
    if route == "document":
        return route, []
    if route == "synthesis":
        topics = {m.subject for m in pool}
    if route == "planning" and not topics:
        topics = {"task", "open question"}
    if len(topics) > 1 and route not in ("synthesis", "planning"):
        return route, []
    eligible = [
        m
        for m in pool
        if m.status == "confirmed"
        or (historical and m.effective and m.status == "superseded")
        or (historical and m.status == "rejected" and contains(q, "rejected"))
    ]
    if not topics and vector:
        matches = [m for m in eligible if cosine(m.vector, vector) > 0.82]
        if len({m.subject for m in matches}) == 1:
            topics = {matches[0].subject}
    ranked = [m for m in eligible if m.subject in topics]
    if historical:
        ranked.sort(key=lambda m: m.effective or m.created, reverse=True)
    else:
        ranked = sorted(
            ranked,
            key=lambda m: score(m, q, vector, len(pool) - 1 - pool.index(m)),
            reverse=True,
        )
    if route == "current" and ranked:
        ranked.extend(
            m
            for m in pool
            if m.subject in topics and m.status in ("proposed", "uncertain")
        )
    return route, ranked


def render(items, route):
    if not items:
        return "I don’t have enough confirmed evidence for that question."
    lines = []
    for m in items:
        prefix = {
            "confirmed": "Current",
            "superseded": "Previously",
            "proposed": "Alternative, not confirmed",
            "uncertain": "Unconfirmed",
            "rejected": "Rejected",
        }[m.status]
        line = f"{prefix} · {m.subject}: {m.value}"
        if m.reason:
            line += f" — {m.reason}"
        elif route == "reasoning" and m.status == "confirmed":
            line += " — no reason recorded"
        if route == "temporal":
            line += f" ({m.effective or m.created})"
        lines.append(line)
    return "\n".join(lines)


def working(session, items, route, budget=None):
    # A UTF-8 byte per token is a conservative upper bound for byte BPE.
    left = budget or int(os.getenv("CONTEXT_BUDGET", "3000"))
    chosen = []
    for m in items:
        cost = len(render([m], route).encode()) + 1
        if cost > left:
            break
        chosen.append(m)
        left -= cost
    recent = []
    for msg in reversed(session.messages[-8:]):
        line = msg.role + ": " + msg.text
        if len(line.encode()) + 1 > left:
            break
        recent.insert(0, line)
        left -= len(line.encode()) + 1
    return chosen, recent


def turn(p, sid, text, aware=True):
    session = p.session(sid)
    msg = Message(text=text)
    candidate = extract(p, text)
    if candidate:
        if not aware:
            candidate.status = "confirmed"
        m = apply(p, candidate, msg.id)
        reply = Message(
            role="assistant",
            text=f"{m.status.title()} · {m.subject}: {m.value}",
            mode="offline template",
            changes=[m.id],
            sources=[msg.id],
        )
    else:
        route, items = retrieve(p, text)
        chosen, _ = working(session, items, route)
        reply = Message(
            role="assistant",
            text=render(chosen, route),
            mode="offline template",
            intent=route,
            memories=[m.id for m in chosen],
            sources=list(dict.fromkeys(s for m in chosen for s in m.sources)),
        )
    session.messages.extend([msg, reply])
    return reply


DEMO = [
    "We selected k-NN as the initial classifier.",
    "Observation: We discussed vibration sensors and sampling approaches.",
    "Let's explore SVM as an alternative.",
    "Which classifier is currently selected?",
    "We switched from k-NN to SVM because we want to evaluate a margin-based classifier.",
    "Task: Finish the documentation.",
    "Which method is currently selected?",
    "Why was k-NN replaced?",
]


def demo():
    p = Project(name="Induction Motor Fault Detection", demo=True, sessions=[])
    for text in DEMO:
        s = Session()
        p.sessions.append(s)
        turn(p, s.id, text)
    return p
