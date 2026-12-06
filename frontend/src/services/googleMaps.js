let mapsPromise;

const BENGALURU_SEARCH_BOUNDS = {
  north: 13.25,
  south: 12.73,
  east: 77.89,
  west: 77.34,
};

function initializeImportLibrary(apiKey) {
  const google = window.google ?? (window.google = {});
  const maps = google.maps ?? (google.maps = {});
  if (typeof maps.importLibrary === "function") return maps;

  const requestedLibraries = new Set();
  let bootstrapPromise;
  const loadScript = () => {
    if (!bootstrapPromise) {
      bootstrapPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        const params = new URLSearchParams({
          key: apiKey,
          v: "weekly",
          callback: "google.maps.__ib__",
          libraries: [...requestedLibraries].join(","),
        });

        script.async = true;
        script.dataset.cityscopeGoogleMaps = "true";
        script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
        script.nonce = document.querySelector("script[nonce]")?.nonce ?? "";
        const fail = (message) => {
          clearTimeout(timeout);
          script.remove();
          reject(new Error(message));
        };
        const timeout = setTimeout(() => fail("Google Maps took too long to load."), 12000);
        maps.__ib__ = () => {
          clearTimeout(timeout);
          resolve();
        };
        script.onerror = () => fail("Google Maps could not be loaded.");
        document.head.appendChild(script);
      }).catch((error) => {
        bootstrapPromise = undefined;
        throw error;
      });
    }

    return bootstrapPromise;
  };

  maps.importLibrary = (library, ...args) => {
    requestedLibraries.add(library);
    return loadScript().then(() => maps.importLibrary(library, ...args));
  };
  return maps;
}

export const DISCOVERY_MODES = [
  {
    id: "all",
    label: "All",
    query: "cafes, restaurants, hospitals, schools, public services, transit, parks, and apartments",
  },
  { id: "cafes", label: "Cafés", query: "cafes and coffee shops" },
  { id: "hospitals", label: "Hospitals", query: "hospitals and medical centers" },
  { id: "schools", label: "Schools", query: "schools and childcare centers" },
  { id: "public-services", label: "Public services", query: "public services and libraries" },
  { id: "transit", label: "Metro & transit", query: "metro stations and public transit" },
  { id: "parks", label: "Parks", query: "parks and playgrounds" },
  { id: "societies", label: "Societies", query: "apartment complexes and housing societies" },
  {
    id: "family",
    label: "For families",
    query: "schools, childcare centers, hospitals, pharmacies, and parks",
  },
  {
    id: "work",
    label: "For work",
    query: "metro stations, public transit, cafes, and coworking spaces",
  },
];

export function loadGoogleMaps(apiKey) {
  if (!apiKey) {
    return Promise.reject(new Error("Add VITE_GOOGLE_MAPS_API_KEY to frontend/.env.local to enable Google Maps."));
  }

  if (!mapsPromise) {
    const maps = initializeImportLibrary(apiKey);
    mapsPromise = maps.importLibrary("maps").then(() => maps).catch((error) => {
      mapsPromise = undefined;
      throw error;
    });
  }

  return mapsPromise;
}

function coordinatesFrom(place) {
  const { location } = place;
  const latitude = typeof location?.lat === "function" ? location.lat() : location?.lat;
  const longitude = typeof location?.lng === "function" ? location.lng() : location?.lng;

  return Number.isFinite(latitude) && Number.isFinite(longitude)
    ? { latitude, longitude }
    : null;
}

export async function suggestBengaluruAreas(AutocompleteSuggestion, input, sessionToken) {
  const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input,
    includedPrimaryTypes: ["(regions)"],
    includedRegionCodes: ["in"],
    locationRestriction: BENGALURU_SEARCH_BOUNDS,
    region: "in",
    sessionToken,
  });
  return suggestions.map(({ placePrediction }) => placePrediction).filter(Boolean);
}

export async function resolveBengaluruArea(prediction) {
  const place = prediction.toPlace();
  await place.fetchFields({ fields: ["location"] });
  const coordinates = coordinatesFrom(place);
  if (!coordinates) throw new Error("Google Maps did not return a location for this area.");

  return { ...coordinates, name: prediction.mainText?.toString() ?? prediction.text.toString() };
}

export async function searchGooglePlaces({ apiKey, location, mode, radiusKm, minimumRating }) {
  const maps = await loadGoogleMaps(apiKey);
  const [{ Place }, { LatLngBounds }] = await Promise.all([
    maps.importLibrary("places"),
    maps.importLibrary("core"),
  ]);
  const latitudeDelta = radiusKm / 111.32;
  const longitudeDelta = radiusKm / (111.32 * Math.max(Math.cos((location.latitude * Math.PI) / 180), 0.1));
  const bounds = new LatLngBounds(
    {
      lat: location.latitude - latitudeDelta,
      lng: location.longitude - longitudeDelta,
    },
    {
      lat: location.latitude + latitudeDelta,
      lng: location.longitude + longitudeDelta,
    },
  );
  const request = {
    textQuery: mode.query,
    fields: [
      "id",
      "displayName",
      "location",
      "formattedAddress",
      "primaryType",
      "types",
      "rating",
      "userRatingCount",
      "googleMapsURI",
    ],
    locationRestriction: bounds,
    maxResultCount: 20,
    region: "in",
  };

  if (minimumRating > 0) request.minRating = minimumRating;

  const { places = [] } = await Place.searchByText(request);

  return places.flatMap((place) => {
    const coordinates = coordinatesFrom(place);
    if (!coordinates || !place.id) return [];

    return [{
      id: place.id,
      googlePlaceId: place.id,
      source: "GOOGLE",
      ...coordinates,
      name: typeof place.displayName === "string"
        ? place.displayName
        : place.displayName?.text ?? "Unnamed place",
      address: place.formattedAddress ?? "",
      rating: Number.isFinite(place.rating) ? place.rating : null,
      reviewCount: Number.isFinite(place.userRatingCount) ? place.userRatingCount : 0,
      primaryType: place.primaryType ?? "",
      types: place.types ?? [],
      googleMapsUri: place.googleMapsURI ?? "",
    }];
  });
}
