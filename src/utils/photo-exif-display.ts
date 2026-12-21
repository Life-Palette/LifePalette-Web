type Reading = string | number | null | undefined;

const DECIMAL = /^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/iu;
const APERTURE_UNIT = /^f\s*\/\s*/iu;
const FOCAL_UNIT = /\s*mm$/iu;
const EXPOSURE_UNIT = /\s*(?:sec|s)$/iu;

function positiveDecimal(text: string) {
  const part = text.trim();
  if (!DECIMAL.test(part)) {
    return;
  }
  const value = Number(part);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function readPositiveExif(raw: Reading, unit: RegExp) {
  const text = String(raw ?? "")
    .trim()
    .replace(unit, "");
  const [numerator, denominator, ...rest] = text.split("/");
  if (rest.length) {
    return;
  }
  const top = positiveDecimal(numerator);
  const bottom = denominator === undefined ? 1 : positiveDecimal(denominator);
  if (!(top && bottom)) {
    return;
  }
  const value = top / bottom;
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

const apertureDigits = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
  useGrouping: false,
});
const focalDigits = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 3,
  useGrouping: false,
});
const exposureDigits = new Intl.NumberFormat("en-US", {
  maximumSignificantDigits: 4,
  useGrouping: false,
});

export function formatAperture(raw: Reading) {
  const value = readPositiveExif(raw, APERTURE_UNIT);
  return value === undefined ? undefined : `f/${apertureDigits.format(value)}`;
}

export function formatFocalLength(raw: Reading) {
  const value = readPositiveExif(raw, FOCAL_UNIT);
  return value === undefined ? undefined : `${focalDigits.format(value)} mm`;
}

export function formatExposureTime(raw: Reading) {
  const value = readPositiveExif(raw, EXPOSURE_UNIT);
  if (value === undefined) {
    return;
  }
  if (value < 1) {
    const reciprocal = Math.round(1 / value);
    if (
      Number.isSafeInteger(reciprocal) &&
      reciprocal > 1 &&
      Math.abs(1 / reciprocal - value) / value <= 0.005
    ) {
      return `1/${reciprocal} s`;
    }
  }
  return `${exposureDigits.format(value)} s`;
}
