import { useState, useMemo } from "react";
import { View, FlatList } from "react-native";
import {
  Check,
  ChevronRight,
  SlidersHorizontal,
  ArrowUpRight,
  ChevronDown,
  Pencil,
  Trash2,
  RotateCcw,
  History,
} from "lucide-react-native";
import {
  useWorkspace,
  useSelection,
  type Memory,
  type Project,
} from "../session";
import {
  B,
  T,
  st,
  Field,
  Sheet,
  Card,
  Frame,
  Rule,
  Segments,
  SearchField,
  IconButton,
  Tap,
  Selector,
  Notice,
  Badge,
  Empty,
  ErrorBox,
  Enter,
  cap,
  pending,
  date,
  age,
  haptic,
  openSource,
  useColors,
  type Workspace,
} from "../ui";

function eventLabel(m: Memory, items: Memory[]) {
  const parent = items.find((x) => x.id === m.parent);
  if (m.effective) {
    if (m.category !== "decision") return "Confirmed";
    if (
      items.some(
        (x) =>
          x.id !== m.id &&
          x.effective &&
          x.effective < m.effective! &&
          x.value === m.value,
      )
    )
      return "Reconfirmed";
    if (parent) return "Decision changed";
    if (m.sources.length > 1) return "Confirmed";
    return "Initial decision";
  }
  if (m.status === "superseded") return "Earlier candidate";
  return cap(m.status);
}
function Timeline({
  w,
  items,
  focus,
}: {
  w: Workspace;
  items: Memory[];
  focus?: string;
}) {
  const c = useColors(),
    [expanded, toggle] = useState(focus || "");
  const messages = useMemo(
    () =>
      new Map(
        w.p?.sessions.flatMap((s) =>
          s.messages.map((msg) => [msg.id, msg] as const),
        ),
      ),
    [w.p],
  );
  return (
    <View>
      {items.map((m, i) => {
        const parent = items.find((x) => x.id === m.parent);
        const active = m.status === "confirmed",
          show = expanded === m.id;
        const stamp = m.effective || m.created;
        const source = m.sources.map((id) => messages.get(id));
        const label =
          !m.effective &&
          m.status === "superseded" &&
          source.some(
            (msg) =>
              msg &&
              /^(proposal:|let[’']s explore |we propose )/i.test(msg.text),
          )
            ? "Alternative proposed"
            : eventLabel(m, items);
        return (
          <View key={m.id} style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ alignItems: "center", width: 18 }}>
              {i !== items.length - 1 && (
                <View
                  style={{
                    position: "absolute",
                    top: 14,
                    bottom: -12,
                    width: 1,
                    backgroundColor: c.line,
                  }}
                />
              )}
              <View
                style={{
                  marginTop: 6,
                  width: 15,
                  height: 15,
                  borderRadius: 8,
                  borderWidth: 3,
                  borderColor: active ? c.soft : c.surface,
                  backgroundColor: active
                    ? c.accent
                    : pending(m)
                      ? c.pending
                      : c.faint,
                }}
              />
            </View>
            <View style={[st.flex, { gap: 4, paddingBottom: 24 }]}>
              <T kind="meta" tone="muted">
                {date(stamp)}
              </T>
              <T kind="sub" tone={active ? "accent" : "muted"}>
                {label}
              </T>
              <T kind="head">
                {parent ? parent.value + " → " : ""}
                {m.value}
              </T>
              {!!m.reason && <T>{m.reason}</T>}
              <Badge status={m.status} />
              {!!m.ended && (
                <T kind="meta" tone="muted">
                  {m.status === "rejected"
                    ? "Rejected"
                    : m.status === "deleted"
                      ? "Deleted"
                      : "Ended"}{" "}
                  · {date(m.ended)}
                </T>
              )}
              <Tap
                label={"Evidence for " + m.value}
                run={() => toggle(show ? "" : m.id)}
              >
                <View style={st.row}>
                  <T kind="sub" tone="accent">
                    {source.length} source{source.length === 1 ? "" : "s"}
                  </T>
                  {show ? (
                    <ChevronDown size={16} color={c.accent} />
                  ) : (
                    <ChevronRight size={16} color={c.accent} />
                  )}
                </View>
              </Tap>
              {show && (
                <Enter>
                  <View style={st.stack}>
                    {source.map(
                      (msg) =>
                        msg && (
                          <Tap
                            label={"Open source " + msg.text}
                            key={msg.id}
                            run={() => openSource(w, msg.id)}
                            style={{
                              padding: 12,
                              backgroundColor: c.card,
                              borderRadius: 14,
                              gap: 6,
                            }}
                          >
                            <T>{msg.text}</T>
                            <View style={st.between}>
                              <T kind="meta" tone="muted">
                                {date(msg.created)}
                              </T>
                              <ArrowUpRight color={c.accent} size={16} />
                            </View>
                          </Tap>
                        ),
                    )}
                  </View>
                </Enter>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
function Detail({
  item,
  w,
  close,
  feedback,
}: {
  item: Memory;
  w: Workspace;
  close: () => void;
  feedback: (v: string) => void;
}) {
  const p = w.p!,
    s = w.s!;
  const [action, set] = useState(""),
    [value, edit] = useState(item.value),
    [reason, why] = useState("");
  const items = p.memories.filter(
    (m) => m.subject === item.subject && m.category === item.category,
  );
  const current = items.find(
    (m) => m.status === "confirmed" && m.id !== item.id,
  );
  // A promoted candidate retains the proposal as well as the later user confirmation.
  const linked = p.sessions
    .flatMap((session) => session.messages)
    .filter((msg) => item.sources.includes(msg.id))
    .sort((a, b) => a.created.localeCompare(b.created));
  const original = item.effective
    ? (linked.filter((msg) => msg.created <= item.effective!).at(-1) ??
      linked[0])
    : linked[0];
  const review = pending(item);
  const single = ![
    "task",
    "observation",
    "open question",
    "research finding",
    "hypothesis",
  ].includes(item.category);
  async function submit() {
    if (
      await w.write("/memories/" + item.id, {
        session: s.id,
        action,
        value,
        reason,
      })
    ) {
      haptic(true);
      feedback(
        (
          {
            confirm: "Memory confirmed",
            edit: "Correction saved",
            reject: "Proposal rejected",
            restore: "Memory restored",
            delete: "Removed from recall",
          } as Record<string, string>
        )[action],
      );
      close();
    }
  }
  return (
    <Sheet
      title={
        action
          ? cap(action) + " memory"
          : review
            ? "Review memory"
            : "Memory details"
      }
      close={close}
      full={!action}
    >
      {action ? (
        <>
          <T kind="feature">
            {cap(item.subject)} · {item.value}
          </T>
          <T tone="muted">
            {action === "delete"
              ? "This removes the memory from recall. Its original conversation and evidence stay available."
              : action === "reject"
                ? "Reject this candidate and leave confirmed knowledge unchanged?"
                : current && single
                  ? "Confirming will replace " +
                    current.value +
                    ". The earlier version will remain in history."
                  : "This records a confirmed value with your approval."}
          </T>
          {action === "edit" && (
            <Field
              placeholder="Corrected value"
              value={value}
              onChangeText={edit}
              maxLength={400}
              multiline
            />
          )}
          {!["delete", "reject"].includes(action) && (
            <Field
              placeholder="Reason (optional)"
              multiline
              maxLength={600}
              value={reason}
              onChangeText={why}
            />
          )}
          <B
            label={"Apply " + action}
            busy={w.busy}
            disabled={
              w.busy ||
              (action === "edit" &&
                (!value.trim() ||
                  value.trim().toLowerCase() === item.value.toLowerCase()))
            }
            primary={!["delete", "reject"].includes(action)}
            danger={["delete", "reject"].includes(action)}
            run={submit}
          />
          <B plain label="Cancel" run={() => set("")} />
          <ErrorBox error={w.error} retry={w.refresh} />
        </>
      ) : (
        <>
          <View style={st.between}>
            <T kind="label" tone="muted">
              {item.category} · {item.subject}
            </T>
            <Badge status={item.status} />
          </View>
          {review && current && single && (
            <Card soft>
              <T kind="sub" tone="accent">
                Current {current.category}
              </T>
              <T kind="head">{current.value}</T>
            </Card>
          )}
          <View style={st.group}>
            {review && (
              <T kind="sub" tone="pending">
                {current && single
                  ? "Proposed alternative"
                  : "Pending confirmation"}
              </T>
            )}
            <T selectable kind="feature">
              {item.value}
            </T>
            {!!item.reason && <T>{item.reason}</T>}
            <T kind="meta" tone="muted">
              Importance {Math.round(item.importance * 100)}% · Confidence {Math.round(item.confidence * 100)}%
            </T>
          </View>
          {original && (
            <Tap label="Original source" run={() => openSource(w, original.id)}>
              <Card>
                <View style={st.between}>
                  <T kind="label" tone="accent">
                    {item.effective ? "Confirmation source" : "Original source"}
                  </T>
                  <T tone="accent">↗</T>
                </View>
                <T>“{original.text}”</T>
                <T kind="meta" tone="muted">
                  {date(original.created)}
                </T>
              </Card>
            </Tap>
          )}
          <View style={st.group}>
            <T kind="meta" tone="muted">
              Created · {date(item.created)}
            </T>
            <T kind="meta" tone="muted">
              Updated · {date(item.updated)}
            </T>
          </View>
          {review && (
            <View style={st.group}>
              <B
                label={current && single ? "Accept change" : "Confirm"}
                icon={Check}
                primary
                run={() => set("confirm")}
              />
              <B
                label={current && single ? "Keep current decision" : "Reject"}
                run={() => set("reject")}
              />
              <B label="Review later" plain run={close} />
            </View>
          )}
          <View style={st.wrap}>
            {review || item.status === "confirmed" ? (
              <B label="Edit" icon={Pencil} run={() => set("edit")} />
            ) : (
              <B label="Restore" icon={RotateCcw} run={() => set("restore")} />
            )}
            {item.status !== "deleted" && (
              <B
                danger
                plain
                icon={Trash2}
                label="Delete"
                run={() => set("delete")}
              />
            )}
          </View>
          <Rule />
          <T kind="head">
            {item.category === "decision"
              ? "Decision timeline"
              : "Related memories"}
          </T>
          <Timeline w={w} items={items} focus={item.id} />
        </>
      )}
    </Sheet>
  );
}
function Explorer({ w, p }: { w: Workspace; p: Project }) {
  const c = useColors(),
    { detail, review } = useSelection();
  const [tab, segment] = useState("Knowledge"),
    [q, search] = useState(""),
    [status, filter] = useState("All"),
    [category, choose] = useState("All"),
    [filters, show] = useState(false),
    [feedback, notify] = useState("");
  const list = p.memories,
    item = list.find((x) => x.id === detail);
  const active = review ? "Knowledge" : tab;
  const visible = useMemo(
    () =>
      list
        .filter(
          (m) =>
            (review
              ? pending(m)
              : (active === "History" ||
                  (active === "Decisions" && m.category === "decision") ||
                  (active === "Knowledge" &&
                    (m.status === "confirmed" || pending(m)))) &&
                (status === "All" || m.status === status) &&
                (category === "All" || m.category === category)) &&
            [m.subject, m.value, m.reason, m.category]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase()),
        )
        .sort((a, b) =>
          active === "History"
            ? b.created.localeCompare(a.created)
            : Number(b.status === "confirmed") -
                Number(a.status === "confirmed") ||
              b.updated.localeCompare(a.updated),
        ),
    [list, review, active, status, category, q],
  );
  function change(t: string) {
    segment(t);
    filter("All");
    choose("All");
    notify("");
    useSelection.setState({ review: false });
  }
  const close = () => useSelection.setState({ detail: "" });
  function choices(
    values: string[],
    selected: string,
    set: (s: string) => void,
  ) {
    return (
      <View style={st.wrap}>
        {["All", ...new Set(values)].map((x) => (
          <B
            label={cap(x)}
            primary={x === selected}
            key={x}
            run={() => set(x)}
          />
        ))}
      </View>
    );
  }
  return (
    <>
      <FlatList
        style={st.flex}
        data={visible}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 36 }}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 16, paddingTop: 8 }}>
            <Selector w={w} />
            <View style={st.group}>
              <T kind="title">Memory</T>
              <T tone="muted" kind="sub">
                Inspect and manage what Cortex remembers.
              </T>
            </View>
            <View style={st.row}>
              <SearchField hint="Search memory" value={q} change={search} />
              <IconButton
                label="Filters"
                active={review || status !== "All" || category !== "All"}
                icon={SlidersHorizontal}
                run={() => show(true)}
              />
            </View>
            <Segments
              values={["Knowledge", "Decisions", "History"]}
              value={active}
              choose={change}
            />
            {review && (
              <B
                label="Pending review · Show all"
                run={() => change("Knowledge")}
              />
            )}
            {feedback !== "" && (
              <T tone="accent" kind="sub">
                {feedback}
              </T>
            )}
            <View style={st.between}>
              <T kind="label" tone="muted">
                {visible.length} {visible.length === 1 ? "record" : "records"}
                {p.demo ? " · Synthetic" : ""}
              </T>
              <T kind="meta" tone="muted">
                {active === "History"
                  ? "Newest first"
                  : review
                    ? "Pending"
                    : "Confirmed first"}
              </T>
            </View>
          </View>
        }
        ListEmptyComponent={
          <Empty
            title={review ? "All caught up." : "No memories here."}
            detail={
              list.length
                ? "Adjust your filters or try a different search."
                : "Record your first decision in Chat to see it here."
            }
          />
        }
        renderItem={({ item: m, index }) => (
          <View style={{ flexDirection: "row", gap: 12 }}>
            {active === "History" && (
              <View style={{ width: 16, alignItems: "center" }}>
                {index < visible.length - 1 && (
                  <View
                    style={{
                      position: "absolute",
                      top: 22,
                      bottom: -24,
                      width: 1,
                      backgroundColor: c.line,
                    }}
                  />
                )}
                <View
                  style={{
                    marginTop: 22,
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor:
                      m.status === "confirmed" ? c.accent : c.faint,
                  }}
                />
              </View>
            )}
            <Tap
              label={"Inspect " + m.subject + " " + m.value + " " + m.status}
              run={() => useSelection.setState({ detail: m.id })}
              style={st.flex}
            >
              <Rule />
              <View style={st.block}>
                <View style={st.between}>
                  <T kind="sub" tone="muted">
                    {cap(m.subject)}
                    {m.category !== m.subject
                      ? " · " +
                        (m.status === "superseded" && !m.effective
                          ? "earlier candidate"
                          : m.category)
                      : ""}
                  </T>
                  <Badge status={m.status} />
                </View>
                <T kind="head" lines={3}>
                  {m.value}
                </T>
                {active === "History" && (
                  <T tone="accent" kind="sub">
                    {eventLabel(
                      m,
                      list.filter(
                        (x) =>
                          x.subject === m.subject && x.category === m.category,
                      ),
                    )}
                  </T>
                )}
                {!!m.reason && (
                  <T kind="sub" tone="muted" lines={2}>
                    {m.reason}
                  </T>
                )}
                <View style={st.row}>
                  <History size={14} color={c.faint} />
                  <T kind="meta" tone="muted">
                    {age(active === "History" ? m.created : m.updated)} ·{" "}
                    {m.sources.length} source{m.sources.length === 1 ? "" : "s"}
                  </T>
                  <View style={st.flex} />
                  <ChevronRight size={16} color={c.faint} />
                </View>
              </View>
            </Tap>
          </View>
        )}
      />
      {filters && (
        <Sheet title="Filter memory" close={() => show(false)}>
          <T kind="head">Status</T>
          {choices(
            list.map((m) => m.status),
            status,
            (v) => {
              if (v !== "All") segment("History");
              filter(v);
              useSelection.setState({ review: false });
            },
          )}
          <T kind="head">Category</T>
          {choices(
            list.map((m) => m.category),
            category,
            (v) => {
              if (active === "Decisions" && v !== "decision")
                segment("History");
              choose(v);
              useSelection.setState({ review: false });
            },
          )}
          <B
            label="Pending review"
            run={() => {
              useSelection.setState({ review: true });
              search("");
              show(false);
            }}
          />
          <B
            label="Clear filters"
            plain
            run={() => {
              change("Knowledge");
              search("");
              show(false);
            }}
          />
        </Sheet>
      )}
      {item && (
        <Detail
          key={item.id}
          item={item}
          w={w}
          close={close}
          feedback={notify}
        />
      )}
    </>
  );
}
export default function MemoryScreen() {
  const w = useWorkspace();
  return (
    <Frame>
      {w.p && !w.p.archived ? (
        <Explorer key={w.p.id} w={w} p={w.p} />
      ) : (
        <View style={st.page}>
          <Notice w={w} />
        </View>
      )}
    </Frame>
  );
}
