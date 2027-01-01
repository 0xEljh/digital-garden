import { useEffect, useState, createContext, useContext } from "react";
import { Router } from "next/router";
import type { PostHog } from "posthog-js";

const AnalyticsContext = createContext<PostHog | null>(null);

export const useAnalytics = () => useContext(AnalyticsContext);

const isDev = process.env.NODE_ENV === "development";

// Strict Mode runs the effect twice; PostHog and the route listener start once.
let started = false;

export const AnalyticsProvider = ({ children }: { children: React.ReactNode }) => {
  const [posthog, setPosthog] = useState<PostHog | null>(null);

  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const uiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
    if (started || !apiKey || !uiHost) return;
    started = true;

    import("posthog-js").then(({ default: ph }) => {
      ph.init(apiKey, {
        api_host: "/ingest",
        ui_host: uiHost,
        debug: isDev,
        capture_pageview: false, // Captured here, once per route.
        disable_session_recording:
          isDev || ["localhost", "127.0.0.1"].includes(window.location.hostname),
      });
      ph.capture("$pageview");
      Router.events.on("routeChangeComplete", () => ph.capture("$pageview"));
      setPosthog(ph);
    });
  }, []);

  return <AnalyticsContext.Provider value={posthog}>{children}</AnalyticsContext.Provider>;
};
