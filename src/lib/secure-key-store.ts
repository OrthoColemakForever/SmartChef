import * as SecureStore from "expo-secure-store";

// BYOK: the user's own Gemini API key lives only on-device, never sent
// anywhere but directly to Google.
const GEMINI_API_KEY_STORAGE_KEY = "gemini-api-key";

export async function getGeminiApiKey(): Promise<string | null> {
  return SecureStore.getItemAsync(GEMINI_API_KEY_STORAGE_KEY);
}

export async function setGeminiApiKey(apiKey: string): Promise<void> {
  await SecureStore.setItemAsync(GEMINI_API_KEY_STORAGE_KEY, apiKey);
}

export async function clearGeminiApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(GEMINI_API_KEY_STORAGE_KEY);
}
