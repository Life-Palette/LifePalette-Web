import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { HubAnalyticsPage } from "@/lib/hub-analytics";
import {
  createHubPageViewTracker,
  getHubAnalyticsUrl,
} from "@/lib/hub-analytics";

const endpointUrl = import.meta.env.PROD
  ? getHubAnalyticsUrl(
      import.meta.env.VITE_HUB_ANALYTICS_PRODUCT_ID,
      import.meta.env.VITE_HUB_ANALYTICS_WEB_ENDPOINT_ID
    )
  : null;

function respectsBrowserPrivacy() {
  const { doNotTrack, globalPrivacyControl } = window.navigator as Navigator & {
    globalPrivacyControl?: boolean;
  };
  return !globalPrivacyControl && doNotTrack !== "1" && doNotTrack !== "yes";
}

function HubPageView({
  active = true,
  page,
  viewKey,
}: {
  active?: boolean;
  page: HubAnalyticsPage;
  viewKey: string;
}) {
  const tracker = useRef<ReturnType<typeof createHubPageViewTracker> | null>(
    null
  );

  useEffect(() => {
    if (!(endpointUrl && active)) {
      return;
    }
    tracker.current ??= createHubPageViewTracker({
      allowUsageStatistics: respectsBrowserPrivacy,
      makeId: () => window.crypto.randomUUID(),
      request: (url, init) => window.fetch(url, init),
      storage: () => window.localStorage,
      url: endpointUrl,
    });
    tracker.current(page, viewKey).catch(() => undefined);
  }, [active, page, viewKey]);

  return null;
}

function HubHomePageView() {
  const home = useRouterState({
    select: (state) => state.resolvedLocation?.pathname === "/",
  });

  return home ? <HubPageView page="home" viewKey="/" /> : null;
}

export function HubAnalyticsPageViews() {
  return endpointUrl ? <HubHomePageView /> : null;
}

export function HubAnalyticsPublicPhotoView({
  enabled,
  topicId,
}: {
  enabled: boolean;
  topicId: string;
}) {
  return endpointUrl ? (
    <HubPageView
      active={enabled}
      page="public_photo_detail"
      viewKey={topicId}
    />
  ) : null;
}
