// Browser preview. Native builds use preferences.native.ts.
export function readPref(key: string) {
  try {
    return globalThis.localStorage?.getItem("cortex." + key);
  } catch {
    return null;
  }
}
export function savePref(key: string, value: string) {
  try {
    globalThis.localStorage?.setItem("cortex." + key, value);
  } catch {
    /* Private browsing can block storage. */
  }
}
