// Runs before a link opens a screen. The Google sign-in return link belongs to the login screen, which is
// already waiting for it; letting the router follow it too would jump to Home and bounce back to login.

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (path.includes("sso-callback")) return initial ? "/" : null
  return path
}
