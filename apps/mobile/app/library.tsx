import { useState } from "react";
import { router } from "expo-router";
import { useWorkspace } from "../session";
import { Screen, B, Field, T, Card } from "../ui";
export default function Library() {
  const w = useWorkspace();
  return <Content key={w.p?.id} />;
}
function Content() {
  const w = useWorkspace(),
    [q, search] = useState(""),
    [draft, edit] = useState("");
  const notes = w.p?.notes
    .filter((n) => n.text.toLowerCase().includes(q.toLowerCase()))
    .reverse();
  return (
    <Screen title="Library" w={w}>
      <Field
        placeholder="Search notes and saved messages"
        value={q}
        onChangeText={search}
      />
      <Field
        placeholder="Research note"
        multiline
        maxLength={3000}
        value={draft}
        onChangeText={edit}
      />
      <B
        primary
        label="Save note"
        disabled={!draft.trim() || w.busy}
        run={async () => {
          if (await w.write("/notes", { text: draft })) edit("");
        }}
      />
      {!notes?.length && <T>No matching notes or saved messages.</T>}
      {notes?.map((n) => (
        <Card key={n.id}>
          <T>{n.text}</T>
          {n.source && (
            <B
              label="View source"
              run={() => {
                const s = w.p?.sessions.find((s) =>
                  s.messages.some((m) => m.id === n.source),
                );
                if (s && w.p) {
                  w.select(w.p.id, s.id, n.source!);
                  router.navigate("/chat");
                }
              }}
            />
          )}
        </Card>
      ))}
    </Screen>
  );
}
