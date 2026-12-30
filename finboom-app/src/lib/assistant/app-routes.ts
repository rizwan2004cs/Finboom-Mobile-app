// The assistant's page catalogue uses the website's paths. This maps them to the app's own screens;
// pages the app doesn't have yet map to null so the assistant can say so instead of a dead tap.

const ROUTES: Record<string, string | null> = {
  "/dashboard": "/",
  "/dashboard/assets": "/assets",
  "/dashboard/liabilities": "/liabilities",
  "/dashboard/transactions": "/transactions",
  "/dashboard/accounts": "/accounts",
  "/dashboard/budget": "/budget",
  "/dashboard/parties": "/parties",
  "/dashboard/goals": "/goals",
  "/dashboard/sips": "/sips",
  "/dashboard/snapshots": "/snapshots",
  "/dashboard/health": "/health",
  "/dashboard/profiles": "/profiles",
  "/dashboard/settings": "/settings",
  "/dashboard/calculators": "/tools",
  "/dashboard/blog": "/blog",
  "/dashboard/features": "/features",
}

/** The app route for a website page path, or null when the app has no such screen. */
export function appRouteFor(webPath: string): string | null {
  return ROUTES[webPath] ?? null
}
