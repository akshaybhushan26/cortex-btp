import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetch as expoFetch } from "expo/fetch";
import { useState } from "react";

export type Message = {
  id: string;
  text: string;
  role: string;
  mode: string;
  created: string;
  sources: string[];
  changes: string[];
  memories: string[];
};
export type Memory = {
  id: string;
  category: string;
  subject: string;
  value: string;
  importance: number;
  confidence: number;
  reason: string;
  status: string;
  created: string;
  updated: string;
  sources: string[];
  effective: string | null;
  ended: string | null;
  parent: string | null;
};
export type Header = {
  id: string;
  name: string;
  demo: boolean;
  revision: number;
  archived: boolean;
};
export type Project = Header & {
  sessions: { id: string; messages: Message[] }[];
  memories: Memory[];
  notes: { created: string; id: string; text: string; source: string | null }[];
};
type Selection = {
  pid: string;
  sid: string;
  live: boolean;
  liveFailed: boolean;
  source: string;
  detail: string;
  review: boolean;
};
export const useSelection = create<Selection>(() => ({
  pid: "",
  sid: "",
  live: false,
  liveFailed: false,
  source: "",
  detail: "",
  review: false,
}));
export const phoneHost = process.env.EXPO_PUBLIC_CORTEX_PHONE;
let pairingCode = "";
export const usePairing = create(() => ({ ready: !phoneHost }));
export async function pair(code: string) {
  pairingCode = code;
  try {
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(), 8000);
    try {
      await api("/me", undefined, "GET", control.signal);
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    pairingCode = "";
    throw error;
  }
}
export const base =
  (phoneHost && "http://" + phoneHost + ":8010/v1") ||
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "android"
    ? "http://10.0.2.2:8000/v1"
    : "http://127.0.0.1:8000/v1");
let webToken = "";
export async function setToken(token: string) {
  if (!base.startsWith("https://") && token)
    throw Error("Use HTTPS for remote authentication.");
  if (Platform.OS === "web") webToken = token;
  else if (token) await SecureStore.setItemAsync("cortex.auth", token);
  else await SecureStore.deleteItemAsync("cortex.auth");
}
export async function api<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
  signal?: AbortSignal,
  onDelta?: (s: string) => void,
): Promise<T> {
  const token =
    Platform.OS === "web"
      ? webToken
      : await SecureStore.getItemAsync("cortex.auth");
  const res = await expoFetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(phoneHost
        ? { Authorization: "Pair " + pairingCode }
        : token && base.startsWith("https://")
          ? { Authorization: "Bearer " + token }
          : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  if (!res.ok) {
    const err = await res.json();
    if (phoneHost && res.status === 401 && path !== "/me")
      usePairing.setState({ ready: false });
    throw Error(
      typeof err.detail === "string"
        ? err.detail
        : "Check the supplied fields.",
    );
  }
  if (!onDelta) return (await res.json()) as T;
  const reader = res.body?.getReader();
  if (!reader) throw Error("Stream unavailable");
  const decoder = new TextDecoder();
  let partial = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    partial += decoder.decode(value, { stream: true });
    const chunks = partial.split("\n");
    partial = chunks.pop() || "";
    for (const raw of chunks) {
      const event = JSON.parse(raw);
      if (event.error) throw Error(event.error);
      if (event.delta) onDelta(event.delta);
      if (event.project) return event.project as T;
    }
  }
  throw Error("Response interrupted. Refresh before retrying.");
}
export function useWorkspace() {
  const selected = useSelection();
  const cache = useQueryClient();
  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: () => api<Header[]>("/projects"),
  });
  const pid = selected.pid || projects.data?.find((p) => !p.archived)?.id || "";
  const path = "/projects/" + pid;
  const project = useQuery({
    queryKey: ["project", pid],
    queryFn: () => api<Project>(path),
    enabled: !!pid,
  });
  const p = project.data;
  const s =
    p?.sessions.find((s) => s.id === selected.sid) || p?.sessions.at(-1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const select = (pid: string, sid = "", source = "") =>
    useSelection.setState({ pid, sid, source, detail: "", review: false });
  function commit(next: Project, sid = "") {
    cache.setQueryData(["project", next.id], next);
    void cache.invalidateQueries({ queryKey: ["projects"] });
    select(next.id, sid);
  }
  async function write(
    endpoint: string,
    body: object = {},
    method = "POST",
    root = false,
  ) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const result = await api<Project>(
        root ? endpoint : path + endpoint,
        method === "DELETE"
          ? undefined
          : root
            ? body
            : { revision: p?.revision, ...body },
        method,
      );
      if (method === "DELETE") {
        cache.removeQueries({ queryKey: ["project", pid] });
        cache.setQueryData<Header[]>(["projects"], (list) =>
          list?.filter((x) => x.id !== pid),
        );
        select("");
      } else
        commit(
          result,
          root || ["/sessions", "/reset"].includes(endpoint) ? "" : s?.id,
        );
      return true;
    } catch (e) {
      setError(String(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return {
    projects: projects.data || [],
    p,
    s,
    select,
    commit,
    write,
    busy,
    error: error || project.error?.message || projects.error?.message,
    loading: projects.isLoading || project.isLoading,
    refresh: () => {
      setError("");
      void cache.invalidateQueries();
    },
    path,
  };
}

export function useHealth() {
  const query = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) =>
      api<{ live: boolean; auth: string }>("/health", undefined, "GET", signal),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  return query.isError ? undefined : query.data;
}

export function connection(
  health: { live: boolean } | undefined,
  live: boolean,
  failed: boolean,
) {
  if (!health || (live && (!health.live || failed)))
    return "Connection unavailable";
  return live ? "Live AI" : "Offline mode";
}
