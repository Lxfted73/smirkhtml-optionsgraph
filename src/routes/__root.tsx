import { useSyncExternalStore, type ReactNode } from "react";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";

const APP_NAME = "Smile Lab";
const BASE = import.meta.env.BASE_URL;
// The install manifest is served by the platform server. A static Pages build has none.
const STATIC_PAGES = BASE !== "/";

const noopSubscribe = () => () => {};

/**
 * The static Pages shell is an empty document, so the first client render must be empty too or React
 * reports a hydration mismatch (on "/", where the page component is already loaded). The server
 * snapshot is "not ready" in Pages mode and "ready" otherwise, so the normal build renders as before.
 */
function AfterHydration({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => !STATIC_PAGES,
  );
  return ready ? children : null;
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content: "Interactive Black-76 desk: forward, parity, delta, and volatility skew.",
      },
      { name: "theme-color", content: "#121410" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: `${BASE}favicon.svg` },
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=Newsreader:opsz,wght@6..72,500;6..72,600&display=swap",
      },
      ...(STATIC_PAGES ? [] : [{ rel: "manifest", href: "/__grok/manifest.webmanifest" }]),
      { rel: "apple-touch-icon", href: `${BASE}__grok/icon-180.png` },
    ],
  }),
  component: () => (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <AfterHydration>
            <Outlet />
          </AfterHydration>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
