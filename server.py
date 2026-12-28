"""Single-user offline Cortex demonstration. Run python3 server.py."""
import argparse
import json
import os
import re
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SCHEMA = """
CREATE TABLE IF NOT EXISTS projects(
 id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS chats(
 id INTEGER PRIMARY KEY, project INTEGER NOT NULL REFERENCES projects,
 UNIQUE(project,id));
CREATE TABLE IF NOT EXISTS messages(
 id INTEGER PRIMARY KEY, project INTEGER NOT NULL, chat INTEGER NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('user','assistant')), body TEXT NOT NULL,
 evidence TEXT NOT NULL DEFAULT '[]', created TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(project,chat) REFERENCES chats(project,id), UNIQUE(project,id));
CREATE TABLE IF NOT EXISTS decisions(
 id INTEGER PRIMARY KEY, project INTEGER NOT NULL REFERENCES projects,
 topic TEXT NOT NULL, key TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0,
 UNIQUE(project,id));
CREATE UNIQUE INDEX IF NOT EXISTS active ON decisions(project,key) WHERE archived=0;
CREATE TABLE IF NOT EXISTS events(
 id INTEGER PRIMARY KEY, project INTEGER NOT NULL, decision INTEGER NOT NULL,
 choice TEXT NOT NULL, reason TEXT NOT NULL, source INTEGER NOT NULL UNIQUE,
 FOREIGN KEY(project,decision) REFERENCES decisions(project,id),
 FOREIGN KEY(project,source) REFERENCES messages(project,id));
CREATE INDEX IF NOT EXISTS revisions ON events(decision,id);
CREATE INDEX IF NOT EXISTS transcript ON messages(chat,id);
"""


def connect(path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db


def field(data, name, limit=500):
    value = data.get(name)
    if not isinstance(value, str) or not 0 < len(value.strip()) <= limit or "\0" in value:
        raise ValueError(f"Enter {name} (1–{limit} characters).")
    value.encode("utf8")
    return value.strip()


def number(data, name):
    value = data.get(name)
    if type(value) is not int or not 0 < value < 2**53:
        raise ValueError("Invalid selection.")
    return value


def rows(db, sql, *args):
    return [dict(row) for row in db.execute(sql, args)]


def memories(db, project):
    items = rows(db, """SELECT d.id,d.topic,d.archived,e.id version,e.choice,e.reason,
        m.chat,m.created,m.id source FROM decisions d JOIN events e ON d.id=e.decision
        JOIN messages m ON m.id=e.source WHERE d.project=? ORDER BY e.id DESC""", project)
    groups = {}
    for item in items:
        group = groups.setdefault(item['id'], dict(id=item['id'], topic=item['topic'],
                                  archived=item['archived'], history=[]))
        group['history'].append(item)
    return list(groups.values())


def key(text):
    return ' '.join(re.findall(r'\w+[+#]*', text.casefold()))


def recall(question, groups):
    q = ' ' + key(question) + ' '
    historical = bool(re.search(r'\b(history|previous|previously|before|stop|stopped|changed|original|replace|replaced|switch|switched|used to)\b', q))
    exact = re.fullmatch(r'(current choice for|history of) (.+)', q.strip())
    if exact:
        historical = exact[1] == 'history of'
    matches = []
    for group in groups:
        if group['archived']:
            continue
        if exact:
            if key(group['topic']) == exact[2]:
                matches.append(group)
            continue
        labels = [group['topic']]
        if historical:
            labels.extend(e['choice'] for e in group['history'])
        if any(' ' + key(label) + ' ' in q for label in labels):
            matches.append(group)
    if len(matches) != 1:
        return ("Several decisions match. Ask about a single topic." if matches else
                "No matching active decision. Include the exact topic in your question."), []
    group = matches[0]
    history = group['history']
    current = history[0]
    lines = [f"{group['topic']} · Current choice: {current['choice']}\nReason: {current['reason']}"]
    if historical:
        if len(history) == 1:
            lines.append("No earlier choice recorded.")
        for newer, older in zip(history, history[1:]):
            lines.append(f"{older['choice']} → {newer['choice']}\nReason for change: {newer['reason']}")
        if len(history) > 1:
            lines.append("Original reason: " + history[-1]['reason'])
    return '\n\n'.join(lines), [e['source'] for e in (history if historical else history[:1])]


def snapshot(db, project=None, chat=None):
    projects = rows(db, "SELECT * FROM projects ORDER BY id DESC")
    if not projects:
        return dict(projects=[])
    project = project or projects[0]['id']
    chats = rows(db, """SELECT c.id, (SELECT body FROM messages WHERE chat=c.id
        ORDER BY id LIMIT 1) title FROM chats c WHERE project=? ORDER BY c.id DESC""", project)
    if not chats or (chat and not any(c['id'] == chat for c in chats)):
        raise ValueError("Conversation unavailable in this project.")
    chat = chat or chats[0]['id']
    return dict(projects=projects, project=project, chats=chats, chat=chat,
                messages=rows(db, "SELECT * FROM messages WHERE chat=? ORDER BY id", chat),
                decisions=memories(db, project))


def perform(db, data):
    if not isinstance(data, dict):
        raise ValueError("Expected an object.")
    action = data.get('action')
    with db:
        db.execute("BEGIN IMMEDIATE")
        if action == 'start':
            return snapshot(db)
        if action == 'project':
            project = db.execute("INSERT INTO projects(name) VALUES (?)", (field(data,'name',80),)).lastrowid
        else:
            project = number(data,'project')
            if not db.execute("SELECT 1 FROM projects WHERE id=?", (project,)).fetchone():
                raise ValueError("Unknown project.")
        if action in ('project','chat'):
            chat = db.execute("INSERT INTO chats(project) VALUES (?)", (project,)).lastrowid
            return snapshot(db, project, chat)
        chat = number(data,'chat') if 'chat' in data else None
        state = snapshot(db, project, chat)
        if action == 'open':
            return state
        if not chat:
            raise ValueError("Select a conversation.")

        def message(role, body, evidence=()):
            return db.execute("""INSERT INTO messages(project,chat,role,body,evidence)
                VALUES(?,?,?,?,?)""", (project,chat,role,body,json.dumps(evidence))).lastrowid

        if action == 'ask':
            question = field(data,'question',1500)
            message('user', question)
            answer, sources = recall(question, state['decisions'])
            message('assistant', answer, sources)
        elif action in ('record','revise','archive'):
            if action == 'record':
                topic = field(data,'topic',60)
                if not key(topic):
                    raise ValueError("Use letters or digits in the topic.")
                decision = db.execute("INSERT INTO decisions(project,topic,key) VALUES(?,?,?)",
                                      (project,topic,key(topic))).lastrowid
            else:
                decision = number(data,'decision')
                group = next((g for g in state['decisions'] if g['id']==decision), None)
                if not group or group['archived'] or group['history'][0]['version'] != number(data,'version'):
                    raise ValueError("Decision changed or unavailable. Reopen the project and try again.")
                if action == 'archive':
                    db.execute("UPDATE decisions SET archived=1 WHERE id=?", (decision,))
                    return snapshot(db, project, chat)
                topic = group['topic']
            choice = field(data,'choice',120)
            reason = field(data,'reason')
            if action == 'revise' and choice.casefold() == group['history'][0]['choice'].casefold():
                raise ValueError("Choose a different replacement.")
            source = message('user', f"{'Decision' if action=='record' else 'Revision'} · {topic}: {choice}\n{reason}")
            db.execute("INSERT INTO events(project,decision,choice,reason,source) VALUES(?,?,?,?,?)",
                       (project,decision,choice,reason,source))
        else:
            raise ValueError("Unknown action.")
        return snapshot(db, project, chat)


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body, mime='application/json'):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(status)
        self.send_header('Content-Type', mime+'; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
        self.end_headers()
        self.wfile.write(body)

    def valid(self):
        host = self.headers.get('Host')
        return host in (f'{h}:{self.server.server_port}' for h in ('localhost','127.0.0.1')) and (
            self.headers.get('Origin') in (None, 'http://'+host))

    def do_GET(self):
        path = self.path.partition('?')[0]
        files = {'/':('index.html','text/html'), '/app.js':('app.js','text/javascript'), '/style.css':('style.css','text/css')}
        if path == '/favicon.ico':
            return self.reply(204,b'')
        if not self.valid() or path not in files:
            return self.reply(404,{})
        file, mime = files[path]
        self.reply(200,(ROOT/file).read_bytes(),mime)

    def do_POST(self):
        if self.path != '/api' or not self.valid() or self.headers.get_content_type() != 'application/json':
            return self.reply(403, {})
        try:
            size = int(self.headers.get('Content-Length','0'))
            if not 0 < size <= 32768:
                return self.reply(413,{})
            data = json.loads(self.rfile.read(size))
            with closing(connect(self.server.path)) as db:
                result = perform(db, data)
        except sqlite3.IntegrityError:
            return self.reply(409,dict(error="Name or active topic already exists. Revise an existing decision instead."))
        except (ValueError, RecursionError) as error:
            return self.reply(400,dict(error=str(error) if type(error) is ValueError else 'Invalid request.'))
        except sqlite3.Error:
            return self.reply(503,dict(error="Storage unavailable. Retry after checking the database."))
        self.reply(200,result)


def serve(path, port):
    with closing(connect(path)) as db:
        db.executescript(SCHEMA)
    server = ThreadingHTTPServer(('127.0.0.1',port), Handler)
    server.path = path
    return server


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--db', type=Path, default=ROOT/'data'/'cortex.sqlite')
    args = parser.parse_args()
    os.umask(0o077)
    args.db.parent.mkdir(exist_ok=True, parents=True)
    with serve(args.db, args.port) as server:
        print(f'http://127.0.0.1:{server.server_port}',flush=True)
        server.serve_forever()
