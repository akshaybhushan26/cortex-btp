import Storage from "expo-sqlite/kv-store";
export function readPref(key: string) {
  try {
    return Storage.getItemSync(key);
  } catch {
    return null;
  }
}
export function savePref(key: string, value: string) {
  try {
    Storage.setItemSync(key, value);
  } catch {
    /* Keep the current session usable if disk storage fails. */
  }
}
