import assert from "node:assert/strict";
import test from "node:test";
import {
  preparePhotoWallMarkers,
  savePhotoWallMarkers,
} from "../src/utils/photo-wall-markers.ts";

const marker = { id: "m", label: "Trail", x: 0.25, y: 0.75 };
const other = { ...marker, id: "different", label: "Existing" };

test("does not make a write plan for unmarked images or conflicting uploads of the same file", () => {
  const draft = {
    items: [{ id: "first" }, { id: "same" }, { id: "unmarked" }],
    markers: { first: [marker], same: [other] },
  };
  const upload = {
    fileSecUids: ["canonical", "canonical", "unmarked"],
    imageMarkers: { canonical: [other] },
  };
  assert.deepEqual(preparePhotoWallMarkers(draft, upload), {
    conflicts: ["canonical"],
    pending: [],
  });
});

test("only retries failed files, leaves existing markers, and recognizes a saved retry", async () => {
  const written = [];
  let failed = false;
  const read = (id) => {
    if (id === "conflict") {
      return Promise.resolve([other]);
    }
    if (id === "already-saved") {
      return Promise.resolve([marker]);
    }
    return Promise.resolve(null);
  };
  const write = (id, marks) => {
    written.push(id);
    assert.deepEqual(marks, [marker]);
    if (id === "retry" && !failed) {
      failed = true;
      return Promise.reject(new Error("offline"));
    }
    return Promise.resolve();
  };
  const result = await savePhotoWallMarkers(
    {
      pending: [
        ["new", [marker]],
        ["retry", [marker]],
        ["conflict", [marker]],
        ["already-saved", [marker]],
      ],
      conflicts: [],
    },
    read,
    write
  );
  assert.deepEqual(result, {
    pending: [["retry", [marker]]],
    conflicts: ["conflict"],
  });
  assert.deepEqual(written, ["new", "retry"]);
  await savePhotoWallMarkers(result, read, write);
  assert.deepEqual(written, ["new", "retry", "retry"]);
});
