import { useState } from "react";
import { View, ScrollView } from "react-native";
import { router } from "expo-router";
import { useWorkspace, type Memory } from "../session";
import { B, T, Field, Sheet, Card, Screen, st } from "../ui";
export default function Explorer() {
  const w = useWorkspace();
  return <Content key={w.p?.id} />;
}
function Content() {
  const w = useWorkspace(),
    { p, s } = w;
  const [q, search] = useState(""),
    [status, filter] = useState("all"),
    [category, choose] = useState("all");
  const [item, inspect] = useState<Memory>(),
    [value, edit] = useState(""),
    [reason, why] = useState(""),
    [action, set] = useState("");

  const list = p?.memories || [];
  const visible = list.filter(
    (m) =>
      (status === "all" || m.status === status) &&
      (category === "all" || m.category === category) &&
      [m.value, m.reason, m.subject]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  function chips(
    items: string[],
    choice: string,
    onChange: (s: string) => void,
  ) {
    return (
      <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
        {["all", ...new Set(items)].map((x) => (
          <B label={x} key={x} primary={x === choice} run={() => onChange(x)} />
        ))}
      </ScrollView>
    );
  }
  return (
    <Screen title="Memory" w={w}>
      <Field placeholder="Search memory" value={q} onChangeText={search} />
      {chips(
        list.map((m) => m.status),
        status,
        filter,
      )}
      {chips(
        list.map((m) => m.category),
        category,
        choose,
      )}
      {!visible.length && <T>No matching memory. Record a decision in Chat.</T>}
      {visible.reverse().map((m) => (
        <Card key={m.id}>
          <T tone="accent" kind="label">
            {m.category} · {m.status}
          </T>
          <T kind="head">
            {m.subject} · {m.value}
          </T>
          {!!m.reason && <T>{m.reason}</T>}
          <B
            label="Evidence and history"
            run={() => {
              inspect(m);
              edit(m.value);
              why("");
              set("");
            }}
          />
        </Card>
      ))}
      {item && p && s && (
        <Sheet title={item.subject} close={() => inspect(undefined)}>
          <T kind="head">{item.value}</T>
          <T>
            {item.status} · {item.category}
          </T>
          <T kind="label">
            Created {item.created} · Updated {item.updated}
          </T>
          <View style={st.row}>
            {(item.status === "confirmed"
              ? ["edit", "delete"]
              : ["proposed", "uncertain"].includes(item.status)
                ? ["confirm", "edit", "reject", "delete"]
                : item.status === "deleted"
                  ? ["restore"]
                  : ["restore", "delete"]
            ).map((a) => (
              <B key={a} label={a} run={() => set(a)} />
            ))}
          </View>
          {!!action && (
            <Card>
              <T>
                {action === "delete"
                  ? "Hide from recall. Evidence is retained."
                  : action === "reject"
                    ? "Reject this suggestion?"
                    : "This confirms the value and can replace a current decision."}
              </T>
              {action === "edit" && (
                <Field
                  value={value}
                  onChangeText={edit}
                  placeholder="Corrected value"
                />
              )}
              {!["reject", "delete"].includes(action) && (
                <Field
                  value={reason}
                  onChangeText={why}
                  placeholder="Reason (optional)"
                />
              )}
              <B
                primary
                disabled={w.busy}
                label={"Apply " + action}
                run={async () => {
                  if (
                    await w.write("/memories/" + item.id, {
                      session: s.id,
                      action,
                      value,
                      reason,
                    })
                  )
                    inspect(undefined);
                }}
              />
              {!!w.error && <T tone="danger">{w.error}</T>}
            </Card>
          )}
          <T kind="head">Timeline</T>
          {list
            .filter((m) => m.subject === item.subject)
            .map((m) => (
              <Card key={m.id}>
                <T>
                  {m.value} · {m.status}
                </T>
                <T kind="label">
                  {m.effective || m.created}
                  {m.ended ? " → " + m.ended : ""}
                </T>
                {!!m.reason && <T>{m.reason}</T>}
                {p.sessions.flatMap((session) =>
                  session.messages
                    .filter((msg) => m.sources.includes(msg.id))
                    .map((msg) => (
                      <B
                        key={msg.id}
                        label={msg.text}
                        run={() => {
                          inspect(undefined);
                          w.select(p.id, session.id, msg.id);
                          router.navigate("/chat");
                        }}
                      />
                    )),
                )}
              </Card>
            ))}
        </Sheet>
      )}
    </Screen>
  );
}
