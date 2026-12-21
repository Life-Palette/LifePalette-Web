import assert from "node:assert/strict";
import test from "node:test";
import { readPhotoLocation } from "../src/utils/photo-location.ts";

test("keeps precise file coordinates when there is no address, including zero", () => {
  assert.deepEqual(readPhotoLocation({ lat: 0, lng: -104.042_554 }), {
    lat: 0,
    lng: -104.042_554,
    address: undefined,
  });
});

test("uses address or file geography and never invents missing coordinates", () => {
  assert.deepEqual(readPhotoLocation({ lat: 35, lng: 122, city: "City" }), {
    lat: 35,
    lng: 122,
    address: "City",
  });
  assert.equal(readPhotoLocation({ lat: null, lng: -90 }), null);
  assert.equal(readPhotoLocation({ lat: 100, lng: 60 }), null);
});
