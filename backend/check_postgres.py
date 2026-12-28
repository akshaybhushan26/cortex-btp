"""Disposable Unix-socket cluster. Does not connect to an existing server."""

import asyncio
import os
import subprocess
import tempfile
from pathlib import Path

import psycopg

from .memory import demo, uid
from .repository import save, store


async def verify(directory):
    url = f"dbname=postgres host={directory} port=55784"
    os.environ["DATABASE_URL"] = url
    owner, other = uid(), uid()
    with psycopg.connect(url, autocommit=True) as db:
        db.execute("""create role authenticated;
        create role anon;
        create schema auth;
        grant usage on schema auth to authenticated;
        create table auth.users(id uuid primary key);
        create function auth.uid() returns uuid language sql stable as
        $$ select current_setting('request.jwt.claim.sub')::uuid $$""")
        db.execute("insert into auth.users values (%s),(%s)", (owner, other))
        db.execute(Path("supabase/migrations/001_projects.sql").read_text())
        if db.execute(
            "select 1 from pg_available_extensions where name='vector'"
        ).fetchone():
            db.execute(Path("supabase/migrations/002_vectors.sql").read_text())
            print("Vector migration applied")
        else:
            print("pgvector unavailable. 002 skipped.")
        p = await save(owner, demo())
        assert await store(other, p.id) == []
        assert (await store(owner, p.id))[0] == p
        await save(owner, p)
        assert (
            db.execute(
                "select count(*) from memories where search @@ plainto_tsquery('simple','classifier')"
            ).fetchone()[0]
            == 3
        )
        with db.transaction():
            db.execute("select set_config('request.jwt.claim.sub',%s,true)", (other,))
            db.execute("set local role authenticated")
            for table in ("projects", "memories"):
                assert not db.execute("select * from " + table).fetchall()
        await save(owner, p, True)
        assert not db.execute("select * from memories").fetchall()
        print("PostgreSQL save, read, update, full-text, RLS and cascade passed")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir="/private/tmp") as directory:
        data = directory + "/cluster"
        subprocess.run(
            ["initdb", "-D", data, "-A", "trust", "--no-locale", "-E", "UTF8"],
            check=True,
            stdout=subprocess.DEVNULL,
        )
        subprocess.run(
            [
                "pg_ctl",
                "-D",
                data,
                "-l",
                directory + "/log",
                "-o",
                f"-k {directory} -h '' -p 55784",
                "-w",
                "start",
            ],
            check=True,
        )
        try:
            asyncio.run(verify(directory))
        finally:
            subprocess.run(
                ["pg_ctl", "-D", data, "-m", "fast", "-w", "stop"], check=True
            )
