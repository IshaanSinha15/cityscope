export const UNRATED_PLACE_COLOR = "#2b77b6";
export const NEIGHBORHOOD_MARKER_COLOR = "#284936";
export const LOCATION_MARKER_COLOR = "#6946b8";

const GOOGLE_RATING_COLORS = [
  [200, 54, 54],
  [245, 186, 39],
  [27, 139, 77],
];
const asRgb = (channels) => `rgb(${channels.join(", ")})`;

export const GOOGLE_RATING_GRADIENT = `linear-gradient(90deg, ${GOOGLE_RATING_COLORS.map(asRgb).join(", ")})`;

const societyTypes = new Set([
  "apartment_building",
  "apartment_complex",
  "condominium_complex",
  "housing_complex",
]);

export function isSociety(place) {
  return place.category === "APARTMENT_COMPLEX" || (place.types ?? []).some((type) => societyTypes.has(type));
}

export function googleRatingFor(place) {
  const { source, rating, reviewCount } = place;
  return source === "GOOGLE" && reviewCount > 0 && Number.isFinite(rating) && rating >= 1 && rating <= 5
    ? rating
    : null;
}

export function placeMarkerColor(place) {
  const rating = googleRatingFor(place);
  if (rating == null) return UNRATED_PLACE_COLOR;

  const segment = rating < 3 ? 0 : 1;
  const progress = (rating - (segment === 0 ? 1 : 3)) / 2;
  const from = GOOGLE_RATING_COLORS[segment];
  const to = GOOGLE_RATING_COLORS[segment + 1];
  return asRgb(from.map((channel, index) => Math.round(channel + (to[index] - channel) * progress)));
}

export function communityHeatColor(rating) {
  if (rating >= 4) return "#2e9b64";
  if (rating >= 3) return "#d4a044";
  return "#ce6257";
}
