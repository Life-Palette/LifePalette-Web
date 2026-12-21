import assert from "node:assert/strict";
import test from "node:test";
import {
  createTopicMediaDraft,
  getChangedImageLocations,
  getChangedImageMarkers,
  getEditedMarkerItems,
  mergeTopicFileOrder,
  sameOrder,
} from "../src/utils/topic-editor-data.ts";

const marker = { id: "m", label: "Trail", x: 0.25, y: 0.6 };
const topic = {
  images: [
    { sec_uid: "photo-a", imageMarkers: [marker] },
    { sec_uid: "trip-hidden", showInTopic: false },
    { sec_uid: "photo-b" },
  ],
};

test("keeps trip-only media out of editing while preserving its link and order", () => {
  const draft = createTopicMediaDraft(topic);
  assert.deepEqual(
    draft.items.map(({ id }) => id),
    ["photo-a", "photo-b"]
  );
  assert.deepEqual(
    mergeTopicFileOrder(topic, ["photo-b", "photo-a", "photo-new"]),
    ["photo-b", "trip-hidden", "photo-a", "photo-new"]
  );
  assert.deepEqual(mergeTopicFileOrder(topic, []), ["trip-hidden"]);
});

test("keeps untouched markers, sends explicit clear, and omits detached markers", () => {
  const draft = createTopicMediaDraft(topic);
  const old = { "photo-a": [{ ...marker, description: "" }] };
  assert.deepEqual(
    getChangedImageMarkers(draft, getEditedMarkerItems(topic, draft), old),
    {}
  );
  draft.markers["photo-a"] = [];
  assert.deepEqual(
    getChangedImageMarkers(draft, getEditedMarkerItems(topic, draft), {}),
    { "photo-a": [] }
  );
  draft.items.shift();
  assert.deepEqual(
    getChangedImageMarkers(draft, getEditedMarkerItems(topic, draft), {}),
    {}
  );
});

test("keeps a changed marker and newly uploaded markers keyed by UID", () => {
  const draft = createTopicMediaDraft(topic);
  const moved = { ...marker, x: 0.45 };
  draft.markers["photo-a"] = [moved];
  const changed = { "photo-a": [moved], "photo-upload": [marker] };
  assert.deepEqual(
    getChangedImageMarkers(draft, getEditedMarkerItems(topic, draft), changed),
    changed
  );
  assert.equal(
    sameOrder(["photo-a", "photo-b"], ["photo-b", "photo-a"]),
    false
  );
});

test("updates only changed effective locations on still-attached images", () => {
  const post = {
    images: [
      { sec_uid: "unset", type: "image/png" },
      { sec_uid: "set", type: "image/jpeg", lat: 12, lng: 34 },
      { sec_uid: "unchanged", type: "image/jpeg", lat: 6, lng: 7 },
      { sec_uid: "invalid", type: "image/jpeg", lat: 3, lng: 4 },
      { sec_uid: "video", type: "video/mp4", lat: 12, lng: 34 },
      { sec_uid: "detached", type: "image/jpeg", lat: 11, lng: 14 },
      {
        sec_uid: "hidden",
        type: "image/jpeg",
        showInTopic: false,
        lat: 1,
        lng: 1,
      },
    ],
  };
  const draft = createTopicMediaDraft(post);
  assert.deepEqual(getChangedImageLocations(post, draft), {});
  const moves = {
    unset: { lat: 0, lng: 0 },
    set: { lat: -12, lng: 34 },
    invalid: { lat: 91, lng: 5 },
    video: { lat: 44, lng: 88 },
  };
  draft.items = draft.items
    .filter((item) => item.id !== "detached")
    .map((item) => ({ ...item, data: { ...item.data, ...moves[item.id] } }));
  draft.items.push({
    id: "local-new",
    type: "new",
    data: {
      file: new File(["fixture"], "draft.png", { type: "image/png" }),
      lat: 42,
      lng: 7,
    },
  });
  assert.deepEqual(getChangedImageLocations(post, draft), {
    unset: { lat: 0, lng: 0 },
    set: { lat: -12, lng: 34 },
  });
});
