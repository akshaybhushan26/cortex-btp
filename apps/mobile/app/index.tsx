import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import {
  Settings2,
  ChartNoAxesColumn,
  Folder,
  FolderOpen,
  Archive,
  Ellipsis,
  Plus,
  ArrowUpRight,
  ArrowRight,
  FlaskConical,
  FileText,
  Bookmark,
  Layers,
  Trash2,
  Pencil,
  RotateCcw,
  Clock3,
  ChevronRight,
} from "lucide-react-native";
import { api, useWorkspace, useSelection } from "../session";
import {
  Screen,
  Mark,
  T,
  B,
  st,
  Field,
  IconButton,
  Tap,
  Row,
  Sheet,
  Rule,
  age,
  cap,
  pending,
  openMemory,
  ErrorBox,
  useColors,
} from "../ui";
import { Settings, Evaluation } from "../panels";
import Svg, { Path } from "react-native-svg";

function Contours() {
  const c = useColors();
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", right: -46, top: -46, opacity: 0.13 }}
    >
      <Svg width={190} height={170} viewBox="0 0 190 170">
        {Array.from({ length: 12 }, (_, i) => (
          <Path
            key={i}
            d="M25 92C12 39 81 8 113 35C138 57 165 50 165 86C165 130 104 162 74 136C52 117 32 126 25 92Z"
            fill="none"
            stroke={c.accent}
            strokeWidth={1.3}
            transform={
              "translate(95 85) rotate(" +
              i * 8 +
              ") scale(" +
              (1.22 - i * 0.077) +
              ") translate(-95 -85)"
            }
          />
        ))}
      </Svg>
    </View>
  );
}
export default function Home() {
  const w = useWorkspace(),
    { p, s } = w,
    c = useColors(),
    active = p && !p.archived;
  const [modal, show] = useState(""),
    [error, setError] = useState("");
  const { control, handleSubmit, reset } = useForm({
    defaultValues: { name: "" },
  });
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => api<{ live: boolean; auth: string }>("/health"),
    refetchOnWindowFocus: true,
  });
  function open(name: string) {
    reset({ name: name === "Rename" ? p?.name || "" : "" });
    setError("");
    show(name);
  }
  const close = () => show("");
  const go = () => router.navigate("/chat");
  const create = handleSubmit(async ({ name }) => {
    const checked = z.string().trim().min(1).max(90).safeParse(name);
    if (!checked.success)
      return setError("Enter a project name up to 90 characters.");
    if (
      await (modal === "Rename"
        ? w.write("", { name }, "PATCH")
        : w.write("/projects", { name }, "POST", true))
    )
      close();
  });
  async function demo() {
    if (await w.write("/demo", {}, "POST", true)) {
      close();
      go();
    }
  }
  const hour = new Date().getHours();
  const review = p?.memories.filter(pending) || [];
  const decisions =
    p?.memories.filter(
      (m) => m.status === "confirmed" && m.category === "decision",
    ) || [];
  const current = decisions.at(-1);
  const latest = [
    ...(p?.sessions || []).map((x) => x.messages.at(-1)?.created || ""),
    ...(p?.notes || []).map((n) => n.created),
  ]
    .sort()
    .at(-1);
  const events = [
    ...(p?.memories || [])
      .filter((m) => m.status !== "superseded" && m.status !== "deleted")
      .map((m) => ({
        id: m.id,
        title: cap(m.subject) + " · " + m.value,
        sub:
          m.category === "decision" && m.parent && m.status === "confirmed"
            ? "Decision changed"
            : cap(m.status) + " " + m.category,
        when: m.updated,
        icon: Layers,
        run: () => openMemory(m.id),
      })),
    ...(p?.notes || []).map((n) => ({
      id: n.id,
      title: n.text,
      sub: n.source ? "Message saved" : "Note saved",
      when: n.created,
      icon: n.source ? Bookmark : FileText,
      run: () => router.navigate("/library"),
    })),
  ]
    .sort((a, b) => b.when.localeCompare(a.when))
    .slice(0, 3);
  return (
    <Screen w={w} key={p?.id}>
      <View style={st.between}>
        <View style={st.row}>
          <Mark size={32} />
          <T kind="word">Cortex</T>
        </View>
        <View style={st.row}>
          <IconButton
            icon={ChartNoAxesColumn}
            label="Evaluation"
            run={() => open("Memory evaluation")}
          />
          <IconButton
            icon={Settings2}
            label="Settings"
            run={() => open("Settings")}
          />
        </View>
      </View>
      <View style={[st.group, { marginTop: 8 }]}>
        <T kind="hero">
          Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}.
        </T>
        <T tone="muted">
          {active
            ? "Pick up where you left off."
            : "Give your research a place to grow."}
        </T>
      </View>
      {active ? (
        <View
          style={[
            st.panel,
            { backgroundColor: c.soft, overflow: "hidden", gap: 16 },
          ]}
        >
          <Contours />
          <View style={st.between}>
            <T kind="label" tone="accent">
              {p.demo ? "Synthetic demo" : "Active workspace"}
            </T>
            <IconButton
              icon={Ellipsis}
              label="Manage"
              run={() => open("Manage")}
            />
          </View>
          <View style={st.group}>
            <T kind="feature">{p.name}</T>
            <View style={st.row}>
              <Clock3 size={14} color={c.muted} />
              <T kind="sub" tone="muted">
                {latest ? age(latest) + " · " : ""}
                {p.sessions.length}{" "}
                {p.sessions.length === 1 ? "conversation" : "conversations"}
              </T>
            </View>
          </View>
          {current ? (
            <Tap label="Current decision" run={() => openMemory(current.id)}>
              <View style={st.between}>
                <View style={st.flex}>
                  <T kind="sub" tone="muted">
                    Current {current.subject}
                  </T>
                  <T kind="strong" lines={2}>
                    {current.value}
                  </T>
                </View>
                <ArrowUpRight size={18} color={c.accent} />
              </View>
            </Tap>
          ) : (
            !!s?.messages.length && <T lines={2}>{s.messages[0].text}</T>
          )}
          <B primary label="Continue conversation" icon={ArrowRight} run={go} />
        </View>
      ) : (
        !w.loading && (
          <View
            style={[
              st.panel,
              { backgroundColor: c.soft, gap: 16, overflow: "hidden" },
            ]}
          >
            <Contours />
            <T kind="label" tone="accent">
              Research workspace
            </T>
            <T kind="feature">From first idea to final decision.</T>
            <T tone="muted">
              Keep conversations, evidence and notes together across sessions.
            </T>
            <B
              label="Create project"
              primary
              icon={Plus}
              run={() => open("Create project")}
            />
          </View>
        )
      )}
      {active && review.length > 0 && (
        <Tap
          label="Review memory"
          run={() => {
            useSelection.setState({ review: true, detail: "" });
            router.navigate("/memory");
          }}
        >
          <View style={[st.row, { gap: 12 }]}>
            <View
              style={{
                backgroundColor: c.pending + "16",
                padding: 10,
                borderRadius: 12,
              }}
            >
              <Layers size={20} color={c.pending} />
            </View>
            <View style={[st.flex, st.group]}>
              <T kind="strong">
                {review.length}{" "}
                {review.length === 1 ? "memory needs" : "memories need"} review
              </T>
              <T kind="sub" tone="muted" lines={1}>
                {review.map((m) => cap(m.subject)).join(" · ")}
              </T>
            </View>
            <ChevronRight color={c.faint} size={18} />
          </View>
        </Tap>
      )}
      {!!w.projects.length && (
        <View>
          <View style={st.between}>
            <T kind="head">Workspaces</T>
            {active && (
              <IconButton
                label="Create project"
                icon={Plus}
                run={() => open("Create project")}
              />
            )}
          </View>
          {w.projects.map((item) => (
            <View key={item.id}>
              <Rule />
              <View style={st.row}>
                <View style={st.flex}>
                  <Row
                    icon={
                      item.archived
                        ? Archive
                        : item.id === p?.id
                          ? FolderOpen
                          : Folder
                    }
                    title={item.name}
                    sub={
                      item.archived
                        ? "Archived"
                        : item.demo
                          ? "Synthetic demo"
                          : item.id === p?.id
                            ? "Active workspace"
                            : undefined
                    }
                    run={() => {
                      w.select(item.id);
                      if (item.archived) open("Manage");
                      else go();
                    }}
                  />
                </View>
                <IconButton
                  label={"Manage " + item.name}
                  icon={Ellipsis}
                  run={() => {
                    if (p?.id !== item.id) w.select(item.id);
                    open("Manage");
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      )}
      {active && !!events.length && (
        <View style={st.group}>
          <T kind="head">Recent activity</T>
          {events.map((e) => (
            <Row
              key={e.id}
              title={e.sub}
              sub={e.title}
              icon={e.icon}
              run={e.run}
              tail={
                <T kind="meta" tone="muted">
                  {age(e.when)}
                </T>
              }
            />
          ))}
        </View>
      )}
      <View>
        <T kind="label" tone="muted">
          Research tools
        </T>
        <Row
          icon={FlaskConical}
          title="Load synthetic demo"
          sub="Induction Motor Fault Detection"
          run={demo}
        />
        <Rule />
        <Row
          icon={ChartNoAxesColumn}
          title="Memory evaluation"
          sub="Compare retrieval strategies"
          run={() => open("Memory evaluation")}
        />
      </View>
      {modal !== "" && (
        <Sheet
          title={modal}
          close={close}
          full={["Memory evaluation", "Settings"].includes(modal)}
        >
          {modal === "Memory evaluation" && <Evaluation />}
          {modal === "Settings" && (
            <Settings w={w} health={health.data} open={open} demo={demo} />
          )}
          {["Create project", "Rename"].includes(modal) && (
            <>
              <T tone="muted">
                Choose a name you’ll recognize in Chat and Memory.
              </T>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <Field
                    autoFocus
                    placeholder="Project name"
                    value={field.value}
                    onChangeText={field.onChange}
                    maxLength={90}
                    onSubmitEditing={() => create()}
                  />
                )}
              />
              <B label="Save project" primary busy={w.busy} run={create} />
            </>
          )}
          {modal === "Manage" && p && (
            <>
              <T kind="feature">{p.name}</T>
              <View>
                <Row title="Rename" icon={Pencil} run={() => open("Rename")} />
                <Rule />
                <Row
                  title={p.archived ? "Restore" : "Archive"}
                  icon={Archive}
                  run={async () => {
                    if (await w.write("", { archived: !p.archived }, "PATCH"))
                      close();
                  }}
                />
                {p.demo && !p.archived && (
                  <Row
                    title="Reset demo"
                    icon={RotateCcw}
                    run={() => open("Reset demo")}
                  />
                )}
                <Rule />
                <Row
                  title="Delete project"
                  icon={Trash2}
                  danger
                  run={() => open("Delete project")}
                />
              </View>
            </>
          )}
          {["Reset demo", "Delete project"].includes(modal) && p && (
            <>
              <T>
                All changes in {p.name} will be lost. This cannot be undone.
              </T>
              <B
                label="Confirm"
                danger
                busy={w.busy}
                run={async () => {
                  if (
                    await (modal === "Reset demo"
                      ? w.write("/reset")
                      : w.write("?revision=" + p.revision, {}, "DELETE"))
                  )
                    close();
                }}
              />
              <B plain label="Cancel" run={close} />
            </>
          )}
          <ErrorBox error={error || w.error} />
        </Sheet>
      )}
    </Screen>
  );
}
