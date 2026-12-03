import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * Secure key/value storage for auth tokens.
 *
 * - **iOS / Android:** `expo-secure-store` (Keychain / EncryptedSharedPreferences).
 *   Device biometrics / passcode enforcement depends on OS settings; unavailable in some dev tooling.
 * - **Web:** `sessionStorage` only — tokens survive refreshes in the same tab but are **not**
 *   persisted across tab close or browser restart (unlike `AsyncStorage`). Do not store tokens in AsyncStorage.
 * - **Tests (Node):** in-memory fallback when neither native secure store nor `sessionStorage` exists.
 */
const memory = new Map<string, string>();

function webGet(key: string): string | null {
  if (typeof sessionStorage === "undefined") {
    return memory.get(key) ?? null;
  }
  try {
    return sessionStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function webSet(key: string, value: string): void {
  if (typeof sessionStorage === "undefined") {
    memory.set(key, value);
    return;
  }
  try {
    sessionStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
}

function webDelete(key: string): void {
  if (typeof sessionStorage !== "undefined") {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  memory.delete(key);
}

export async function secureGetItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return webGet(key);
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export async function secureSetItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    webSet(key, value);
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    memory.set(key, value);
  }
}

export async function secureDeleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    webDelete(key);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    memory.delete(key);
  }
}

/** @internal — reset in-memory fallback for unit tests */
export function __resetSecureStorageMemoryForTests(): void {
  memory.clear();
}