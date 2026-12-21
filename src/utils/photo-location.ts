interface PhotoLocationInput {
  address?: string | null;
  city?: string | null;
  country?: string | null;
  lat?: number | null;
  lng?: number | null;
  province?: string | null;
}

export function readPhotoLocation(value: PhotoLocationInput) {
  const { lat, lng } = value;
  if (
    typeof lat !== "number" ||
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    typeof lng !== "number" ||
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180
  ) {
    return null;
  }
  const address =
    value.address?.trim() ||
    [value.city, value.province, value.country].filter(Boolean).join(", ");
  return { lat, lng, address: address || undefined };
}
