import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  useColorScheme,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ActivityIndicator,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import { router } from "expo-router";
import { useWorkspace } from "./session";
export const palette = (dark: boolean) =>
  dark
    ? {
        bg: "#141c1c",
        card: "#202b2b",
        text: "#f6f5ee",
        muted: "#aec3be",
        line: "#354342",
        accent: "#90d6c6",
        on: "#102823",
        soft: "#243d3a",
        danger: "#ffac99",
      }
    : {
        bg: "#f7f7f2",
        card: "#ffffff",
        text: "#192a29",
        muted: "#506763",
        line: "#dbe1dd",
        accent: "#126456",
        on: "#ffffff",
        soft: "#e1efea",
        danger: "#a0392e",
      };
export const useColors = () => palette(useColorScheme() === "dark");
export const st = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  stack: { gap: 12 },
  page: {
    width: "100%",
    maxWidth: 740,
    alignSelf: "center",
    padding: 18,
    gap: 15,
    paddingBottom: 36,
  },
  card: { padding: 16, gap: 10, borderRadius: 16, borderWidth: 1 },
  button: {
    minHeight: 42,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  input: {
    borderRadius: 11,
    padding: 13,
    fontSize: 16,
    borderWidth: 1,
    minHeight: 46,
  },
  title: { fontSize: 31, fontWeight: "700", letterSpacing: -1 },
  head: { fontSize: 19, fontWeight: "600" },
  label: { fontSize: 14, lineHeight: 20 },
  body: { fontSize: 16, lineHeight: 23 },
});
export function T({
  children,
  kind = "body",
  tone = "text",
}: {
  children: ReactNode;
  kind?: "title" | "head" | "label" | "body";
  tone?: "muted" | "text" | "accent" | "danger";
}) {
  const c = useColors();
  return (
    <Text selectable style={[st[kind], { color: c[tone] }]}>
      {children}
    </Text>
  );
}
export function B({
  label,
  run,
  primary,
  danger,
  disabled,
}: {
  label: string;
  run: () => unknown;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        if (Platform.OS === "ios") void Haptics.selectionAsync();
        run();
      }}
      style={({ pressed }) => [
        st.button,
        {
          backgroundColor: primary ? c.accent : c.soft,
          opacity: pressed || disabled ? 0.52 : 1,
        },
      ]}
    >
      <Text
        style={{
          fontWeight: "600",
          color: danger ? c.danger : primary ? c.on : c.accent,
          fontSize: 15,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Field(props: TextInputProps) {
  const c = useColors();
  return (
    <TextInput
      placeholderTextColor={c.muted}
      accessibilityLabel={props.placeholder}
      {...props}
      style={[
        st.input,
        { color: c.text, backgroundColor: c.card, borderColor: c.line },
        props.style,
      ]}
    />
  );
}
export function Card({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[st.card, { backgroundColor: c.card, borderColor: c.line }]}>
      {children}
    </View>
  );
}
export function Sheet({
  children,
  close,
  title,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
}) {
  const c = useColors();
  return (
    <Modal transparent visible animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        style={{
          flex: 1,
          backgroundColor: "#0006",
          justifyContent: "flex-end",
        }}
        behavior="padding"
      >
        <View
          style={{
            backgroundColor: c.bg,
            maxHeight: "90%",
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={st.page}
          >
            <View style={st.row}>
              <T kind="head">{title}</T>
              <B label="Done" run={close} />
            </View>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Screen({
  w,
  title,
  children,
  home = false,
}: {
  w: ReturnType<typeof useWorkspace>;
  title: string;
  children: ReactNode;
  home?: boolean;
}) {
  const c = useColors();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.bg }}
      edges={["top", "left", "right"]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={st.page}
        >
          <T kind="title">{title}</T>
          {w.loading && <ActivityIndicator />}
          {w.error && (
            <Card>
              <T tone="danger">{w.error}</T>
              <B label="Refresh" run={w.refresh} />
            </Card>
          )}
          {!home && (
            <B
              label={w.p?.name || "Choose a project"}
              run={() => router.navigate("/")}
            />
          )}
          {w.p?.demo && (
            <T kind="label" tone="accent">
              Synthetic demonstration · {w.p.sessions.length} sessions
            </T>
          )}
          {home || (w.p && !w.p.archived) ? (
            children
          ) : (
            <T>Open or restore a project on Home.</T>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
