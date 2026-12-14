import * as SecureStore from 'expo-secure-store';
import { randomUUID } from 'expo-crypto';

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const safeKey = (key: string) => 'ml.' + Array.from(key).map(c => c.codePointAt(0)!.toString(16)).join('.');
type Manifest = { prefix: string; count: number };

async function manifest(key: string): Promise<Manifest | null> {
  const raw = await SecureStore.getItemAsync(safeKey(key), options);
  return raw ? JSON.parse(raw) : null;
}

async function discard(previous: Manifest | null) {
  if (!previous) return;
  for (let i = 0; i < previous.count; i++) {
    await SecureStore.deleteItemAsync(previous.prefix + i, options);
  }
}

// Publish a new manifest only after every chunk was written successfully.
export const credentials = {
  async getItem(key: string) {
    const saved = await manifest(key);
    if (!saved) return null;
    let value = '';
    for (let i = 0; i < saved.count; i++) {
      const part = await SecureStore.getItemAsync(saved.prefix + i, options);
      if (part === null) return null;
      value += part;
    }
    return value;
  },
  async setItem(key: string, value: string) {
    const previous = await manifest(key);
    const saved = { prefix: 'ml.' + randomUUID() + '.', count: 0 };
    const chars = Array.from(value);
    try {
      for (let i = 0; i < chars.length; i += 450) {
        await SecureStore.setItemAsync(saved.prefix + saved.count, chars.slice(i, i + 450).join(''), options);
        saved.count++;
      }
      await SecureStore.setItemAsync(safeKey(key), JSON.stringify(saved), options);
    } catch (error) {
      await discard(saved);
      throw error;
    }
    await discard(previous);
  },
  async removeItem(key: string) {
    const saved = await manifest(key);
    await SecureStore.deleteItemAsync(safeKey(key), options);
    await discard(saved);
  },
};
