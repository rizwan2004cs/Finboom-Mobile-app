// Secure token cache for @clerk/clerk-expo so the Clerk session survives app
// restarts. Backed by the iOS Keychain / Android Keystore via expo-secure-store.

import * as SecureStore from "expo-secure-store"

type TokenCache = {
  getToken: (key: string) => Promise<string | null | undefined>
  saveToken: (key: string, token: string) => Promise<void>
}

export const tokenCache: TokenCache = {
  async getToken(key: string) {
    try {
      return await SecureStore.getItemAsync(key)
    } catch {
      return null
    }
  },
  async saveToken(key: string, value: string) {
    try {
      await SecureStore.setItemAsync(key, value)
    } catch {
      // keychain unavailable — session just won't persist
    }
  },
}
