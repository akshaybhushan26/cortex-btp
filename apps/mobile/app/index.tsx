import { useState } from "react";
import { View } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { api, useWorkspace, useSelection, setToken } from "../session";
import { Screen, T, Field, B, Card, Sheet, st } from "../ui";
export default function Home() {
  const w = useWorkspace(),
    p = w.p,
    cache = useQueryClient();
  const live = useSelection((s) => s.live);
  const [modal, show] = useState("");
  const [token, change] = useState("");
  const [error, setError] = useState("");
  const { control, handleSubmit, reset } = useForm({
    defaultValues: { name: "" },
  });
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => api<{ live: boolean; auth: string }>("/health"),
  });
  const evaluation = useQuery({
    queryKey: ["evaluation"],
    enabled: modal === "Evaluation",
    queryFn: () =>
      api<{ variant: string; precision: number; recall: number }[]>(
        "/evaluation",
      ),
  });
  const go = () => router.navigate("/chat");
  const pending =
    p?.memories.filter((m) => ["proposed", "uncertain"].includes(m.status)) ||
    [];
  const open = (title: string) => {
    reset({ name: title === "Rename" ? p?.name || "" : "" });
    setError("");
    show(title);
  };
  const submit = handleSubmit(async ({ name }) => {
    const valid = z.string().trim().min(1).max(90).safeParse(name);
    if (!valid.success) return setError("Enter a name up to 90 characters.");
    if (
      await (modal === "Rename"
        ? w.write("", { name }, "PATCH")
        : w.write("/projects", { name }, "POST", true))
    )
      show("");
  });
  return (
    <Screen home w={w} title="Cortex">
      <View style={st.row}>
        <T tone="muted">
          {new Date().getHours() < 12 ? "Good morning" : "Welcome back"}
        </T>
        <B label="Settings" run={() => open("Settings")} />
      </View>
      {p && !p.archived ? (
        <Card>
          <T tone="accent" kind="label">
            ACTIVE PROJECT
          </T>
          <T kind="head">{p.name}</T>
          <T tone="muted">
            {p.sessions.length} conversations · {pending.length} pending
          </T>
          <B primary label="Continue conversation" run={go} />
          <View style={st.row}>
            <B label="Review memory" run={() => router.navigate("/memory")} />
            <B label="Manage" run={() => open("Manage")} />
          </View>
          {p.memories
            .filter(
              (m) =>
                m.status === "confirmed" ||
                (m.category === "open question" && pending.includes(m)),
            )
            .slice(-3)
            .reverse()
            .map((m) => (
              <T key={m.id}>
                {m.subject} · {m.value}
              </T>
            ))}
        </Card>
      ) : (
        <Card>
          <T kind="head">Research across sessions</T>
          <T>
            Start a project or explore eight synthetic conversations and the
            evidence behind a revised decision.
          </T>
        </Card>
      )}
      <B label="Create project" primary run={() => open("Create project")} />
      <T kind="head">Workspaces</T>
      {w.projects.map((item) => (
        <Card key={item.id}>
          <T>{item.name}</T>
          <T kind="label" tone="muted">
            {item.demo ? "Synthetic · " : ""}
            {item.archived ? "Archived" : "Active"}
          </T>
          <B
            label={item.archived ? "Manage archive" : "Open workspace"}
            run={() => {
              w.select(item.id);
              if (item.archived) open("Manage");
              else go();
            }}
          />
        </Card>
      ))}
      <B
        label="Load synthetic demo"
        disabled={w.busy}
        run={async () => {
          if (await w.write("/demo", {}, "POST", true)) go();
        }}
      />
      <B label="Evaluation" run={() => open("Evaluation")} />
      {!!modal && (
        <Sheet title={modal} close={() => show("")}>
          {["Rename", "Create project"].includes(modal) && (
            <>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <Field
                    placeholder="Project name"
                    value={field.value}
                    onChangeText={field.onChange}
                    maxLength={90}
                  />
                )}
              />
              <B label="Save project" primary run={submit} disabled={w.busy} />
            </>
          )}
          {modal === "Manage" && p && (
            <>
              <T>{p.name}</T>
              <B label="Rename" run={() => open("Rename")} />
              <B
                label={p.archived ? "Restore" : "Archive"}
                run={async () => {
                  if (await w.write("", { archived: !p.archived }, "PATCH"))
                    show("");
                }}
              />
              {p.demo && !p.archived && (
                <B label="Reset demo" run={() => open("Reset demo")} />
              )}
              <B
                label="Delete project"
                danger
                run={() => open("Delete project")}
              />
            </>
          )}
          {["Delete project", "Reset demo"].includes(modal) && p && (
            <>
              <T>
                All changes in {p.name} will be lost. This cannot be undone.
              </T>
              <B
                danger
                label="Confirm"
                run={async () => {
                  if (
                    await (modal === "Reset demo"
                      ? w.write("/reset")
                      : w.write("?revision=" + p.revision, {}, "DELETE"))
                  )
                    show("");
                }}
              />
            </>
          )}
          {modal === "Settings" && (
            <>
              <T>API · {health.data?.auth || "unavailable"}</T>
              <T>
                Offline mode uses local templates. Live mode sends messages and
                context to OpenAI.
              </T>
              <B
                label={live ? "Use offline templates" : "Enable live AI"}
                disabled={!health.data?.live && !live}
                run={() => useSelection.setState({ live: !live })}
              />
              {health.data?.auth === "supabase" && (
                <>
                  <Field
                    secureTextEntry
                    value={token}
                    onChangeText={change}
                    placeholder="Supabase user access token"
                  />
                  <B
                    label="Set session"
                    run={async () => {
                      try {
                        await setToken(token);
                        change("");
                        w.select("");
                        cache.clear();
                        show("");
                        w.refresh();
                      } catch (e) {
                        setError(String(e));
                      }
                    }}
                  />
                </>
              )}
              <B label="Refresh data" run={w.refresh} />
            </>
          )}
          {modal === "Evaluation" && (
            <>
              <T>
                Offline synthetic retrieval · 50 questions. No model scores.
              </T>
              {evaluation.data?.map((row) => (
                <Card key={row.variant}>
                  <T>
                    {
                      (
                        {
                          A: "A · Recent history",
                          B: "B · Flat TF-IDF",
                          C: "C · No confirmation gate",
                          D: "D · Cortex",
                        } as Record<string, string>
                      )[row.variant]
                    }
                  </T>
                  <T>
                    Precision {row.precision.toFixed(2)} · Recall{" "}
                    {row.recall.toFixed(2)}
                  </T>
                </Card>
              ))}
              {evaluation.error && <T>{evaluation.error.message}</T>}
            </>
          )}
          {!!(error || w.error) && <T tone="danger">{error || w.error}</T>}
        </Sheet>
      )}
    </Screen>
  );
}
