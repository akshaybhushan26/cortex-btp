"""Owner-scoped optimistic transactions for a small, bounded project."""

import asyncio
import os
import sqlite3
from contextlib import closing
from pathlib import Path

from fastapi import HTTPException

from .memory import Project


def local(owner, pid, project, expected, remove):
    path = Path(os.getenv("CORTEX_DB", "data/workspace.sqlite"))
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    if not path.exists():
        path.touch(mode=0o600, exist_ok=True)
    with closing(sqlite3.connect(path)) as conn, conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY,owner TEXT NOT NULL,revision INTEGER NOT NULL,payload TEXT NOT NULL)"
        )
        if expected is None:
            sql = "SELECT payload FROM workspaces WHERE owner=?"
            return [
                Project.model_validate_json(r[0])
                for r in conn.execute(
                    sql + (" AND id=?" if pid else "") + " ORDER BY rowid DESC",
                    (owner, pid) if pid else (owner,),
                )
            ]
        if remove:
            result = conn.execute(
                "DELETE FROM workspaces WHERE owner=? AND id=? AND revision=?",
                (owner, pid, expected),
            )
        elif not expected:
            result = conn.execute(
                "INSERT INTO workspaces VALUES (?,?,?,?)",
                (pid, owner, 1, project.model_dump_json()),
            )
        else:
            result = conn.execute(
                "UPDATE workspaces SET payload=?,revision=revision+1 WHERE owner=? AND id=? AND revision=?",
                (project.model_dump_json(), owner, pid, expected),
            )
        return result.rowcount


async def store(owner, pid=None, project=None, expected=None, remove=False):
    url = os.getenv("DATABASE_URL")
    if not url:
        return await asyncio.to_thread(local, owner, pid, project, expected, remove)
    import psycopg
    from psycopg.types.json import Jsonb

    async with await psycopg.AsyncConnection.connect(
        url, connect_timeout=5, prepare_threshold=None
    ) as conn:
        await conn.execute(
            "select set_config('request.jwt.claim.sub',%s,true)", (owner,)
        )
        await conn.execute("set local role authenticated")
        if expected is None:
            cursor = await conn.execute(
                "SELECT payload FROM public.projects WHERE owner_id=%s"
                + (" AND id=%s" if pid else "")
                + " ORDER BY created_at DESC",
                (owner, pid) if pid else (owner,),
            )
            return [Project.model_validate(r[0]) for r in await cursor.fetchall()]
        if remove:
            cursor = await conn.execute(
                "DELETE FROM public.projects WHERE owner_id=%s AND id=%s AND revision=%s",
                (owner, pid, expected),
            )
        elif not expected:
            cursor = await conn.execute(
                "INSERT INTO public.projects(id,owner_id,revision,payload) VALUES (%s,%s,1,%s)",
                (pid, owner, Jsonb(project.model_dump())),
            )
        else:
            cursor = await conn.execute(
                "UPDATE public.projects SET payload=%s,revision=revision+1 WHERE owner_id=%s AND id=%s AND revision=%s",
                (Jsonb(project.model_dump()), owner, pid, expected),
            )
        return cursor.rowcount


async def save(owner, p, remove=False):
    old = p.revision
    p.revision += 1
    if not await store(owner, p.id, p, old, remove):
        raise HTTPException(409, "Workspace changed. Refresh and retry.")
    return p
