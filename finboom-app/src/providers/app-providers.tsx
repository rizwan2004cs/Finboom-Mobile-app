// Root provider stack. Order matters:
// Clerk > (token bridge) > Query > Theme > Toast > Offline > Legacy claim > Profile > Currency.

import { useEffect, type ReactNode } from "react"
import { ClerkProvider, useAuth as useClerkAuth } from "@clerk/clerk-expo"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { tokenCache } from "@/lib/clerk-token-cache"
import { setSupabaseTokenGetter } from "@/supabase/client"
import { ThemeProvider } from "@/theme"
import { ToastProvider } from "@/components/toast"
import { OfflineProvider } from "@/providers/offline-provider"
import { AssistantProvider } from "@/providers/assistant-provider"
import { NotificationsProvider } from "@/providers/notifications-provider"
import { LegacyClaimGate } from "@/components/legacy-claim-gate"
import { ProfileProvider } from "@/hooks/use-profile"
import { CurrencyProvider } from "@/hooks/use-currency"
import { WriteErrorToaster } from "@/components/write-error-toaster"
import { usePushRegistration } from "@/hooks/use-push"

const CLERK_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? ""

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

/** Registers the Clerk session-token getter with the Supabase client so every
 *  request carries the user's JWT for RLS. */
function ClerkSupabaseBridge({ children }: { children: ReactNode }) {
  const { getToken } = useClerkAuth()
  useEffect(() => {
    setSupabaseTokenGetter(() => getToken())
    return () => setSupabaseTokenGetter(null)
  }, [getToken])
  usePushRegistration()
  return <>{children}</>
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY} tokenCache={tokenCache}>
      <ClerkSupabaseBridge>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <WriteErrorToaster />
              <OfflineProvider>
                <LegacyClaimGate>
                  <ProfileProvider>
                    <CurrencyProvider>
                      <NotificationsProvider>
                        <AssistantProvider>{children}</AssistantProvider>
                      </NotificationsProvider>
                    </CurrencyProvider>
                  </ProfileProvider>
                </LegacyClaimGate>
              </OfflineProvider>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </ClerkSupabaseBridge>
    </ClerkProvider>
  )
}
