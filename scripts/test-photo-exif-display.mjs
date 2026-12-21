import assert from "node:assert/strict";
import test from "node:test";
import {
  formatAperture,
  formatExposureTime,
  formatFocalLength,
} from "../src/utils/photo-exif-display.ts";

test("formats long EXIF decimals as compact camera settings", () => {
  assert.equal(formatAperture("1.7799999713880652"), "f/1.78");
  assert.equal(formatExposureTime("0.012987012987"), "1/77 s");
  assert.equal(formatFocalLength("6.764999865652"), "6.765 mm");
});

test("supports original numeric and fractional values without inventing a shutter speed", () => {
  assert.equal(formatAperture("f/28/10"), "f/2.8");
  assert.equal(formatExposureTime("1/125"), "1/125 s");
  assert.equal(formatExposureTime(0.3), "0.3 s");
  assert.equal(formatExposureTime("1.25s"), "1.25 s");
  assert.equal(formatExposureTime("1/0"), undefined);
  assert.equal(formatFocalLength("35mm"), "35 mm");
  assert.equal(formatFocalLength("N/A"), undefined);
});
