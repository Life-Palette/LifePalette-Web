import type { ImageMarker } from "@/types";

function isImageMarker(point: unknown): point is ImageMarker {
  if (!point || typeof point !== "object") {
    return false;
  }
  const { id, label, x, y, description } = point as Partial<ImageMarker>;
  return (
    typeof id === "string" &&
    typeof label === "string" &&
    typeof x === "number" &&
    x >= 0 &&
    x <= 1 &&
    typeof y === "number" &&
    y >= 0 &&
    y <= 1 &&
    (description === null ||
      typeof description === "undefined" ||
      typeof description === "string")
  );
}

export function readImageMarkers(markers: unknown): ImageMarker[] | undefined {
  return Array.isArray(markers) ? markers.filter(isImageMarker) : undefined;
}

export function sameImageMarkers(
  first: ImageMarker[],
  second: ImageMarker[]
): boolean {
  return (
    first.length === second.length &&
    first.every((old, i) => {
      const current = second[i];
      return (
        old.id === current.id &&
        old.label === current.label &&
        old.x === current.x &&
        old.y === current.y &&
        (old.description ?? "") === (current.description ?? "")
      );
    })
  );
}
