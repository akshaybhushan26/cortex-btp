import { Platform, StyleSheet, useColorScheme } from "react-native";
import { create } from "zustand";
import { readPref, savePref } from "./preferences";

const light = {
  bg: "#F8F8F6",
  card: "#FFFFFF",
  surface: "#F0F1EE",
  text: "#191B1A",
  muted: "#5D6561",
  faint: "#69716D",
  accent: "#286455",
  pressed: "#1D4D41",
  soft: "#E4EFEA",
  line: "#E5E7E3",
  on: "#fff",
  pending: "#875212",
  danger: "#A53D38",
  uncertain: "#715196",
  bar: "#757F79",
  dark: false,
};
const dark = {
  bg: "#111413",
  card: "#191D1B",
  surface: "#222725",
  text: "#F2F4F1",
  muted: "#ABB3AE",
  faint: "#9AA49F",
  accent: "#8CCBB4",
  pressed: "#73B49D",
  soft: "#203A31",
  line: "#303632",
  on: "#10251E",
  pending: "#EEC17B",
  danger: "#FF9B91",
  uncertain: "#CEAFE9",
  bar: "#87918B",
  dark: true,
};
export const usePrefs = create(() => ({
  appearance: readPref("appearance") || "System",
  haptic: readPref("haptic") !== "off",
}));
export function appearance(choice: string) {
  savePref("appearance", choice);
  usePrefs.setState({ appearance: choice });
}
export function vibration(on: boolean) {
  savePref("haptic", on ? "on" : "off");
  usePrefs.setState({ haptic: on });
}
export function useColors() {
  const device = useColorScheme(),
    choice = usePrefs((x) => x.appearance);
  return (choice === "System" ? device === "dark" : choice === "Dark")
    ? dark
    : light;
}
export const space = [4, 8, 12, 16, 20, 24, 32, 40, 48] as const;
export const radii = { control: 11, input: 16, card: 20, sheet: 28 };
export const motion = { tap: 100, fast: 180, sheet: 290 };
export const icons = { small: 16, regular: 21, tab: 23 };
const serif = Platform.select({
  ios: "Georgia",
  android: "serif",
  default: "Georgia, serif",
});
export const mono = Platform.select({ ios: "Menlo", default: "monospace" });
export const type = StyleSheet.create({
  word: { fontFamily: serif, fontSize: 25, letterSpacing: -1 },
  hero: {
    fontFamily: serif,
    fontSize: 35,
    lineHeight: 41,
    letterSpacing: -1.15,
  },
  feature: {
    fontFamily: serif,
    fontSize: 27,
    lineHeight: 33,
    letterSpacing: -0.65,
  },
  title: { fontSize: 30, lineHeight: 37, fontWeight: "600", letterSpacing: -1 },
  head: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "600",
    letterSpacing: -0.45,
  },
  body: { fontSize: 16, lineHeight: 23 },
  chat: { fontSize: 17, lineHeight: 26 },
  strong: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  sub: { fontSize: 14, lineHeight: 20 },
  meta: { fontSize: 12, lineHeight: 17 },
  label: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    letterSpacing: 1.15,
    textTransform: "uppercase",
  },
  num: { fontFamily: mono, fontSize: 14, lineHeight: 20 },
});
export const st = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 12 },
  group: { gap: 4 },
  frame: { flex: 1, width: "100%", maxWidth: 720, alignSelf: "center" },
  page: {
    paddingHorizontal: space[4],
    paddingTop: 12,
    paddingBottom: 40,
    gap: 20,
  },
  panel: { padding: 20, borderRadius: radii.card, gap: 12 },
  touch: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.control,
    flexDirection: "row",
    gap: 8,
  },
  field: {
    minHeight: 48,
    fontSize: 16,
    borderRadius: radii.input,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  line: { height: StyleSheet.hairlineWidth },
  block: { paddingVertical: 16, gap: 8 },
});
