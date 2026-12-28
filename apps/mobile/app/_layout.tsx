import { Tabs } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { House, MessagesSquare, Layers, BookOpen } from "lucide-react-native";
import { useColors, B, T, Field, st, Card } from "../ui";
import { useState } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { pair, phoneHost } from "../session";
import { StatusBar } from "expo-status-bar";
const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15000 } },
});
export default function Root() {
  const c = useColors();
  const [ready, setReady] = useState(!phoneHost);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!ready)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={st.page}
        >
          <T kind="title">Cortex</T>
          <Card>
            <T kind="head">Connect to your Mac</T>
            <T>
              Enter the 8-digit code shown with the QR code. Keep both devices
              on the same trusted Wi-Fi.
            </T>
            <Field
              placeholder="Pairing code"
              autoFocus
              keyboardType="number-pad"
              secureTextEntry
              maxLength={8}
              value={code}
              onChangeText={setCode}
            />
            <B
              primary
              disabled={busy || !/^\d{8}$/.test(code)}
              label={busy ? "Connecting…" : "Connect"}
              run={async () => {
                setBusy(true);
                setError("");
                try {
                  await pair(code);
                  setCode("");
                  setReady(true);
                } catch (e) {
                  setError(
                    e instanceof Error && e.message.includes("pairing code")
                      ? e.message
                      : "Cannot reach your Mac. Check Wi-Fi and Local Network access.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
            {!!error && <T tone="danger">{error}</T>}
            <T kind="label" tone="muted">
              Local API · {phoneHost}
            </T>
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={client}>
        <StatusBar style="auto" />
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: c.accent,
            tabBarInactiveTintColor: c.muted,
            tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
            tabBarHideOnKeyboard: true,
          }}
        >
          {(
            [
              ["index", "Home", House],
              ["chat", "Chat", MessagesSquare],
              ["memory", "Memory", Layers],
              ["library", "Library", BookOpen],
            ] as const
          ).map(([name, title, Icon]) => (
            <Tabs.Screen
              key={name}
              name={name}
              options={{
                title,
                tabBarIcon: ({ color, size }) => (
                  <Icon size={size} color={color} />
                ),
              }}
            />
          ))}
        </Tabs>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
