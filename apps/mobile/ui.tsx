import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ActivityIndicator,
  StyleSheet,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Svg, { Path, Circle } from "react-native-svg";
import {
  ChevronRight,
  ChevronDown,
  Search,
  X,
  Folder,
  Check,
  AlertCircle,
  type LucideIcon,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeIn,
  FadeInDown,
  useReducedMotion,
} from "react-native-reanimated";
import { useState, type ReactNode } from "react";
import { router } from "expo-router";
import { useSelection, type Memory, type useWorkspace } from "./session";
import { icons, motion, radii, st, type, useColors, usePrefs } from "./theme";
export { st, useColors };
export type Workspace = ReturnType<typeof useWorkspace>;
export type Run = () => unknown;
export function haptic(success = false) {
  if (Platform.OS === "web" || !usePrefs.getState().haptic) return;
  void (
    success
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.selectionAsync()
  ).catch(() => {});
}
export function Mark({ size = 30, color }: { size?: number; color?: string }) {
  const c = useColors(),
    ink = color || c.accent;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        d="M37 9A20 20 0 1 0 37 39M32 15A12.5 12.5 0 1 0 32 33M18 24h17"
        fill="none"
        stroke={ink}
        strokeWidth={3.7}
        strokeLinecap="round"
      />
      <Circle cx={38} cy={24} r={4.6} fill={ink} />
    </Svg>
  );
}
type Tone =
  | "text"
  | "muted"
  | "accent"
  | "faint"
  | "danger"
  | "pending"
  | "on"
  | "uncertain";
export function T({
  children,
  kind = "body",
  tone = "text",
  style,
  lines,
  selectable = false,
}: {
  children: ReactNode;
  kind?: keyof typeof type;
  tone?: Tone;
  style?: StyleProp<TextStyle>;
  lines?: number;
  selectable?: boolean;
}) {
  const c = useColors();
  return (
    <Text
      accessibilityRole={
        ["hero", "title", "head"].includes(kind) ? "header" : undefined
      }
      selectable={selectable}
      numberOfLines={lines}
      style={[type[kind], { color: c[tone], flexShrink: 1 }, style]}
    >
      {children}
    </Text>
  );
}
export function Tap({
  children,
  label,
  run,
  disabled,
  style,
  selected,
}: {
  children: ReactNode;
  label: string;
  run: Run;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={() => {
        haptic();
        run();
      }}
      style={({ pressed }) => [
        { minHeight: 44, minWidth: 44, justifyContent: "center" },
        style,
        { opacity: disabled ? 0.48 : pressed ? 0.65 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}
type ButtonProps = {
  label: string;
  run: Run;
  icon?: LucideIcon;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  busy?: boolean;
  plain?: boolean;
};
export function B({
  label,
  run,
  icon: Icon,
  primary,
  danger,
  disabled,
  busy,
  plain,
}: ButtonProps) {
  const c = useColors(),
    fg = danger ? c.danger : primary ? c.on : c.accent;
  return (
    <Tap
      label={label}
      run={run}
      disabled={disabled || busy}
      style={[
        st.touch,
        {
          paddingHorizontal: plain ? 4 : 16,
          paddingVertical: 10,
          backgroundColor: primary ? c.accent : plain ? "transparent" : c.soft,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        Icon && <Icon size={18} color={fg} />
      )}
      <Text
        style={{
          color: fg,
          fontSize: 15,
          fontWeight: "600",
          flexShrink: 1,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Tap>
  );
}
export function IconButton({
  icon: Icon,
  label,
  run,
  disabled,
  primary,
  active,
}: {
  icon: LucideIcon;
  label: string;
  run: Run;
  disabled?: boolean;
  primary?: boolean;
  active?: boolean;
}) {
  const c = useColors();
  return (
    <Tap
      label={label}
      run={run}
      disabled={disabled}
      style={[
        st.touch,
        {
          borderRadius: 24,
          backgroundColor: primary ? c.accent : active ? c.soft : "transparent",
        },
      ]}
    >
      <Icon
        color={primary ? c.on : active ? c.accent : c.text}
        size={icons.regular}
        strokeWidth={1.8}
      />
    </Tap>
  );
}
export function Field(props: TextInputProps) {
  const c = useColors(),
    [focused, focus] = useState(false);
  return (
    <TextInput
      accessibilityLabel={props.placeholder}
      placeholderTextColor={c.faint}
      selectionColor={c.accent}
      {...props}
      onFocus={(e) => {
        focus(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        focus(false);
        props.onBlur?.(e);
      }}
      style={[
        st.field,
        {
          color: c.text,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: focused ? c.accent : "transparent",
        },
        props.style,
      ]}
    />
  );
}
export function SearchField({
  value,
  change,
  hint,
}: {
  value: string;
  change: (s: string) => void;
  hint: string;
}) {
  const c = useColors();
  return (
    <View
      style={[
        st.row,
        {
          backgroundColor: c.surface,
          borderRadius: radii.input,
          paddingLeft: 14,
          flex: 1,
        },
      ]}
    >
      <Search color={c.muted} size={18} />
      <TextInput
        value={value}
        accessibilityLabel={hint}
        placeholder={hint}
        placeholderTextColor={c.muted}
        onChangeText={change}
        style={{ flex: 1, fontSize: 16, color: c.text, minHeight: 46 }}
      />
      {!!value && (
        <IconButton icon={X} label="Clear search" run={() => change("")} />
      )}
    </View>
  );
}
export function Card({
  children,
  soft = false,
}: {
  children: ReactNode;
  soft?: boolean;
}) {
  const c = useColors();
  return (
    <View style={[st.panel, { backgroundColor: soft ? c.soft : c.card }]}>
      {children}
    </View>
  );
}
export function Rule() {
  const c = useColors();
  return <View style={[st.line, { backgroundColor: c.line }]} />;
}
export function Row({
  icon: Icon,
  title,
  sub,
  run,
  danger = false,
  tail,
}: {
  icon?: LucideIcon;
  title: string;
  sub?: string;
  run: Run;
  danger?: boolean;
  tail?: ReactNode;
}) {
  const c = useColors();
  return (
    <Tap label={title} run={run} style={{ paddingVertical: 12 }}>
      <View style={[st.row, { gap: 12 }]}>
        {Icon && (
          <Icon
            size={20}
            strokeWidth={1.7}
            color={danger ? c.danger : c.accent}
          />
        )}
        <View style={[st.flex, st.group]}>
          <T tone={danger ? "danger" : "text"}>{title}</T>
          {!!sub && (
            <T kind="sub" tone="muted" lines={2}>
              {sub}
            </T>
          )}
        </View>
        {tail || <ChevronRight size={17} color={c.faint} />}
      </View>
    </Tap>
  );
}
export function Enter({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <Animated.View entering={reduce ? undefined : FadeIn.duration(motion.fast)}>
      {children}
    </Animated.View>
  );
}
export function Sheet({
  children,
  title,
  close,
  full = false,
}: {
  children: ReactNode;
  title: string;
  close: Run;
  full?: boolean;
}) {
  const c = useColors(),
    insets = useSafeAreaInsets(),
    reduce = useReducedMotion();
  return (
    <Modal
      transparent
      visible
      onRequestClose={() => {
        close();
      }}
      animationType={reduce ? "none" : "fade"}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          paddingTop: Math.max(insets.top, 24),
          backgroundColor: "#08161166",
        }}
      >
        <Pressable
          accessibilityLabel="Close sheet"
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          entering={reduce ? undefined : FadeInDown.duration(motion.sheet)}
          style={{
            maxHeight: "100%",
            height: full ? "100%" : undefined,
            backgroundColor: c.bg,
            borderTopLeftRadius: radii.sheet,
            borderTopRightRadius: radii.sheet,
            alignSelf: "center",
            width: "100%",
            maxWidth: 720,
            paddingBottom: insets.bottom,
          }}
        >
          <View
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              alignSelf: "center",
              marginTop: 10,
              backgroundColor: c.line,
            }}
          />
          <View
            style={[st.between, { paddingHorizontal: 20, paddingVertical: 8 }]}
          >
            <T kind="head">{title}</T>
            <B plain label="Done" run={close} />
          </View>
          <ScrollView
            key={title}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={[st.page, { paddingTop: 4, gap: 16 }]}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Segments({
  values,
  value,
  choose,
}: {
  values: string[];
  value: string;
  choose: (v: string) => void;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        borderRadius: 14,
        backgroundColor: c.surface,
        padding: 3,
      }}
    >
      {values.map((v) => (
        <Tap
          key={v}
          run={() => choose(v)}
          label={v}
          selected={value === v}
          style={{
            flex: 1,
            alignItems: "center",
            borderRadius: 11,
            padding: 4,
            backgroundColor: value === v ? c.card : "transparent",
          }}
        >
          <T
            kind="sub"
            tone={value === v ? "accent" : "muted"}
            style={{ fontWeight: "600", textAlign: "center" }}
          >
            {v}
          </T>
        </Tap>
      ))}
    </View>
  );
}
export function Badge({ status }: { status: string }) {
  const c = useColors(),
    tone: Tone =
      status === "confirmed"
        ? "accent"
        : status === "uncertain"
          ? "uncertain"
          : status === "proposed"
            ? "pending"
            : status === "rejected"
              ? "danger"
              : "muted";
  return (
    <View
      style={[
        st.row,
        {
          gap: 5,
          alignSelf: "flex-start",
          paddingVertical: 4,
          paddingHorizontal: 8,
          borderRadius: 8,
          backgroundColor: c[tone] + "14",
        },
      ]}
    >
      <View
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: c[tone],
        }}
      />
      <T kind="meta" tone={tone} style={{ fontWeight: "600" }}>
        {cap(status)}
      </T>
    </View>
  );
}
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const pending = (m: Memory) =>
  ["proposed", "uncertain"].includes(m.status);
export const date = (s: string) =>
  new Date(s).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export function age(s: string) {
  const mins = Math.floor((Date.now() - Date.parse(s)) / 60000);
  return mins < 1
    ? "Just now"
    : mins < 60
      ? mins + "m ago"
      : mins < 1440
        ? Math.floor(mins / 60) + "h ago"
        : new Date(s).toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
          });
}
export function ErrorBox({ error, retry }: { error: unknown; retry?: Run }) {
  const c = useColors();
  if (!error) return null;
  const raw = String(error).replace(/^Error: /, "");
  const message = /fetch|network|timeout|abort|connection/i.test(raw)
    ? "Cortex couldn’t reach the server. Check your Wi-Fi and make sure the API is running."
    : raw.length > 220 || /TypeError|JSON|undefined|^\[/.test(raw)
      ? "Something went wrong. Refresh and try again."
      : raw;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        st.row,
        { padding: 12, backgroundColor: c.danger + "10", borderRadius: 12 },
      ]}
    >
      <AlertCircle color={c.danger} size={18} />
      <T kind="sub" tone="danger">
        {message}
      </T>
      {retry && <B label="Refresh" plain run={retry} />}
    </View>
  );
}
export function Empty({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <Enter>
      <View style={{ gap: 12, paddingVertical: 32 }}>
        <Mark size={42} />
        <T kind="feature">{title}</T>
        <T tone="muted">{detail}</T>
        {children}
      </View>
    </Enter>
  );
}
export function Selector({ w }: { w: Workspace }) {
  const [open, set] = useState(false),
    c = useColors();
  return (
    <>
      <Tap
        label="Select workspace"
        run={() => set(true)}
        style={{ flexShrink: 1, alignSelf: "flex-start" }}
      >
        <View style={st.row}>
          <Folder size={16} color={c.accent} />
          <T kind="sub" tone="accent" lines={1} style={{ fontWeight: "600" }}>
            {w.p?.name || "Choose workspace"}
          </T>
          <ChevronDown color={c.accent} size={16} />
        </View>
      </Tap>
      {open && (
        <Sheet title="Workspaces" close={() => set(false)}>
          {w.projects
            .filter((x) => !x.archived)
            .map((p) => (
              <Row
                key={p.id}
                title={p.name}
                sub={p.demo ? "Synthetic demo" : undefined}
                tail={
                  p.id === w.p?.id ? <Check color={c.accent} size={18} /> : null
                }
                run={() => {
                  set(false);
                  w.select(p.id);
                }}
              />
            ))}
          <B
            label="Manage workspaces"
            run={() => {
              set(false);
              router.navigate("/");
            }}
          />
        </Sheet>
      )}
    </>
  );
}
export function Frame({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ backgroundColor: c.bg, flex: 1 }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={st.frame}
      >
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Notice({ w, home = false }: { w: Workspace; home?: boolean }) {
  const c = useColors();
  if (w.loading)
    return (
      <Enter>
        <View style={st.stack}>
          {[0.7, 1, 0.5].map((n) => (
            <View
              key={n}
              style={{
                width: (n * 100 + "%") as `${number}%`,
                height: 18,
                backgroundColor: c.surface,
                borderRadius: 9,
              }}
            />
          ))}
          <ActivityIndicator color={c.accent} />
        </View>
      </Enter>
    );
  if (w.error) return <ErrorBox error={w.error} retry={w.refresh} />;
  if (!home && (!w.p || w.p.archived))
    return (
      <Empty
        title="Choose a workspace"
        detail="Open an active project to start your research."
      >
        <B label="Go to Home" run={() => router.navigate("/")} />
      </Empty>
    );
  return null;
}
export function Screen({ w, children }: { w: Workspace; children: ReactNode }) {
  return (
    <Frame>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={st.page}
      >
        <Notice w={w} home />
        {children}
      </ScrollView>
    </Frame>
  );
}
export function openSource(w: Workspace, id: string) {
  const s = w.p?.sessions.find((x) => x.messages.some((m) => m.id === id));
  if (s && w.p) {
    w.select(w.p.id, s.id, id);
    router.navigate("/chat");
  }
}
export function openMemory(id: string) {
  useSelection.setState({ detail: id });
  router.navigate("/memory");
}
