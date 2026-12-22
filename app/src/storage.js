// A synchronous localStorage for the shared web code, kept in memory and written through to the phone's
// storage (AsyncStorage). Reads never wait; writes are saved in the background.
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'dozi:';

export async function installLocalStorage() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  const pairs = keys.length ? await AsyncStorage.multiGet(keys) : [];
  const mem = new Map(pairs.map(([k, v]) => [k.slice(PREFIX.length), v]));
  const store = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); AsyncStorage.setItem(PREFIX + k, String(v)).catch(() => {}); },
    removeItem: (k) => { mem.delete(k); AsyncStorage.removeItem(PREFIX + k).catch(() => {}); },
    clear: () => { mem.clear(); AsyncStorage.multiRemove(keys).catch(() => {}); },
    key: (i) => [...mem.keys()][i] ?? null,
    get length() { return mem.size; },
  };
  // On the web build (used for screenshots) the browser's own localStorage is used instead.
  if (typeof globalThis.localStorage === 'undefined') globalThis.localStorage = store;
  return store;
}
