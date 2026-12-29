import { useState } from "react";
import { View, Switch } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Animated, {
  useReducedMotion,
  LinearTransition,
  StretchInX,
} from "react-native-reanimated";
import {
  Check,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  BarChart3,
  RotateCw,
  Folder,
  FlaskConical,
  Wifi,
  WifiOff,
} from "lucide-react-native";
import {
  api,
  base,
  connection,
  phoneHost,
  setToken,
  useSelection,
} from "./session";
import {
  T,
  B,
  Card,
  Row,
  Rule,
  st,
  Tap,
  Segments,
  Field,
  ErrorBox,
  Mark,
  Enter,
  useColors,
  cap,
  type Workspace,
  type Run,
} from "./ui";
import { appearance, motion, usePrefs, vibration } from "./theme";
import records from "../../evaluation/results/records.json";
import summary from "../../evaluation/results/summary.json";

export function Settings({
  health,
  w,
  open,
  demo,
}: {
  health?: { auth: string; live: boolean };
  w: Workspace;
  open: (name: string) => void;
  demo: Run;
}) {
  const c = useColors(),
    prefs = usePrefs(),
    { live, liveFailed } = useSelection();
  const cache = useQueryClient(),
    [token, change] = useState(""),
    [error, warn] = useState("");
  return (
    <>
      <T kind="label" tone="muted">
        Appearance
      </T>
      <Segments
        values={["System", "Light", "Dark"]}
        value={prefs.appearance}
        choose={appearance}
      />
      <Card>
        <View style={st.between}>
          <T>Haptic feedback</T>
          <Switch
            accessibilityLabel="Haptic feedback"
            trackColor={{ true: c.accent }}
            value={prefs.haptic}
            onValueChange={vibration}
          />
        </View>
        {w.p && (
          <>
            <Rule />
            <Row
              title="Manage workspace"
              sub={w.p.name}
              icon={Folder}
              run={() => open("Manage")}
            />
          </>
        )}
      </Card>
      <T kind="label" tone="muted">
        Connection
      </T>
      <Card>
        <View style={st.row}>
          {health ? (
            <Wifi color={c.accent} size={18} />
          ) : (
            <WifiOff size={18} color={c.pending} />
          )}
          <T kind="strong">
            {health
              ? phoneHost
                ? "Connected to Mac"
                : health.auth === "local"
                  ? "Local API connected"
                  : "Supabase API"
              : "Server unavailable"}
          </T>
        </View>
        <T kind="sub" tone="muted" selectable>
          {base}
        </T>
        <Rule />
        <T kind="strong">{connection(health, live, liveFailed)}</T>
        <T kind="sub" tone="muted">
          {health?.live
            ? "Live AI sends eligible messages and project context to OpenAI. Explicit decisions still use templates."
            : phoneHost
              ? "For live AI, configure the Mac API key and restart with npm run phone:live."
              : "Local rules answer from saved project evidence. Live AI requires provider configuration."}
        </T>
        {(health?.live || live) && (
          <B
            label={live ? "Use offline templates" : "Enable live AI"}
            run={() =>
              useSelection.setState({ live: !live, liveFailed: false })
            }
          />
        )}
        {health?.auth === "supabase" && (
          <>
            <Field
              secureTextEntry
              value={token}
              onChangeText={change}
              autoCapitalize="none"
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
                  open("");
                  w.refresh();
                } catch {
                  warn(
                    "Check the API address and session token. HTTPS is required.",
                  );
                }
              }}
            />
            <ErrorBox error={error} />
          </>
        )}
        <B label="Refresh data" icon={RotateCw} run={w.refresh} />
      </Card>
      <T kind="label" tone="muted">
        Demonstration
      </T>
      <View>
        <Row icon={FlaskConical} title="Load synthetic demo" run={demo} />
        {w.p?.demo && !w.p.archived && (
          <Row
            icon={RotateCw}
            title="Reset demo"
            run={() => open("Reset demo")}
          />
        )}
        <Rule />
        <Row
          icon={BarChart3}
          title="Memory evaluation"
          run={() => open("Memory evaluation")}
        />
      </View>
      <Rule />
      <View style={st.row}>
        <Mark />
        <T kind="word">Cortex</T>
      </View>
      <T kind="sub" tone="muted">
        Persistent AI Research Assistant · Delhi Technological University ·
        Group 37
      </T>
    </>
  );
}
const names: Record<string, string> = {
  A: "Recent history",
  B: "Flat TF-IDF retrieval",
  C: "Hierarchy accepting proposals",
  D: "Confirmation-aware Cortex",
};
const metrics = [
  ["Reader accuracy", "correct"],
  ["Evidence precision", "precision"],
  ["Evidence recall", "recall"],
  ["Mean context tokens", "context_tokens"],
] as const;
type Result = (typeof summary)[number];
function Chart({ rows, index }: { rows: Result[]; index: number }) {
  const c = useColors(),
    reduce = useReducedMotion();
  const [title, key] = metrics[index],
    max = index === 3 ? Math.max(...rows.map((x) => x[key]), 1) : 1;
  return (
    <View style={{ gap: 14 }}>
      <T kind="head">{title}</T>
      {rows.map((r) => {
        const n = r[key],
          label =
            index === 0
              ? (100 * n).toFixed(0) + "%"
              : n.toFixed(index === 3 ? 2 : 3),
          d = r.variant === "D";
        return (
          <View
            key={r.variant}
            accessible
            accessibilityLabel={names[r.variant] + " " + title + " " + label}
            style={{ gap: 6 }}
          >
            <View style={st.between}>
              <T
                kind="sub"
                tone={d ? "accent" : "text"}
                style={{ fontWeight: d ? "600" : "400" }}
              >
                {r.variant} {names[r.variant]}
              </T>
              <T kind="num" tone={d ? "accent" : "text"}>
                {label}
              </T>
            </View>
            <View
              style={{
                backgroundColor: c.line,
                height: 7,
                borderRadius: 4,
                overflow: "hidden",
              }}
            >
              <Animated.View
                entering={
                  reduce ? undefined : StretchInX.duration(motion.sheet)
                }
                style={{
                  height: 7,
                  borderRadius: 4,
                  width: (Math.min(n / max, 1) * 100 + "%") as `${number}%`,
                  backgroundColor: d ? c.accent : c.bar,
                }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}
export function Evaluation() {
  const c = useColors(),
    reduce = useReducedMotion();
  const query = useQuery({
    queryKey: ["evaluation"],
    queryFn: () => api<Result[]>("/evaluation"),
  });
  const [method, show] = useState(false),
    [selected, choose] = useState(""),
    [example, pick] = useState(0);
  const rows = query.data || summary;
  const matches =
    summary.length === rows.length &&
    rows.every((r) =>
      metrics.every(
        ([, k]) => summary.find((s) => s.variant === r.variant)?.[k] === r[k],
      ),
    );
  const questions = new Set(records.map((r) => r.project + "|" + r.group)).size;
  const b = rows.find((r) => r.variant === "B"),
    d = rows.find((r) => r.variant === "D");
  const samples = records.filter((r) => r.variant === selected),
    result = samples[example];
  return (
    <>
      <T tone="muted">
        Compare retrieval strategies across controlled experiments.
      </T>
      <View style={st.wrap}>
        <T kind="label" tone="accent">
          Offline · Synthetic
        </T>
        <T kind="sub" tone="muted">
          Deterministic reader
        </T>
      </View>
      {query.error && (
        <T kind="sub" tone="pending">
          Showing the bundled benchmark. The API is unavailable.
        </T>
      )}
      {matches && (
        <View style={[st.between, { paddingVertical: 8 }]}>
          {[
            [questions, "Questions"],
            [rows.length, "Variants"],
            [records.length, "Outcomes"],
          ].map(([v, k]) => (
            <View key={k} style={st.group}>
              <T kind="num" style={{ fontSize: 23, lineHeight: 28 }}>
                {v}
              </T>
              <T kind="meta" tone="muted">
                {k}
              </T>
            </View>
          ))}
        </View>
      )}
      <Rule />
      <Chart rows={rows} index={0} />
      {b &&
        d &&
        b.correct === d.correct &&
        b.context_tokens > d.context_tokens && (
          <Card soft>
            <T tone="accent">
              Cortex matched flat retrieval accuracy with{" "}
              {((1 - d.context_tokens / b.context_tokens) * 100).toFixed(1)}%
              fewer retrieved context tokens on this dataset.
            </T>
          </Card>
        )}
      <T kind="sub" tone="muted">
        These scores measure a rule-based reader on synthetic questions. They do
        not measure live AI quality.
      </T>
      {[1, 2, 3].map((i) => (
        <View style={{ gap: 20 }} key={i}>
          <Rule />
          <Chart rows={rows} index={i} />
        </View>
      ))}
      <Tap label="Methodology" run={() => show(!method)}>
        <View style={st.between}>
          <T kind="head">Methodology</T>
          {method ? (
            <ChevronUp color={c.text} />
          ) : (
            <ChevronDown color={c.text} />
          )}
        </View>
      </Tap>
      {method && (
        <Enter>
          <T>
            All strategies receive the same conversation prefixes and questions.
            Each retrieves up to three messages within 256 UTF-8 bytes. The same
            deterministic reader processes the selected messages in
            chronological order.
          </T>
          <T kind="sub" tone="muted">
            Precision excludes empty returns. Recall excludes questions without
            labeled sources. Tokens cover retrieved text only, using
            cl100k_base. Shared vocabulary and short templates limit
            generalization.
          </T>
        </Enter>
      )}
      <Animated.View
        layout={reduce ? undefined : LinearTransition.duration(motion.fast)}
      >
        <T kind="head">Inspect a strategy</T>
        {rows.map((r) => (
          <View key={r.variant}>
            <Row
              title={r.variant + " · " + names[r.variant]}
              run={() => {
                choose(selected === r.variant ? "" : r.variant);
                pick(0);
              }}
              tail={
                selected === r.variant ? (
                  <Check color={c.accent} />
                ) : (
                  <ChevronRight color={c.muted} />
                )
              }
            />
            {selected === r.variant && (
              <Card>
                {(
                  [
                    "recall",
                    "update",
                    "tentative",
                    "history",
                    "unknown",
                  ] as const
                ).map((g) => (
                  <View style={st.between} key={g}>
                    <T kind="sub">{cap(g)}</T>
                    <T kind="num">
                      {(
                        100 * Number(r[("accuracy_" + g) as keyof Result])
                      ).toFixed(0)}
                      %
                    </T>
                  </View>
                ))}
                {matches && result && (
                  <>
                    <Rule />
                    <T kind="label" tone="muted">
                      Recorded outcome {example + 1} / {samples.length}
                    </T>
                    <T kind="strong">{result.project}</T>
                    <T>
                      {cap(result.group)} ·{" "}
                      {result.correct ? "Correct" : "Incorrect"}
                    </T>
                    <T>Reader answer · {result.answer || "Abstained"}</T>
                    <T kind="sub" tone="muted">
                      {result.context_tokens} context tokens ·{" "}
                      {result.sources.length} sources
                    </T>
                    <View style={st.between}>
                      <B
                        disabled={!example}
                        label="Previous"
                        run={() => pick(example - 1)}
                      />
                      <B
                        label="Next"
                        disabled={example === samples.length - 1}
                        run={() => pick(example + 1)}
                      />
                    </View>
                  </>
                )}
              </Card>
            )}
            <Rule />
          </View>
        ))}
      </Animated.View>
    </>
  );
}
