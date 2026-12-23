import assert from "node:assert/strict";
import test from "node:test";
import {
  createHubPageViewTracker,
  getHubAnalyticsUrl,
  isPublicPhotoDetail,
} from "../src/lib/hub-analytics.ts";

const hubUrl = "https://hub.example.test/events";
const EXAMPLE_PRODUCT = "example-test-prod-1";
const EXAMPLE_ENDPOINT = "example-test-endp-1";
const PUBLIC_IMAGE = { isPrivate: false, type: "image/jpeg" };

function fixture(options = {}) {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const requests = [];
  let ids = 0;
  const tracker = createHubPageViewTracker({
    allowUsageStatistics: () => true,
    makeId: () => {
      ids += 1;
      return String(ids).padStart(16, "0");
    },
    request: (url, init) => {
      requests.push({ ...init, body: JSON.parse(init.body), url });
      return Promise.resolve();
    },
    storage: () => storage,
    url: hubUrl,
    ...options,
  });
  return { requests, storage, tracker, values };
}

test("the endpoint requires both well-formed public IDs and uses the fixed Hub origin", () => {
  assert.equal(getHubAnalyticsUrl(EXAMPLE_PRODUCT, ""), null);
  assert.equal(getHubAnalyticsUrl(undefined, EXAMPLE_ENDPOINT), null);
  assert.equal(getHubAnalyticsUrl(EXAMPLE_PRODUCT, "../wrong/host"), null);
  assert.equal(
    getHubAnalyticsUrl(EXAMPLE_PRODUCT, EXAMPLE_ENDPOINT),
    "https://api-hub.levwu.me/v1/licensing/products/example-test-prod-1/endpoints/example-test-endp-1/events"
  );
});

test("photo details require explicit public visibility on every visible attachment", () => {
  assert.equal(isPublicPhotoDetail(undefined), false);
  assert.equal(isPublicPhotoDetail([PUBLIC_IMAGE]), true);
  assert.equal(
    isPublicPhotoDetail([PUBLIC_IMAGE, { ...PUBLIC_IMAGE, isPrivate: true }]),
    false
  );
  assert.equal(isPublicPhotoDetail([{ type: "image/jpeg" }]), false);
  assert.equal(
    isPublicPhotoDetail([{ ...PUBLIC_IMAGE, type: "video/mp4" }]),
    false
  );
  assert.equal(
    isPublicPhotoDetail([{ ...PUBLIC_IMAGE, showInTopic: false }]),
    false
  );
  assert.equal(
    isPublicPhotoDetail([
      PUBLIC_IMAGE,
      { ...PUBLIC_IMAGE, isPrivate: true, showInTopic: false },
    ]),
    true
  );
});

test("only anonymous topic responses can affirm an otherwise unmarked companion video", () => {
  const withCompanion = { ...PUBLIC_IMAGE, videoSrc: "not-sent" };
  assert.equal(isPublicPhotoDetail([withCompanion]), false);
  assert.equal(isPublicPhotoDetail([withCompanion], { anonymous: true }), true);
  assert.equal(
    isPublicPhotoDetail([{ ...withCompanion, isPrivate: true }], {
      anonymous: true,
    }),
    false
  );
});

test("the default empty configuration never opens storage, allocates a visitor or posts an event", async () => {
  const { requests, tracker, values } = fixture({
    storage: () => assert.fail("Storage must not be accessed"),
    url: getHubAnalyticsUrl(undefined, undefined),
  });
  await tracker("home", "/");
  assert.equal(values.size, 0);
  assert.equal(requests.length, 0);
});

test("a do-not-track preference prevents creating an identifier or posting", async () => {
  const { requests, tracker, values } = fixture({
    allowUsageStatistics: () => false,
    storage: () => assert.fail("Storage must not be accessed"),
  });
  await tracker("home", "/");
  assert.equal(values.size, 0);
  assert.equal(requests.length, 0);
});

test("count a mounted view only once and transmit no details or credentials", async () => {
  const { requests, tracker } = fixture();
  await tracker("home", "/");
  await tracker("home", "/");
  await tracker("public_photo_detail", "private-local-photo-id");
  await tracker("public_photo_detail", "private-local-photo-id");
  assert.deepEqual(
    requests.map((r) => r.body.page),
    ["home", "public_photo_detail"]
  );
  const [first, event] = requests;
  assert.deepEqual(Object.keys(event.body).sort(), [
    "event",
    "event_id",
    "page",
    "visitor_id",
  ]);
  assert.equal(event.body.event, "page_view");
  assert.equal(event.body.visitor_id, first.body.visitor_id);
  assert.notEqual(event.body.event_id, first.body.event_id);
  assert.equal(event.credentials, "omit");
  assert.equal(event.referrerPolicy, "no-referrer");
  assert.equal(event.url, hubUrl);
  assert.equal(JSON.stringify(event).includes("private-local-photo-id"), false);
});

test("storage access and transport failures fail silently", async () => {
  const blockedStorage = fixture({
    request: () => assert.fail("Request is disabled without working storage"),
    storage() {
      throw new Error("storage denied");
    },
  });
  await assert.doesNotReject(() => blockedStorage.tracker("home", "/"));
  const brokenNetwork = fixture({
    request: () => Promise.reject(new Error("network down")),
  });
  await assert.doesNotReject(() => brokenNetwork.tracker("home", "/"));
});
