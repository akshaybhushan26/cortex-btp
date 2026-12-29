import { useState } from "react";
import { FlatList, View } from "react-native";
import {
  SquarePen,
  Bookmark,
  FileText,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ArrowUpRight,
} from "lucide-react-native";
import { useWorkspace } from "../session";
import {
  T,
  B,
  st,
  Field,
  IconButton,
  Sheet,
  Frame,
  Selector,
  Notice,
  SearchField,
  Segments,
  Tap,
  Empty,
  Rule,
  ErrorBox,
  openSource,
  date,
  age,
  useColors,
  type Workspace,
} from "../ui";
function Archive({ w }: { w: Workspace }) {
  const c = useColors(),
    p = w.p!;
  const [q, search] = useState(""),
    [draft, edit] = useState(""),
    [type, filter] = useState("All"),
    [old, sort] = useState(false),
    [sheet, show] = useState("");
  const notes = p.notes.filter(
    (n) =>
      (type === "All" || (type === "Saved") === !!n.source) &&
      n.text.toLowerCase().includes(q.toLowerCase()),
  );
  if (!old) notes.reverse();
  const note = p.notes.find((n) => n.id === sheet);
  return (
    <>
      <FlatList
        style={st.flex}
        data={notes}
        keyExtractor={(n) => n.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingTop: 8 }}>
            <Selector w={w} />
            <View style={st.between}>
              <T kind="title">Library</T>
              <IconButton
                label="New note"
                primary
                icon={SquarePen}
                run={() => show("new")}
              />
            </View>
            <SearchField
              hint="Search notes and saved messages"
              value={q}
              change={search}
            />
            <Segments
              values={["All", "Notes", "Saved"]}
              value={type}
              choose={filter}
            />
            <View style={st.between}>
              <T kind="label" tone="muted">
                {notes.length} {notes.length === 1 ? "item" : "items"}
              </T>
              <B
                plain
                icon={old ? ArrowUpNarrowWide : ArrowDownWideNarrow}
                label={old ? "Oldest first" : "Newest first"}
                run={() => sort(!old)}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          <Empty
            title={p.notes.length ? "No matches." : "A place for the details."}
            detail={
              p.notes.length
                ? "Try another search or filter."
                : "Capture a research note or bookmark a reply from Chat."
            }
          />
        }
        renderItem={({ item: n }) => {
          const [first, ...rest] = n.text.split("\n");
          const Icon = n.source ? Bookmark : FileText;
          return (
            <Tap label={"Open " + first} run={() => show(n.id)}>
              <Rule />
              <View style={st.block}>
                <View style={st.row}>
                  <Icon size={16} color={c.accent} />
                  <T kind="sub" tone="accent">
                    {n.source ? "Saved message" : "Research note"}
                  </T>
                  <View style={st.flex} />
                  <T tone="muted" kind="meta">
                    {age(n.created)}
                  </T>
                </View>
                <T kind="strong" lines={2}>
                  {first.slice(0, 80)}
                </T>
                {(!!rest.length || first.length > 80) && (
                  <T kind="sub" tone="muted" lines={2}>
                    {[first.slice(80), ...rest].join(" ").trim()}
                  </T>
                )}
                <T kind="meta" tone="muted" lines={1}>
                  {p.name}
                </T>
              </View>
            </Tap>
          );
        }}
      />
      {sheet === "new" && (
        <Sheet title="New note" close={() => show("")}>
          <T tone="muted">{p.name}</T>
          <Field
            placeholder="Research note"
            autoFocus
            multiline
            maxLength={3000}
            style={{ minHeight: 160, textAlignVertical: "top" }}
            value={draft}
            onChangeText={edit}
          />
          <B
            label="Save note"
            primary
            disabled={!draft.trim() || w.busy}
            busy={w.busy}
            run={async () => {
              if (await w.write("/notes", { text: draft })) {
                edit("");
                filter("All");
                search("");
                show("");
              }
            }}
          />
          <ErrorBox error={w.error} />
        </Sheet>
      )}
      {note && (
        <Sheet
          title={note.source ? "Saved message" : "Research note"}
          close={() => show("")}
        >
          <T kind="sub" tone="muted">
            {p.name} · {date(note.created)}
          </T>
          <T kind="chat" selectable>
            {note.text}
          </T>
          {note.source && (
            <B
              label="View source"
              icon={ArrowUpRight}
              run={() => {
                show("");
                openSource(w, note.source!);
              }}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
export default function Library() {
  const w = useWorkspace();
  return (
    <Frame>
      {w.p && !w.p.archived ? (
        <Archive key={w.p.id} w={w} />
      ) : (
        <View style={st.page}>
          <Notice w={w} />
        </View>
      )}
    </Frame>
  );
}
