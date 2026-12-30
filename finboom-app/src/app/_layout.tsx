import "react-native-gesture-handler"
import "@/global.css"

import { useEffect } from "react"
import { useFonts, Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from "@expo-google-fonts/geist"
import { GeistMono_400Regular, GeistMono_500Medium, GeistMono_600SemiBold } from "@expo-google-fonts/geist-mono"
import { SourceSerif4_400Regular, SourceSerif4_600SemiBold } from "@expo-google-fonts/source-serif-4"
import { View, ActivityIndicator, StyleSheet } from "react-native"
import { Stack, useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { AppProviders } from "@/providers/app-providers"
import { PinLockGate } from "@/components/security/pin-lock-gate"
import { useAuth } from "@/hooks/use-auth"
import { useTheme } from "@/theme"

function RootNavigator() {
  const [fontsLoaded] = useFonts({
    Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold,
    GeistMono_400Regular, GeistMono_500Medium, GeistMono_600SemiBold,
    SourceSerif4_400Regular, SourceSerif4_600SemiBold, // blog articles
  })
  const { isLoaded, isSignedIn } = useAuth()
  const segments = useSegments()
  const router = useRouter()
  const t = useTheme()

  useEffect(() => {
    if (!isLoaded) return
    const inAuthGroup = segments[0] === "login"
    if (!isSignedIn && !inAuthGroup) {
      router.replace("/login")
    } else if (isSignedIn && inAuthGroup) {
      router.replace("/")
    }
  }, [isLoaded, isSignedIn, segments, router])

  if (!isLoaded || !fontsLoaded) {
    return (
      <View style={[styles.splash, { backgroundColor: t.canvas }]}>
        <ActivityIndicator color={t.ink} />
      </View>
    )
  }

  return (
    <PinLockGate>
      <StatusBar style={t.scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.canvas },
          animation: "fade",
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </PinLockGate>
  )
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <AppProviders>
          <RootNavigator />
        </AppProviders>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  splash: { flex: 1, alignItems: "center", justifyContent: "center" },
})
