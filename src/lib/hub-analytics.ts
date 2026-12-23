const HUB_ORIGIN = "https://api-hub.levwu.me";
const VISITOR_KEY = "life-palette:usage-statistics-visitor:v1";
const publicId = /^[a-zA-Z0-9_-]{16,64}$/u;

export type HubAnalyticsPage = "home" | "public_photo_detail";

interface PhotoVisibility {
  isPrivate?: boolean;
  showInTopic?: boolean;
  type: string;
  videoSrc?: string | null;
}

export function isPublicPhotoDetail(
  images: readonly PhotoVisibility[] | undefined,
  { anonymous = false }: { anonymous?: boolean } = {}
) {
  const visible = images?.filter((image) => image.showInTopic !== false) ?? [];
  return (
    visible.some((image) => image.type.startsWith("image/")) &&
    // Companion video visibility is not present in the DTO; anonymous topic
    // responses already filter all private companions on the server.
    visible.every(
      (image) => image.isPrivate === false && (anonymous || !image.videoSrc)
    )
  );
}

type AnalyticsStorage = Pick<Storage, "getItem" | "setItem">;

export function getHubAnalyticsUrl(
  productId: string | undefined,
  endpointId: string | undefined
) {
  if (
    !(
      productId &&
      endpointId &&
      publicId.test(productId) &&
      publicId.test(endpointId)
    )
  ) {
    return null;
  }

  return (
    HUB_ORIGIN +
    "/v1/licensing/products/" +
    productId +
    "/endpoints/" +
    endpointId +
    "/events"
  );
}

interface HubPageViewOptions {
  allowUsageStatistics: () => boolean;
  makeId: () => string;
  request: (url: string, init: RequestInit) => Promise<unknown>;
  storage: () => AnalyticsStorage;
  url: string | null;
}

export function createHubPageViewTracker({
  allowUsageStatistics,
  makeId,
  request,
  storage,
  url,
}: HubPageViewOptions) {
  let lastViewKey: string | undefined;

  return async (page: HubAnalyticsPage, viewKey: string): Promise<void> => {
    if (!(url && allowUsageStatistics())) {
      lastViewKey = undefined;
      return;
    }
    if (viewKey === lastViewKey) {
      return;
    }
    // The view key stays in memory only, so different detail visits count without
    // transmitting resource IDs, query strings, hashes or full referrers.
    lastViewKey = viewKey;

    try {
      const local = storage();
      let visitorId = local.getItem(VISITOR_KEY);
      if (!(visitorId && publicId.test(visitorId))) {
        visitorId = makeId();
        local.setItem(VISITOR_KEY, visitorId);
      }
      await request(url, {
        body: JSON.stringify({
          event: "page_view",
          event_id: makeId(),
          page,
          visitor_id: visitorId,
        }),
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        method: "POST",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
    } catch {
      // Usage statistics must never delay navigation or affect the app UI.
    }
  };
}
