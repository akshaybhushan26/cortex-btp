import { useState, useRef, useEffect, useMemo, memo } from "react";
import { View, FlatList, Platform } from "react-native";
import { useMarkdown } from "react-native-marked";
import * as Clipboard from "expo-clipboard";
import {
  ArrowUp,
  History,
  SquarePen,
  Ellipsis,
  Bookmark,
  BookmarkCheck,
  Copy,
  Check,
  Layers,
  ArrowUpRight,
  Square,
  MessageCircle,
  ArrowDown,
  ChevronRight,
  RotateCw,
  X,
} from "lucide-react-native";
import {
  api,
  useHealth,
  connection,
  useWorkspace,
  useSelection,
  type Project,
  type Message,
} from "../session";
import {
  T,
  st,
  Field,
  Sheet,
  Card,
  useColors,
  Selector,
  IconButton,
  Row,
  Mark,
  Tap,
  Notice,
  Frame,
  ErrorBox,
  Rule,
  Enter,
  Badge,
  openMemory,
  openSource,
  date,
  age,
  cap,
  type Workspace,
} from "../ui";
import { mono } from "../theme";
import { router } from "expo-router";

const Markdown = memo(function Markdown({ text }: { text: string }) {
  const c = useColors();
  const content = useMarkdown(text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1"), {
    colorScheme: c.dark ? "dark" : "light",
    styles: {
      text: { fontSize: 17, lineHeight: 26, color: c.text },
      codeText: { fontFamily: mono, fontSize: 14, color: c.text },
      code: { backgroundColor: c.surface, borderRadius: 12, padding: 12 },
      paragraph: { marginBottom: 8 },
    },
  });
  return <View>{content}</View>;
});
function Evidence({
  w,
  msg,
  close,
}: {
  w: Workspace;
  msg: Message;
  close: () => void;
}) {
  const p = w.p!;
  const used = p.memories.filter((m) =>
    [...msg.memories, ...msg.changes].includes(m.id),
  );
  const sources = p.sessions.flatMap((session) =>
    session.messages.filter((x) => msg.sources.includes(x.id)),
  );
  return (
    <Sheet title="Evidence at response time" close={close}>
      <T kind="sub" tone="muted">
        {date(msg.created)} · {msg.mode}
      </T>
      <T kind="label" tone="accent">
        Original evidence
      </T>
      {sources.map((m) => (
        <Tap
          key={m.id}
          label={"Open source " + m.text}
          run={() => {
            close();
            openSource(w, m.id);
          }}
        >
          <Card>
            <T>“{m.text}”</T>
            <View style={st.between}>
              <T kind="meta" tone="muted">
                {date(m.created)}
              </T>
              <T kind="sub" tone="accent">
                View source ↗
              </T>
            </View>
          </Card>
        </Tap>
      ))}
      {!!used.length && (
        <>
          <T kind="label" tone="accent">
            Memory now
          </T>
          <T kind="sub" tone="muted">
            Statuses reflect changes made since this reply. Open a memory to see
            its full timeline.
          </T>
        </>
      )}
      {used.map((m) => {
        const prior = p.memories.find((old) => old.id === m.parent);
        return (
          <View key={m.id}>
            <Badge status={m.status} />
            <Row
              title={cap(m.subject) + " · " + m.value}
              sub={prior ? "Previously " + prior.value : date(m.updated)}
              run={() => {
                close();
                openMemory(m.id);
              }}
            />
            <Rule />
          </View>
        );
      })}
    </Sheet>
  );
}
function Composer({
  w,
  stream,
}: {
  w: Workspace;
  stream: (x: string) => void;
}) {
  const { p, s } = w,
    c = useColors();
  const [draft, edit] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [height, resize] = useState(44);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function send() {
    if (!draft.trim() || request.current || !p || !s) return;
    const abort = new AbortController(),
      selected = useSelection.getState();
    request.current = abort;
    wait(true);
    warn("");
    stream("Working…");
    let text = "";
    try {
      const next = await api<Project>(
        w.path +
          "/sessions/" +
          s.id +
          "/messages" +
          (selected.live ? "?stream=true" : ""),
        { revision: p.revision, text: draft, live: selected.live },
        "POST",
        abort.signal,
        selected.live
          ? (x) => {
              text += x;
              stream(text);
            }
          : undefined,
      );
      if (
        !abort.signal.aborted &&
        useSelection.getState().pid === selected.pid &&
        useSelection.getState().sid === selected.sid
      ) {
        if (
          selected.live &&
          next.sessions.find((session) => session.id === s.id)?.messages.at(-1)
            ?.mode !== "offline template"
        )
          useSelection.setState({ liveFailed: false });
        w.commit(next, s.id);
        edit("");
        resize(44);
      }
    } catch (e) {
      if (selected.live && !abort.signal.aborted)
        useSelection.setState({ liveFailed: true });
      warn(
        abort.signal.aborted
          ? "Stopped. Refresh to check saved messages."
          : e instanceof Error
            ? e.message
            : "Please try again.",
      );
    } finally {
      request.current = null;
      wait(false);
      stream("");
    }
  }
  return (
    <View
      style={{
        gap: 8,
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 12,
      }}
    >
      <ErrorBox
        error={error}
        retry={() => {
          warn("");
          w.refresh();
        }}
      />
      <View
        style={[
          st.row,
          {
            alignItems: "flex-end",
            padding: 6,
            borderRadius: 26,
            borderWidth: 1,
            borderColor: c.line,
            backgroundColor: c.card,
          },
        ]}
      >
        <Field
          multiline
          placeholder="Ask Cortex…"
          accessibilityLabel="Message Cortex"
          value={draft}
          onChangeText={(v) => {
            edit(v);
            if (error) warn("");
          }}
          editable={!busy}
          maxLength={1500}
          onContentSizeChange={(e) =>
            resize(
              Math.min(128, Math.max(44, e.nativeEvent.contentSize.height + 8)),
            )
          }
          style={{
            flex: 1,
            backgroundColor: "transparent",
            borderWidth: 0,
            paddingHorizontal: 10,
            paddingVertical: 10,
            minHeight: 44,
            height: Platform.OS === "web" ? undefined : height,
            maxHeight: 128,
          }}
        />
        {busy ? (
          <IconButton
            label="Stop"
            primary
            icon={Square}
            run={() => request.current?.abort()}
          />
        ) : (
          <IconButton
            primary
            label={error ? "Retry" : "Send"}
            icon={error ? RotateCw : ArrowUp}
            disabled={!draft.trim() || w.busy}
            run={send}
          />
        )}
      </View>
    </View>
  );
}
function Bubble({
  m,
  w,
  inspect,
}: {
  m: Message;
  w: Workspace;
  inspect: () => void;
}) {
  const c = useColors(),
    [copied, copy] = useState(false),
    p = w.p!;
  const time = new Date(m.created).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const saved = p.notes.some((n) => n.source === m.id);
  const changed = p.memories.some(
    (x) =>
      [...m.memories, ...m.changes].includes(x.id) &&
      x.ended &&
      x.ended > m.created,
  );
  const count = m.memories.length;
  const indicator = count
    ? count + (count === 1 ? " memory used" : " memories used")
    : m.changes.length
      ? m.changes.length +
        (m.changes.length === 1 ? " memory saved" : " memories saved")
      : m.sources.length + " sources";
  if (m.role === "user")
    return (
      <View
        style={{
          alignSelf: "flex-end",
          maxWidth: "82%",
          alignItems: "flex-end",
          gap: 5,
          marginTop: 12,
          marginBottom: 20,
        }}
      >
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: 20,
            borderBottomRightRadius: 6,
            backgroundColor: c.surface,
          }}
        >
          <T selectable kind="chat">
            {m.text}
          </T>
        </View>
        <T kind="meta" tone="faint">
          {time}
        </T>
      </View>
    );
  return (
    <View style={{ gap: 10, marginBottom: 16 }}>
      <View style={st.row}>
        <Mark size={22} />
        <T kind="strong">Cortex</T>
        <T kind="meta" tone="muted">
          {m.mode} · {time}
        </T>
      </View>
      {m.mode === "offline template" ? (
        <View style={{ gap: 10 }}>
          {m.text.split("\n").map((line, index) => (
            <T key={index} kind="chat" selectable>
              {line}
            </T>
          ))}
        </View>
      ) : (
        <Markdown text={m.text} />
      )}
      {changed && (
        <T kind="sub" tone="pending">
          Earlier answer · memory has since changed
        </T>
      )}
      <View style={st.between}>
        <View style={st.flex}>
          {!!(count + m.sources.length + m.changes.length) && (
            <Tap
              label={indicator}
              run={inspect}
              style={{ alignSelf: "flex-start" }}
            >
              <View
                style={[
                  st.row,
                  {
                    backgroundColor: c.soft,
                    paddingVertical: 7,
                    paddingHorizontal: 10,
                    borderRadius: 14,
                    gap: 6,
                  },
                ]}
              >
                <Layers color={c.accent} size={15} />
                <T kind="sub" tone="accent" style={{ fontWeight: "600" }}>
                  {indicator}
                </T>
                <ChevronRight color={c.accent} size={13} />
              </View>
            </Tap>
          )}
        </View>
        <View style={{ flexDirection: "row" }}>
          <IconButton
            label={copied ? "Copied" : "Copy"}
            icon={copied ? Check : Copy}
            run={async () => {
              await Clipboard.setStringAsync(m.text);
              copy(true);
              setTimeout(() => copy(false), 1800);
            }}
          />
          <IconButton
            label={saved ? "Saved" : "Save"}
            icon={saved ? BookmarkCheck : Bookmark}
            active={saved}
            disabled={saved || w.busy}
            run={() => w.write("/notes", { source: m.id })}
          />
        </View>
      </View>
    </View>
  );
}
function Conversation({ w }: { w: Workspace }) {
  const { p, s } = w,
    c = useColors(),
    health = useHealth(),
    selected = useSelection();
  const [sheet, show] = useState(""),
    [detail, inspect] = useState<Message>(),
    [stream, delta] = useState(""),
    [away, setAway] = useState(false);
  const scroll = useRef<FlatList<Message>>(null),
    follow = useRef(true);
  const list = s!.messages;
  const source = list.find((x) => x.id === selected.source);
  const hasCurrent = p!.memories.some((m) => m.status === "confirmed");
  const decision = p!.memories.findLast(
    (m) => m.category === "decision" && m.status === "confirmed",
  );
  const sessionNo = p!.sessions.indexOf(s!) + 1;
  const empty = useMemo(
    () => (
      <Enter>
        <View style={{ gap: 16, paddingVertical: 32 }}>
          <Mark size={44} />
          <T kind="hero">What are we exploring today?</T>
          <T tone="muted">
            {hasCurrent
              ? "Start with your saved research or ask a new question."
              : "Record a choice with “Decision: subject = value”. Use “Proposal:” for an alternative."}
          </T>
          {hasCurrent && (
            <Row
              icon={Layers}
              title="Review project knowledge"
              run={() => router.navigate("/memory")}
            />
          )}
          {decision && (
            <Row
              icon={History}
              title={"See " + decision.subject + " history"}
              run={() => openMemory(decision.id)}
            />
          )}
          <Row
            icon={MessageCircle}
            title="Previous conversations"
            run={() => show("history")}
          />
        </View>
      </Enter>
    ),
    [decision, hasCurrent],
  );
  function bottom() {
    follow.current = true;
    scroll.current?.scrollToEnd({ animated: false });
    setAway(false);
  }
  return (
    <>
      <View
        style={{
          paddingHorizontal: 18,
          paddingTop: 4,
          gap: 2,
          borderBottomWidth: 1,
          borderColor: c.line,
          paddingBottom: 10,
        }}
      >
        <View style={st.between}>
          <Selector w={w} />
          <View style={{ flexDirection: "row", marginRight: -8 }}>
            <IconButton
              label="History"
              icon={History}
              run={() => show("history")}
            />
            <IconButton
              label="New conversation"
              icon={SquarePen}
              disabled={!!stream || w.busy}
              run={() => w.write("/sessions")}
            />
            <IconButton
              label="Conversation options"
              icon={Ellipsis}
              run={() => show("options")}
            />
          </View>
        </View>
        <T kind="strong" lines={1}>
          {list[0]?.text || "New conversation"}
        </T>
        <T kind="meta" tone="muted">
          {p!.demo ? "Synthetic · " : ""}Session {sessionNo} ·{" "}
          {connection(health, selected.live, selected.liveFailed)}
        </T>
      </View>
      {!!w.error && <ErrorBox error={w.error} retry={w.refresh} />}
      {!!source && (
        <View
          style={[
            st.row,
            { paddingLeft: 20, paddingVertical: 8, backgroundColor: c.soft },
          ]}
        >
          <View style={st.flex}>
            <T kind="meta" tone="accent">
              Linked source · {date(source.created)}
            </T>
            <T lines={3}>{source.text}</T>
          </View>
          <IconButton
            label="Read linked source"
            icon={ArrowUpRight}
            run={() => show("source")}
          />
          <IconButton
            label="Dismiss"
            icon={X}
            run={() => useSelection.setState({ source: "" })}
          />
        </View>
      )}
      <FlatList
        ref={scroll}
        style={st.flex}
        data={list}
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16 }}
        onContentSizeChange={() => {
          if (follow.current) scroll.current?.scrollToEnd({ animated: false });
        }}
        onScroll={({ nativeEvent: e }) => {
          if (!list.length) return;
          const next =
            e.contentSize.height -
              e.layoutMeasurement.height -
              e.contentOffset.y >
            120;
          follow.current = !next;
          setAway(next);
        }}
        scrollEventThrottle={100}
        renderItem={({ item }) => (
          <Bubble w={w} m={item} inspect={() => inspect(item)} />
        )}
        ListEmptyComponent={empty}
        ListFooterComponent={
          stream ? (
            <Enter>
              <T kind="chat">{stream}</T>
            </Enter>
          ) : undefined
        }
      />
      {away && (
        <View style={{ alignItems: "center" }}>
          <IconButton
            icon={ArrowDown}
            label="Latest messages"
            active
            run={bottom}
          />
        </View>
      )}
      <Composer w={w} stream={delta} />
      {detail && (
        <Evidence w={w} msg={detail} close={() => inspect(undefined)} />
      )}
      {sheet === "source" && source && (
        <Sheet title="Linked source" close={() => show("")}>
          <T kind="sub" tone="muted">
            {date(source.created)}
          </T>
          <T selectable>{source.text}</T>
        </Sheet>
      )}
      {sheet === "options" && (
        <Sheet title="Conversation" close={() => show("")}>
          {selected.live && (
            <Row
              icon={RotateCw}
              title="Use offline templates"
              run={() => {
                useSelection.setState({ live: false, liveFailed: false });
                show("");
              }}
            />
          )}
          <Row
            icon={Layers}
            title="Review memory"
            run={() => {
              show("");
              router.navigate("/memory");
            }}
          />
          <Row
            icon={Bookmark}
            title="Saved messages"
            run={() => {
              show("");
              router.navigate("/library");
            }}
          />
          <Row
            icon={RotateCw}
            title="Refresh data"
            run={() => {
              show("");
              w.refresh();
            }}
          />
        </Sheet>
      )}
      {sheet === "history" && (
        <Sheet title="Conversations" close={() => show("")}>
          {p!.sessions
            .map((session, i) => (
              <View key={session.id}>
                <Row
                  title={"Session " + (i + 1)}
                  sub={session.messages[0]?.text || "New conversation"}
                  icon={MessageCircle}
                  tail={
                    <T kind="meta" tone="muted">
                      {session.id === s!.id
                        ? "Open"
                        : session.messages.length
                          ? age(session.messages.at(-1)!.created)
                          : ""}
                    </T>
                  }
                  run={() => {
                    w.select(p!.id, session.id);
                    show("");
                  }}
                />
                <Rule />
              </View>
            ))
            .reverse()}
        </Sheet>
      )}
    </>
  );
}
export default function Chat() {
  const w = useWorkspace();
  return (
    <Frame>
      {w.p && !w.p.archived && w.s ? (
        <Conversation key={w.s.id} w={w} />
      ) : (
        <View style={st.page}>
          <Notice w={w} />
        </View>
      )}
    </Frame>
  );
}
