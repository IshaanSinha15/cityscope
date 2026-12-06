import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "./api";
import AppHeader from "./components/AppHeader";
import AuthScreen from "./components/AuthScreen";
import NeighborhoodCards from "./components/NeighborhoodCards";
import NeighborhoodDetail from "./components/NeighborhoodDetail";
import NeighborhoodMap from "./components/NeighborhoodMap";
import NeighborhoodSidebar from "./components/NeighborhoodSidebar";
import PlaceDetail from "./components/PlaceDetail";
import ReviewHistory from "./components/ReviewHistory";
import SidebarPanel from "./components/SidebarPanel";
import useReviewList from "./hooks/useReviewList";
import { DISCOVERY_MODES, searchGooglePlaces } from "./services/googleMaps";
import { GOOGLE_MAPS_API_KEY } from "./constants/map";

const LOCAL_PLACE_CATEGORIES = {
  cafes: ["CAFE", "RESTAURANT", "BAKERY"],
  hospitals: ["HOSPITAL", "CLINIC", "PHARMACY"],
  schools: ["SCHOOL", "COLLEGE", "LIBRARY"],
  "public-services": ["PUBLIC_TOILET", "ATM", "DRINKING_WATER", "LIBRARY", "OTHER"],
  transit: ["TRANSIT", "BUS_STOP", "METRO_STATION", "RAILWAY_STATION"],
  parks: ["PARK", "PLAYGROUND", "GYM"],
  societies: ["APARTMENT_COMPLEX"],
  family: ["HOSPITAL", "CLINIC", "PHARMACY", "SCHOOL", "PLAYGROUND", "PARK"],
  work: ["TRANSIT", "BUS_STOP", "METRO_STATION", "CAFE", "RESTAURANT"],
};

function distanceKm(origin, destination) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(destination.latitude - origin.latitude);
  const longitudeDelta = radians(destination.longitude - origin.longitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(origin.latitude))
      * Math.cos(radians(destination.latitude))
      * Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [neighborhoods, setNeighborhoods] = useState([]);
  const [googlePlaces, setGooglePlaces] = useState([]);
  const [localPlaces, setLocalPlaces] = useState([]);
  const [selected, setSelected] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [openPanel, setOpenPanel] = useState(null);
  const [mobileView, setMobileView] = useState("list");
  const [mapExpanded, setMapExpanded] = useState(false);
  const [mode, setMode] = useState(DISCOVERY_MODES[0]);
  const [minimumRating, setMinimumRating] = useState(0);
  const [radiusKm, setRadiusKm] = useState(5);
  const [query, setQuery] = useState("");
  const [origin, setOrigin] = useState(null);
  const [searchArea, setSearchArea] = useState(null);
  const [mapError, setMapError] = useState("");
  const [notice, setNotice] = useState("");
  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [placeReviewBusy, setPlaceReviewBusy] = useState(false);
  const [placeReviewNotice, setPlaceReviewNotice] = useState("");
  const [reviewHistoryOpen, setReviewHistoryOpen] = useState(false);
  const [reviewHistoryLoading, setReviewHistoryLoading] = useState(false);
  const [reviewHistoryError, setReviewHistoryError] = useState("");
  const [myNeighborhoodReviews, setMyNeighborhoodReviews] = useState([]);
  const [myPlaceReviews, setMyPlaceReviews] = useState([]);
  const latestSearch = useRef(0);
  const detailToggle = useRef(null);
  const googleEnabled = Boolean(GOOGLE_MAPS_API_KEY) && !mapError;
  const activeArea = googleEnabled ? searchArea : null;
  const searchCenter = activeArea ?? origin;
  const neighborhoodReviewsPath = selected ? `/neighborhoods/${selected.id}/reviews` : null;
  const placeReviewsPath = selectedPlace?.googlePlaceId
    ? `/google-places/${encodeURIComponent(selectedPlace.googlePlaceId)}/reviews`
    : selectedPlace ? `/places/${selectedPlace.id}/reviews` : null;
  const neighborhoodReviews = useReviewList(neighborhoodReviewsPath, user?.id);
  const placeReviews = useReviewList(placeReviewsPath, user?.id);

  const loadNeighborhoods = useCallback(async () => {
    const { data } = await api.get("/neighborhoods");
    setNeighborhoods(data);
    setSelected((current) => current
      ? data.find((neighborhood) => neighborhood.id === current.id) ?? null
      : null);
  }, []);

  const loadPlaces = useCallback(async () => {
    const { data } = await api.get("/places");
    setLocalPlaces(data);
  }, []);

  const openDetails = useCallback(() => {
    setOpenPanel("details");
    setMobileView("map");
    requestAnimationFrame(() => detailToggle.current?.focus());
  }, []);

  const selectNeighborhood = useCallback((neighborhood) => {
    if (searchArea) {
      latestSearch.current += 1;
      setSearchArea(null);
      setQuery("");
      setGooglePlaces([]);
      setSearchError("");
      setSearching(false);
    }
    setSelected(neighborhood);
    setSelectedPlace(null);
    openDetails();
  }, [openDetails, searchArea]);

  const selectPlace = useCallback((place) => {
    setSelectedPlace(place);
    openDetails();
  }, [openDetails]);

  async function searchPlaces(location = searchCenter, searchMode = mode) {
    if (!googleEnabled || !location) return;

    const searchId = ++latestSearch.current;
    setSearching(true);
    setSearchError("");
    try {
      const results = await searchGooglePlaces({
        apiKey: GOOGLE_MAPS_API_KEY,
        location,
        mode: searchMode,
        minimumRating,
        radiusKm,
      });
      if (searchId !== latestSearch.current) return;
      setGooglePlaces(results);
      if (results.length) {
        try {
          const query = new URLSearchParams();
          results.forEach((place) => query.append("placeIds", place.googlePlaceId));
          const { data: summaries } = await api.get(`/google-places/review-summaries?${query.toString()}`);
          const summaryById = new Map(summaries.map((summary) => [summary.googlePlaceId, summary]));
          if (searchId !== latestSearch.current) return;
          setGooglePlaces(results.map((place) => ({
            ...place,
            averageCommunityRating: summaryById.get(place.googlePlaceId)?.averageRating ?? null,
            communityReviewCount: summaryById.get(place.googlePlaceId)?.reviewCount ?? 0,
          })));
        } catch {
          if (searchId === latestSearch.current) {
            setSearchError("Nearby places loaded, but CityScope community safety ratings could not be refreshed.");
          }
        }
      }
    } catch (error) {
      if (searchId !== latestSearch.current) return;
      setSearchError(error.message || "Google Places search failed. Check the Maps API setup and try again.");
      setGooglePlaces([]);
    } finally {
      if (searchId === latestSearch.current) setSearching(false);
    }
  }

  const handleMapError = useCallback((message) => {
    latestSearch.current += 1;
    setMapError(message);
    setGooglePlaces([]);
    setSearching(false);
    setSearchArea(null);
  }, []);

  function openArea(area) {
    if (!googleEnabled) return;
    setSearchArea(area);
    setQuery(area.name);
    setSelected(null);
    setSelectedPlace(null);
    setGooglePlaces([]);
    setMobileView("map");
    setOpenPanel((current) => current === "nearby" ? current : "neighborhoods");
    void searchPlaces(area);
  }

  useEffect(() => {
    async function initialize() {
      try {
        await Promise.all([
          api.get("/auth/me").then(({ data }) => {
            if (data) setUser(data);
          }),
          loadNeighborhoods(),
          loadPlaces(),
        ]);
      } catch {
        setNotice("The CityScope API is unavailable. Start the backend and refresh this page.");
      } finally {
        setReady(true);
      }
    }

    initialize();
  }, [loadNeighborhoods, loadPlaces]);

  useEffect(() => {
    setPlaceReviewNotice("");
  }, [placeReviewsPath]);

  const rankedNeighborhoods = useMemo(() => origin
    ? neighborhoods
      .map((neighborhood) => ({
        ...neighborhood,
        distanceKm: distanceKm(origin, neighborhood),
      }))
      .sort((first, second) => first.distanceKm - second.distanceKm)
    : neighborhoods, [neighborhoods, origin]);
  const neighborhoodQuery = query === activeArea?.name ? "" : query.trim().toLowerCase();
  const visibleNeighborhoods = rankedNeighborhoods.filter((neighborhood) =>
    neighborhood.name.toLowerCase().includes(neighborhoodQuery));

  function searchSavedNeighborhoods(input) {
    const exact = rankedNeighborhoods.find((item) => item.name.toLowerCase() === input.toLowerCase());
    if (exact) {
      selectNeighborhood(exact);
      return;
    }
    setMobileView("list");
    setMapExpanded(false);
    requestAnimationFrame(() => document.getElementById("neighborhood-results-heading")?.focus());
  }

  const visibleLocalPlaces = useMemo(() => {
    const categories = LOCAL_PLACE_CATEGORIES[mode.id];
    return localPlaces.flatMap((place) => {
      const matchesCategory = !categories || categories.includes(place.category);
      const distance = searchCenter ? distanceKm(searchCenter, place) : null;
      const withinRadius = distance == null || distance <= radiusKm;
      const meetsMinimumRating = minimumRating === 0
        || (place.averageCommunityRating != null && place.averageCommunityRating >= minimumRating);
      return matchesCategory && withinRadius && meetsMinimumRating
        ? [{ ...place, distanceKm: distance }]
        : [];
    }).sort((first, second) => {
      if (first.distanceKm == null) return second.distanceKm == null ? first.name.localeCompare(second.name) : 1;
      if (second.distanceKm == null) return -1;
      return first.distanceKm - second.distanceKm;
    });
  }, [localPlaces, minimumRating, mode, searchCenter, radiusKm]);
  const ownReview = neighborhoodReviews.reviews.find((review) => review.userId === user?.id);
  const ownPlaceReview = placeReviews.reviews.find((review) => review.userId === user?.id);

  async function saveReview({ rating, reviewText }) {
    if (!selected || neighborhoodReviews.status !== "ready") return;

    setReviewBusy(true);
    setNotice("");
    try {
      const payload = { rating, reviewText };
      if (ownReview) {
        await api.put(`/reviews/${ownReview.id}`, payload);
      } else {
        await api.post(`/neighborhoods/${selected.id}/reviews`, payload);
      }
      await Promise.all([neighborhoodReviews.refresh(), loadNeighborhoods()]);
      setNotice("Your review has been saved. Thanks for sharing your perspective.");
    } catch (requestError) {
      setNotice(requestError.response?.data?.message ?? "Could not save your review.");
    } finally {
      setReviewBusy(false);
    }
  }

  async function deleteReview() {
    if (!ownReview || !selected) return;

    try {
      await api.delete(`/reviews/${ownReview.id}`);
      await Promise.all([neighborhoodReviews.refresh(), loadNeighborhoods()]);
      setNotice("Your review has been removed.");
    } catch (requestError) {
      setNotice(requestError.response?.data?.message ?? "Could not remove your review.");
    }
  }

  async function savePlaceReview({ rating, reviewText }) {
    if (!selectedPlace || placeReviews.status !== "ready") return;

    setPlaceReviewBusy(true);
    setPlaceReviewNotice("");
    try {
      const payload = { rating, reviewText };
      if (ownPlaceReview) {
        await api.put(`/place-reviews/${ownPlaceReview.id}`, payload);
      } else {
        await api.post(placeReviewsPath, payload);
      }
      await placeReviews.refresh();
      setPlaceReviewNotice("Your safety review has been saved.");
    } catch (requestError) {
      setPlaceReviewNotice(requestError.response?.data?.message ?? "Could not save your place review.");
    } finally {
      setPlaceReviewBusy(false);
    }
  }

  async function deletePlaceReview() {
    if (!ownPlaceReview) return;

    setPlaceReviewNotice("");
    try {
      await api.delete(`/place-reviews/${ownPlaceReview.id}`);
      await placeReviews.refresh();
      setPlaceReviewNotice("Your review has been removed.");
    } catch (requestError) {
      setPlaceReviewNotice(requestError.response?.data?.message ?? "Could not remove your place review.");
    }
  }

  async function openReviewHistory() {
    setReviewHistoryOpen(true);
    setReviewHistoryLoading(true);
    setReviewHistoryError("");
    try {
      const [neighborhoodResponse, placeResponse] = await Promise.all([
        api.get("/reviews/mine"),
        api.get("/place-reviews/mine"),
      ]);
      setMyNeighborhoodReviews(neighborhoodResponse.data);
      setMyPlaceReviews(placeResponse.data);
    } catch (requestError) {
      setReviewHistoryError(requestError.response?.data?.message ?? "Could not load your review history.");
    } finally {
      setReviewHistoryLoading(false);
    }
  }

  async function signOut() {
    try {
      await api.post("/auth/logout");
      setUser(null);
      setMyNeighborhoodReviews([]);
      setMyPlaceReviews([]);
      setReviewHistoryOpen(false);
      setSelectedPlace(null);
    } catch (requestError) {
      setNotice(requestError.response?.data?.message ?? "Could not sign out.");
    }
  }

  async function useMyLocation() {
    if (activeArea && origin) {
      setSearchArea(null);
      setQuery("");
      setSelected(null);
      setSelectedPlace(null);
      setGooglePlaces([]);
      setOpenPanel("neighborhoods");
      void searchPlaces(origin);
      return;
    }
    if (!navigator.geolocation) {
      setSearchError("Location is not available in this browser.");
      return;
    }

    setLocating(true);
    setSearchError("");
    if (navigator.permissions?.query) {
      try {
        const permission = await navigator.permissions.query({ name: "geolocation" });
        if (permission.state === "denied") {
          setLocating(false);
          setSearchError("Location permission is blocked for this site. Allow it in your browser's site settings, then try again.");
          return;
        }
      } catch {
        setLocating(false);
        setSearchError("Could not check the browser's location permission. Check your site settings and try again.");
        return;
      }
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const currentLocation = {
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        setOrigin(currentLocation);
        if (activeArea) {
          setSearchArea(null);
          setQuery("");
          setSelectedPlace(null);
          setGooglePlaces([]);
        }
        const nearest = neighborhoods
          .map((neighborhood) => ({
            neighborhood,
            distance: distanceKm(currentLocation, neighborhood),
          }))
          .sort((first, second) => first.distance - second.distance)[0];
        if (nearest) setSelected(nearest.neighborhood);
        setOpenPanel((current) => current ?? "neighborhoods");
        setLocating(false);
        void searchPlaces(currentLocation);
      },
      (error) => {
        setLocating(false);
        setSearchError(error.code === 1
          ? "Location permission was denied. Allow location access in your browser and try again."
          : error.code === 3
            ? "Location request timed out. Check your device location settings and try again."
            : "Your location is unavailable. Check your device location settings and try again.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  if (!ready) {
    return (
      <main className="loading-screen">
        <span className="brand-mark">C</span>
        <p>Finding your CityScope…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(authenticatedUser) => {
          setUser(authenticatedUser);
          setMapError("");
          setNotice("");
          Promise.all([loadNeighborhoods(), loadPlaces()])
            .catch(() => setNotice("CityScope map data could not be loaded. Refresh the page to try again."));
        }}
        serviceError={notice}
      />
    );
  }

  const togglePanel = (panel) => setOpenPanel((current) => current === panel ? null : panel);
  const toggleMap = () => {
    if (!mapExpanded) {
      setMobileView("map");
      window.scrollTo(0, 0);
    }
    setMapExpanded(!mapExpanded);
  };
  const neighborhoodPanel = (
    <SidebarPanel
      count={rankedNeighborhoods.length}
      onToggle={() => togglePanel("neighborhoods")}
      open={openPanel === "neighborhoods"}
      title="Neighborhoods"
    >
      <NeighborhoodSidebar
        neighborhoods={rankedNeighborhoods}
        origin={origin}
        selectedId={selected?.id}
        onSelect={selectNeighborhood}
      />
    </SidebarPanel>
  );
  const detailPanel = (
    <SidebarPanel buttonRef={detailToggle} onToggle={() => togglePanel("details")} open={openPanel === "details"} title="Details">
      {selectedPlace ? (
        <PlaceDetail
          place={selectedPlace}
          reviews={placeReviews.reviews}
          reviewStatus={placeReviews.status}
          onRetryReviews={placeReviews.retry}
          ownReview={ownPlaceReview}
          userId={user.id}
          busy={placeReviewBusy}
          notice={placeReviewNotice}
          onSaveReview={savePlaceReview}
          onDeleteReview={deletePlaceReview}
          backToNeighborhood={Boolean(selected)}
          onClose={() => {
            setSelectedPlace(null);
            if (!selected) setOpenPanel("nearby");
          }}
        />
      ) : (
        <NeighborhoodDetail
          neighborhood={selected}
          reviews={neighborhoodReviews.reviews}
          reviewStatus={neighborhoodReviews.status}
          onRetryReviews={neighborhoodReviews.retry}
          ownReview={ownReview}
          userId={user.id}
          busy={reviewBusy}
          notice={notice}
          onSelectPlace={selectPlace}
          onSaveReview={saveReview}
          onDeleteReview={deleteReview}
        />
      )}
    </SidebarPanel>
  );

  return (
    <main className="app-shell" data-map-expanded={mapExpanded || undefined}>
      <AppHeader
        user={user}
        onShowReviews={openReviewHistory}
        onSignOut={signOut}
        areaSearch={{
          query,
          googleEnabled,
          selectedAreaName: activeArea?.name,
          onQueryChange: (value) => {
            setQuery(value);
            if (!mapExpanded && !activeArea) setMobileView("list");
          },
          onSelectArea: openArea,
          onSearchSavedNeighborhoods: searchSavedNeighborhoods,
        }}
        mode={mode}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          setSearchError("");
          setOpenPanel("nearby");
          setMobileView("map");
          if (searchCenter) void searchPlaces(searchCenter, nextMode);
        }}
      />
      <div className="workspace">
        <div aria-label="Explore view" className="mobile-view-toggle" role="group">
          <button
            aria-pressed={mobileView === "list"}
            onClick={() => {
              setMapExpanded(false);
              setMobileView("list");
            }}
            type="button"
          >
            Neighborhoods
          </button>
          <button aria-pressed={mobileView === "map"} onClick={() => setMobileView("map")} type="button">Map & places</button>
        </div>
        <NeighborhoodMap
          googlePlaces={googlePlaces}
          neighborhoods={rankedNeighborhoods}
          localPlaces={visibleLocalPlaces}
          selected={selected}
          origin={origin}
          searchArea={activeArea}
          googleEnabled={googleEnabled}
          mapError={mapError}
          onMapError={handleMapError}
          minimumRating={minimumRating}
          onMinimumRatingChange={setMinimumRating}
          radiusKm={radiusKm}
          onRadiusChange={setRadiusKm}
          onUseLocation={useMyLocation}
          onSearch={() => searchPlaces()}
          locating={locating}
          searching={searching}
          searchError={searchError}
          onSelectNeighborhood={selectNeighborhood}
          onSelectPlace={selectPlace}
          neighborhoodPanel={neighborhoodPanel}
          detailPanel={detailPanel}
          nearbyOpen={openPanel === "nearby"}
          onToggleNearby={() => togglePanel("nearby")}
          mobileView={mobileView}
          mapExpanded={mapExpanded}
          onToggleMap={toggleMap}
        >
          <NeighborhoodCards
            hasLocation={Boolean(origin)}
            neighborhoods={visibleNeighborhoods}
            onSelect={selectNeighborhood}
            selectedId={selected?.id}
          />
        </NeighborhoodMap>
      </div>
      {reviewHistoryOpen && (
        <ReviewHistory
          error={reviewHistoryError}
          loading={reviewHistoryLoading}
          neighborhoodReviews={myNeighborhoodReviews}
          neighborhoods={neighborhoods}
          onClose={() => setReviewHistoryOpen(false)}
          onSelectNeighborhood={(neighborhoodId) => {
            const neighborhood = neighborhoods.find((item) => item.id === neighborhoodId);
            if (neighborhood) selectNeighborhood(neighborhood);
          }}
          onSelectPlace={(review) => {
            const place = review.placeId
              ? localPlaces.find((item) => item.id === review.placeId)
              : null;
            selectPlace(place ?? {
              id: review.placeId,
              googlePlaceId: review.googlePlaceId,
              name: review.placeName ?? `Google place ${review.googlePlaceId?.slice(-8) ?? ""}`,
              category: review.placeCategory,
              source: review.googlePlaceId ? "GOOGLE" : "CITYSCOPE",
            });
          }}
          placeReviews={myPlaceReviews}
        />
      )}
    </main>
  );
}
