# API contract

Use [OpenAPI](http://127.0.0.1:8000/docs) with the backend running. All paths below start with /v1. Local mode requires loopback. With Supabase set the Authorization header to Bearer followed by the user access token.

| Method and route | Operation |
|---|---|
| GET /health and /me | Configuration availability and validated identity |
| GET or POST /projects | List or create |
| GET, PATCH or DELETE /projects/{id} | Snapshot, rename or archive, delete with revision query parameter |
| POST /demo | Create an eight-session synthetic project |
| POST /projects/{id}/reset | Replace only a synthetic project's contents |
| POST /projects/{id}/sessions | New conversation |
| POST /projects/{id}/sessions/{sid}/messages | Turn, optional stream=true |
| GET /projects/{id}/sessions/{sid}/summary | Extractive evidence list with present statuses |
| GET /projects/{id}/memories | List or supply q for routed recall |
| POST /projects/{id}/memories/{mid} | Review with session UUID, action, optional value and reason |
| GET /projects/{id}/history | Supply subject for effective decision versions |
| POST /projects/{id}/notes | Supply text or a source message UUID |
| GET or POST /evaluation | Read results or rerun local synthetic evaluation |

Example POST /projects body

```json
{"name":"Bearing study"}
```

The response includes id, name, revision, sessions, memories and notes. Supply the returned project and session IDs in the message URL. Example first message body

```json
{"revision":1,"text":"Decision: classifier = k-NN","live":false}
```

A successful non-streaming write returns the new snapshot. Its last assistant message contains text, mode, sources, memories and changes. Example excerpt

```json
{"role":"assistant","text":"Confirmed · classifier: k-NN","mode":"offline template"}
```

Read the current revision from each response. A stale mutation returns 409. Invalid input returns 422. A missing provider returns 503 for live requests. The streaming endpoint emits newline-delimited JSON with optional delta events followed by project or error. Check the final event even on HTTP 200. Cancellation can race a completed write. Refresh before retrying. Requests are limited to 32,000 bytes and 120 mutations per process per minute. The live generation timeout is 60 seconds.
