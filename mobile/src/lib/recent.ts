import AsyncStorage from '@react-native-async-storage/async-storage';

// Recently viewed products, remembered on this phone only.
const KEY = 'ns_recent';
const MAX = 8;

export async function getRecentIds(): Promise<string[]> {
  try {
    const list = JSON.parse((await AsyncStorage.getItem(KEY)) || '[]');
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

export async function addRecent(id: string) {
  if (!id) return;
  try {
    const next = [id, ...(await getRecentIds()).filter((x) => x !== id)].slice(0, MAX);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage not available: skip
  }
}
