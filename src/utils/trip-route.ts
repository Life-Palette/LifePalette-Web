import type { Coordinate, RouteSegment } from "dousen";

export interface TripStop {
  name?: string;
}

export interface TripLeg {
  coordinates?: unknown;
  disconnected?: boolean;
  distance_meters?: number | null;
  from: number;
  key: string;
  mode?: string;
  source: string;
  state: string;
  to: number;
}

interface TopicTrack {
  distance_meters?: number | null;
  name?: string;
  segments?: { coordinates?: unknown }[];
  uid: string;
}

export interface TopicTrip {
  has_route_data: boolean;
  legs?: TripLeg[];
  stops?: TripStop[];
  tracks?: TopicTrack[];
}

export interface DisplayRouteSegment extends RouteSegment {
  distanceMeters?: number;
}

function asCoordinate(value: unknown): Coordinate | null {
  if (!Array.isArray(value) || value.length < 2) {
    return null;
  }
  const [longitude, latitude] = value;
  if (
    typeof longitude !== "number" ||
    typeof latitude !== "number" ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    Math.abs(longitude) > 180 ||
    Math.abs(latitude) > 90
  ) {
    return null;
  }
  return [longitude, latitude];
}

// A missing point is a recording gap, never a straight-line bridge.
function readPaths(value: unknown): Coordinate[][] {
  if (!Array.isArray(value)) {
    return [];
  }
  const paths: Coordinate[][] = [];
  let path: Coordinate[] = [];
  for (const point of value) {
    const coordinate = asCoordinate(point);
    if (coordinate) {
      path.push(coordinate);
    } else {
      if (path.length > 1) {
        paths.push(path);
      }
      path = [];
    }
  }
  if (path.length > 1) {
    paths.push(path);
  }
  return paths;
}

function distance(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

// The backend includes full administrative addresses. Retain the place detail,
// rather than repeating province, prefecture and county at every endpoint.
const ADMIN_PREFIXES = [
  /^.{1,12}?(?:省|自治区|特别行政区)/u,
  /^.{1,24}?(?:自治州|地区|盟|市)/u,
  /^.{1,15}?(?:自治县|自治旗|县|区|旗)/u,
];

function shortPlaceName(name?: string): string | undefined {
  if (!name) {
    return undefined;
  }
  let shortName = name.trim();
  for (const prefix of ADMIN_PREFIXES) {
    const rest = shortName.replace(prefix, "");
    if (rest) {
      shortName = rest;
    }
  }
  return shortName;
}

/** Render recorded paths only. Never present estimates as recorded GPS. */
export function getTripRouteSegments(trip: TopicTrip): DisplayRouteSegment[] {
  if (!trip.has_route_data) {
    return [];
  }
  const legs = (trip.legs ?? []).flatMap((leg) => {
    if (leg.source !== "track" || leg.state !== "ready" || leg.disconnected) {
      return [];
    }
    const from = shortPlaceName(trip.stops?.[leg.from]?.name);
    const to = shortPlaceName(trip.stops?.[leg.to]?.name);
    const paths = readPaths(leg.coordinates);
    return paths.map((coordinates, index) => ({
      coordinates,
      distanceMeters:
        paths.length === 1 ? distance(leg.distance_meters) : undefined,
      endLabel: to,
      id: `${leg.key}-${index}`,
      label:
        from && to && from !== to
          ? `${from} → ${to}`
          : from || to || "记录轨迹",
      startLabel: from,
    }));
  });
  if (legs.length) {
    return legs;
  }
  return (trip.tracks ?? []).flatMap((track) =>
    (track.segments ?? []).flatMap((segment, index) =>
      readPaths(segment.coordinates).map((coordinates, chunk) => ({
        coordinates,
        distanceMeters:
          track.segments?.length === 1 &&
          readPaths(segment.coordinates).length === 1
            ? distance(track.distance_meters)
            : undefined,
        id: `${track.uid}-${index}-${chunk}`,
        label: track.name || "记录轨迹",
      }))
    )
  );
}
