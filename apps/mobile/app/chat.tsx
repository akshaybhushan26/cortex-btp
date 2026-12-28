import { useState, useRef } from "react";
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { useMarkdown } from "react-native-marked";
import {
  api,
  useWorkspace,
  useSelection,
  type Project,
  type Message,
} from "../session";
import { B, T, st, Field, Sheet, Card, useColors } from "../ui";
function Body({ text }: { text: string }) {
  const rendered = useMarkdown(text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1"), {
    colorScheme: useColorScheme() ?? "light",
  });
  return <View>{rendered}</View>;
}
export default function Chat() {
  const w = useWorkspace();
  return <Content key={w.p?.id + "-" + w.s?.id} />;
}
function Content() {
  const w = useWorkspace(),
    { p, s } = w,
    c = useColors();
  const selected = useSelection();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [draft, edit] = useState(""),
    [answer, delta] = useState(""),
    [error, warn] = useState("");
  const [history, show] = useState(false),
    [detail, inspect] = useState<Message>();
  const [controller, stop] = useState<AbortController>();
  const [saved, setSaved] = useState("");
  const busy = !!controller || w.busy;

  async function send() {
    if (!draft.trim() || busy || !p || !s) return;
    const abort = new AbortController();
    stop(abort);
    warn("");
    delta("");
    try {
      const next = await api<Project>(
        w.path + "/sessions/" + s.id + "/messages?stream=true",
        { revision: p.revision, text: draft, live: selected.live },
        "POST",
        abort.signal,
        (x) => delta((old) => old + x),
      );
      if (
        !abort.signal.aborted &&
        useSelection.getState().pid === selected.pid &&
        useSelection.getState().sid === selected.sid
      ) {
        w.commit(next, s.id);
        edit("");
      }
    } catch (e) {
      warn(
        abort.signal.aborted
          ? "Stopped. Refresh to check saved messages."
          : String(e),
      );
    } finally {
      stop(undefined);
      delta("");
    }
  }
  const source = s?.messages.find((x) => x.id === selected.source);
  const evidence = p?.sessions.flatMap((session) =>
    session.messages
      .filter((m) => detail?.sources.includes(m.id))
      .map((m) => ({ session, m })),
  );
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 740,
          alignSelf: "center",
          padding: 14,
          gap: 10,
        }}
      >
        <B
          label={p?.name || "Choose project"}
          run={() => router.navigate("/")}
        />
        {p && s && !p.archived && (
          <>
            <View style={st.row}>
              <B label="History" disabled={busy} run={() => show(true)} />
              <B
                primary
                disabled={busy}
                label="New conversation"
                run={() => w.write("/sessions")}
              />
            </View>
            <T kind="label" tone="accent">
              {p.demo ? "Synthetic · " : ""}Session {p.sessions.indexOf(s) + 1}{" "}
              · {selected.live ? "Live AI enabled" : "Offline templates"}
            </T>
            {!!source && (
              <Card>
                <T kind="label">
                  Linked source · {source.created.slice(0, 16)}
                </T>
                <T>{source.text}</T>
                <B
                  label="Dismiss"
                  run={() => useSelection.setState({ source: "" })}
                />
              </Card>
            )}
            <ScrollView
              ref={scroll}
              onContentSizeChange={() => scroll.current?.scrollToEnd()}
              contentContainerStyle={{ gap: 14, paddingVertical: 10 }}
              style={{ flex: 1 }}
            >
              {!s.messages.length && (
                <Card>
                  <T kind="head">Start a new thread</T>
                  <T>
                    Try “Decision: database = PostgreSQL” or “Proposal: database
                    = MongoDB”. Ask “Which database are we using?”
                  </T>
                </Card>
              )}
              {s.messages.map((m) => (
                <View
                  key={m.id}
                  style={{
                    gap: 6,
                    borderRadius: 14,
                    padding: 12,
                    backgroundColor: m.role === "user" ? c.soft : c.card,
                  }}
                >
                  <T kind="label" tone="muted">
                    {m.role === "user" ? "You" : "Cortex · " + m.mode} ·{" "}
                    {new Date(m.created).toLocaleTimeString()}
                  </T>
                  {m.role === "assistant" &&
                    m.memories.some((id) =>
                      p.memories.some(
                        (item) =>
                          item.id === id &&
                          item.ended &&
                          item.ended > m.created,
                      ),
                    ) && (
                      <T kind="label" tone="danger">
                        Earlier answer · evidence has changed
                      </T>
                    )}
                  {m.role === "assistant" && m.mode !== "offline template" ? (
                    <Body text={m.text} />
                  ) : (
                    <T>{m.text}</T>
                  )}
                  {m.role === "assistant" && (
                    <View style={st.row}>
                      {!!(m.sources.length + m.changes.length) && (
                        <B
                          label={
                            m.memories.length +
                            " used · " +
                            m.changes.length +
                            " saved"
                          }
                          run={() => inspect(m)}
                        />
                      )}
                      <B
                        label="Copy"
                        run={() => Clipboard.setStringAsync(m.text)}
                      />
                      <B
                        label={saved === m.id ? "Saved" : "Save"}
                        disabled={busy || saved === m.id}
                        run={async () => {
                          if (await w.write("/notes", { source: m.id }))
                            setSaved(m.id);
                        }}
                      />
                    </View>
                  )}
                </View>
              ))}
              {controller && <T>{answer || "Working…"}</T>}
            </ScrollView>
            {!!(error || w.error) && (
              <View style={st.row}>
                <T tone="danger">{error || w.error}</T>
                <B label="Refresh" run={w.refresh} />
              </View>
            )}
            <View
              style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
            >
              <Field
                multiline
                placeholder="Message Cortex"
                value={draft}
                onChangeText={edit}
                editable={!busy}
                maxLength={1500}
                style={{ flex: 1, maxHeight: 115 }}
              />
              {controller ? (
                <B label="Stop" run={() => controller.abort()} />
              ) : (
                <B
                  primary
                  label={error ? "Retry" : "Send"}
                  disabled={!draft.trim() || busy}
                  run={send}
                />
              )}
            </View>
            {history && (
              <Sheet close={() => show(false)} title="Conversations">
                {p.sessions
                  .map((item, i) => (
                    <B
                      key={item.id}
                      label={
                        i +
                        1 +
                        " · " +
                        (item.messages[0]?.text.slice(0, 74) ||
                          "New conversation")
                      }
                      run={() => {
                        w.select(p.id, item.id);
                        show(false);
                      }}
                    />
                  ))
                  .reverse()}
              </Sheet>
            )}
            {detail && (
              <Sheet
                close={() => inspect(undefined)}
                title="Evidence at response time"
              >
                {p.memories
                  .filter((m) =>
                    [...detail.changes, ...detail.memories].includes(m.id),
                  )
                  .map((m) => (
                    <T key={m.id}>
                      {m.subject} · {m.value} · now {m.status}
                    </T>
                  ))}
                {evidence?.map(({ session, m }) => (
                  <Card key={m.id}>
                    <T>{m.text}</T>
                    <B
                      label={new Date(m.created).toLocaleString()}
                      run={() => {
                        w.select(p.id, session.id, m.id);
                        inspect(undefined);
                      }}
                    />
                  </Card>
                ))}
              </Sheet>
            )}
          </>
        )}
        {p?.archived && <T>Restore this workspace on Home before chatting.</T>}
        {!p && <T>{w.error || "Select a workspace on Home."}</T>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
