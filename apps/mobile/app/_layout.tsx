import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tabs } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  House,
  MessageCircle,
  Layers,
  BookOpen,
  CheckCircle2,
  ArrowRight,
} from "lucide-react-native";
import { useState } from "react";
import { View, ScrollView } from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  B,
  T,
  Field,
  Frame,
  Mark,
  st,
  useColors,
  haptic,
  ErrorBox,
} from "../ui";
import { pair, phoneHost, usePairing } from "../session";
import { icons } from "../theme";
import { useReducedMotion } from "react-native-reanimated";
const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15000 } },
});
function Pairing() {
  const [code, setCode] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [success, finish] = useState(false);
  async function connect() {
    if (code.length !== 8 || busy) return;
    wait(true);
    warn("");
    try {
      await pair(code);
      client.clear();
      setCode("");
      finish(true);
      haptic(true);
      setTimeout(() => usePairing.setState({ ready: true }), 500);
    } catch (e) {
      warn(
        String(e).includes("pairing code")
          ? "That code didn’t match. Check the latest code on your Mac."
          : "Cannot reach your Mac. Check Wi-Fi and allow Expo Go access to your local network.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <Frame>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[st.page, { paddingTop: 40 }]}
      >
        <View style={st.row}>
          <Mark />
          <T kind="word">Cortex</T>
        </View>
        <View style={{ gap: 12, marginTop: 32 }}>
          <T kind="hero">{success ? "Connected." : "Pair with your Mac"}</T>
          <T tone="muted">
            Keep both devices on the same Wi-Fi. Enter the eight digits beneath
            the QR code on your Mac.
          </T>
        </View>
        <Field
          placeholder="Pairing code"
          autoFocus
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
          textContentType="oneTimeCode"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, ""))}
          onSubmitEditing={connect}
          style={{
            fontSize: 21,
            letterSpacing: 4,
            textAlign: "center",
            minHeight: 60,
          }}
        />
        <ErrorBox error={error} />
        <B
          primary
          icon={success ? CheckCircle2 : ArrowRight}
          label={success ? "Connected" : error ? "Retry connection" : "Connect"}
          busy={busy}
          disabled={success || busy || code.length !== 8}
          run={connect}
        />
        <T kind="sub" tone="muted">
          Mac · {phoneHost} / Trusted Wi-Fi only
        </T>
      </ScrollView>
    </Frame>
  );
}
export default function Root() {
  const { bottom } = useSafeAreaInsets();
  const c = useColors(),
    ready = usePairing((s) => s.ready),
    reduce = useReducedMotion();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={client}>
        <StatusBar style={c.dark ? "light" : "dark"} />
        {!ready ? (
          <Pairing />
        ) : (
          <Tabs
            screenListeners={{ tabPress: () => haptic() }}
            screenOptions={{
              headerShown: false,
              animation: reduce ? "none" : "fade",
              tabBarActiveTintColor: c.accent,
              tabBarInactiveTintColor: c.muted,
              tabBarStyle: {
                height: 62 + bottom,
                paddingBottom: bottom + 6,
                paddingTop: 4,
                backgroundColor: c.card,
                borderTopColor: c.line,
                elevation: 0,
              },
              tabBarLabelStyle: { fontSize: 12, fontWeight: "500" },
              tabBarHideOnKeyboard: true,
              sceneStyle: { backgroundColor: c.bg },
            }}
          >
            {(
              [
                ["index", "Home", House],
                ["chat", "Chat", MessageCircle],
                ["memory", "Memory", Layers],
                ["library", "Library", BookOpen],
              ] as const
            ).map(([name, title, Icon]) => (
              <Tabs.Screen
                key={name}
                name={name}
                options={{
                  title,
                  tabBarIcon: ({ color, focused }) => (
                    <View
                      style={{
                        backgroundColor: focused ? c.soft : "transparent",
                        borderRadius: 14,
                        paddingHorizontal: 10,
                        paddingVertical: 3,
                      }}
                    >
                      <Icon
                        size={icons.tab}
                        color={color}
                        strokeWidth={focused ? 2 : 1.65}
                      />
                    </View>
                  ),
                }}
              />
            ))}
          </Tabs>
        )}
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
