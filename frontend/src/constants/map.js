export const BENGALURU_CENTER = [12.9716, 77.5946];

const configuredGoogleMapsKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "").trim();

export const GOOGLE_MAPS_API_KEY = configuredGoogleMapsKey.startsWith("replace_")
  ? ""
  : configuredGoogleMapsKey;

export const MAP_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

export const MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const PLACE_CATEGORIES = [
  ["ALL", "Everything"],
  ["CAFE", "Cafés"],
  ["RESTAURANT", "Restaurants"],
  ["HOSPITAL", "Hospitals"],
  ["PHARMACY", "Pharmacies"],
  ["PUBLIC_TOILET", "Public toilets"],
  ["ATM", "ATMs"],
  ["DRINKING_WATER", "Drinking water"],
  ["TRANSIT", "Transit"],
  ["PARK", "Parks"],
  ["OTHER", "Other"],
];
