# System architecture

The app treats the API response as a project snapshot. Zustand holds active project, session and generation mode. TanStack Query caches responses. A new conversation changes the active session while retaining the project's versioned knowledge.

```mermaid
flowchart TD
  UI[Expo Router · four tabs] --> API[FastAPI /v1]
  API --> Auth[Loopback identity or Supabase user validation]
  Auth --> Repo[Owner and revision checks]
  Repo --> Local[(SQLite)]
  Repo --> Remote[(PostgreSQL with RLS)]
  API --> Engine[Python memory engine]
  API --> Provider[Optional OpenAI Responses and embeddings]
  Provider -->|proposals only| Engine
  Engine -->|messages, evidence, versions| Repo
```

```mermaid
sequenceDiagram
  participant C as Chat
  participant A as API
  participant M as Memory engine
  participant D as Database
  C->>A: Text, project, session, revision
  A->>D: Load by authenticated owner
  A->>M: Process isolated snapshot
  M-->>A: Reply and evidence IDs
  A->>D: Replace snapshot if revision unchanged
  D-->>A: Commit or conflict
  A-->>C: Updated project or retryable error
```

Generation runs outside database locks. A conflicting write returns a conflict, so two simultaneous updates cannot silently overwrite each other. Streamed text is provisional until the project event arrives.

Both stores use one aggregate per project. PostgreSQL maintains a searchable memory projection transactionally. A partial unique index prevents two confirmed values for a decision subject. RLS limits rows to the authenticated owner. PostgreSQL uses JSON for sessions, messages, evidence, decision lineage and notes. Growth increases write amplification and response size. A normalized large-scale schema, hosted storage and device-only execution remain pending.
