import assert from "node:assert/strict";
import test from "node:test";
import { getTripRouteSegments } from "../src/utils/trip-route.ts";

const points = [
  [103, 30],
  [103.1, 30.1],
];
const recorded = {
  key: "gps",
  source: "track",
  state: "ready",
  from: 0,
  to: 1,
  coordinates: points,
  distance_meters: 1234,
};

test("render only recorded legs, omit estimated and disconnected paths", () => {
  const segments = getTripRouteSegments({
    has_route_data: true,
    stops: [{ name: "起点" }, { name: "终点" }],
    legs: [
      { ...recorded, key: "estimate", source: "estimated" },
      { ...recorded, key: "straight", source: "straight", state: "disabled" },
      { ...recorded, key: "gap", disconnected: true },
      recorded,
    ],
  });
  assert.equal(segments.length, 1);
  assert.equal(segments[0].label, "起点 → 终点");
  assert.equal(segments[0].distanceMeters, 1234);
  assert.deepEqual(segments[0].coordinates, points);
});

test("do not join invalid samples; ignore a single point", () => {
  const result = getTripRouteSegments({
    has_route_data: true,
    legs: [
      {
        ...recorded,
        coordinates: [
          ...points,
          null,
          [104, 31],
          [104.1, 31.1],
          null,
          [105, 32],
        ],
      },
    ],
  });
  assert.equal(result.length, 2);
  assert.deepEqual(
    result.map((s) => s.coordinates.length),
    [2, 2]
  );
  assert.equal(result[0].distanceMeters, undefined);
});

test("fall back to independent recorded track segments when no leg geometry exists", () => {
  const result = getTripRouteSegments({
    has_route_data: true,
    legs: [],
    tracks: [
      {
        uid: "track-1",
        name: "登山",
        segments: [
          { coordinates: points },
          {
            coordinates: [
              [104, 31],
              [104.1, 31.1],
            ],
          },
        ],
      },
    ],
  });
  assert.equal(result.length, 2);
  assert.notEqual(result[0].id, result[1].id);
});

test("do not create a route block for non-trip topics", () => {
  assert.deepEqual(getTripRouteSegments({ has_route_data: false }), []);
});

test("keep meaningful endpoint names while stripping repeated administrative prefixes", () => {
  const result = getTripRouteSegments({
    has_route_data: true,
    stops: [
      { name: "四川省阿坝藏族羌族自治州小金县抚边乡金小公路" },
      { name: "四川省阿坝藏族羌族自治州小金县抚边乡大坪" },
    ],
    legs: [recorded],
  });
  assert.equal(result[0].startLabel, "抚边乡金小公路");
  assert.equal(result[0].endLabel, "抚边乡大坪");
});
