import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import GoogleMapCanvas from "./GoogleMapCanvas";
import MapDiscoveryToolbar from "./MapDiscoveryToolbar";
import SidebarPanel from "./SidebarPanel";
import {
  BENGALURU_CENTER,
  GOOGLE_MAPS_API_KEY,
  MAP_ATTRIBUTION,
  MAP_TILE_URL,
} from "../constants/map";
import {
  communityHeatColor,
  GOOGLE_RATING_GRADIENT,
  googleRatingFor,
  isSociety,
  LOCATION_MARKER_COLOR,
  NEIGHBORHOOD_MARKER_COLOR,
  placeMarkerColor,
  UNRATED_PLACE_COLOR,
} from "../constants/mapMarkers";

const LOCAL_RESULT_LIMIT = 500;
const LOCAL_MARKER_LIMIT = 120;

function selectLocalResults(places, center) {
  if (places.length <= LOCAL_MARKER_LIMIT) return places;

  const longitudeScale = Math.cos(center.latitude * Math.PI / 180);
  const distanceSquared = (place) => (place.latitude - center.latitude) ** 2
    + ((place.longitude - center.longitude) * longitudeScale) ** 2;
  return [...places]
    .sort((first, second) => distanceSquared(first) - distanceSquared(second))
    .slice(0, LOCAL_RESULT_LIMIT);
}

const placeMarkerIcon = L.divIcon({
  className: "place-marker",
  html: '<span class="place-marker__dot"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

const societyMarkerIcon = L.divIcon({
  className: "society-marker",
  html: '<span class="society-marker__dot"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function MapFocus({ origin, selected }) {
  const map = useMap();
  const center = origin ?? selected;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width && entry.contentRect.height) {
        map.invalidateSize({ debounceMoveend: true });
      }
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (center) {
      map.setView([center.latitude, center.longitude], origin ? 14 : 12, { animate: false });
    }
  }, [center, map, origin]);

  return null;
}

function OpenStreetMapFallback({
  neighborhoods,
  localPlaces,
  selected,
  origin,
  showCommunityHeatmap,
  onSelectNeighborhood,
  onSelectPlace,
}) {
  const center = origin
    ? [origin.latitude, origin.longitude]
    : selected
      ? [selected.latitude, selected.longitude]
      : BENGALURU_CENTER;

  return (
    <MapContainer center={center} zoom={origin ? 14 : 12} scrollWheelZoom className="city-map">
      <MapFocus origin={origin} selected={selected} />
      <TileLayer attribution={MAP_ATTRIBUTION} url={MAP_TILE_URL} />
      {neighborhoods.map((neighborhood) => (
        <Fragment key={neighborhood.id}>
          {showCommunityHeatmap && neighborhood.reviewCount >= 3 && neighborhood.averageRating != null && (
            <Circle
              center={[neighborhood.latitude, neighborhood.longitude]}
              fillColor={communityHeatColor(neighborhood.averageRating)}
              fillOpacity={0.16}
              interactive={false}
              radius={Math.min(350 + neighborhood.reviewCount * 75, 1800)}
              stroke={false}
            />
          )}
          <CircleMarker
            center={[neighborhood.latitude, neighborhood.longitude]}
            radius={selected?.id === neighborhood.id ? 9 : 6}
            pathOptions={{ color: NEIGHBORHOOD_MARKER_COLOR, fillColor: "#ffffff", fillOpacity: 1, weight: 2 }}
            eventHandlers={{ click: () => onSelectNeighborhood(neighborhood) }}
          >
            <Popup>
              <strong>{neighborhood.name}</strong><br />
              {neighborhood.reviewCount < 3 || neighborhood.averageRating == null
                ? `${neighborhood.reviewCount} community safety reviews; insufficient data for a score`
                : `${neighborhood.averageRating.toFixed(1)} / 5 community-reported safety rating (not official data)`}
            </Popup>
          </CircleMarker>
        </Fragment>
      ))}
      {localPlaces.map((place) => (
        <Fragment key={place.id}>
          {showCommunityHeatmap
            && isSociety(place)
            && place.communityReviewCount >= 3
            && place.averageCommunityRating != null && (
              <Circle
                center={[place.latitude, place.longitude]}
                fillColor={communityHeatColor(place.averageCommunityRating)}
                fillOpacity={0.16}
                radius={Math.min(250 + place.communityReviewCount * 60, 900)}
                stroke={false}
              />
            )}
          <Marker
            eventHandlers={{ click: () => onSelectPlace(place) }}
            key={`marker-${place.id}`}
            position={[place.latitude, place.longitude]}
            icon={isSociety(place) ? societyMarkerIcon : placeMarkerIcon}
          >
            <Popup>
              <strong>{place.name}</strong><br />
              {place.category.replaceAll("_", " ").toLowerCase()}
              {place.address && <><br />{place.address}</>}
              {place.communityReviewCount >= 3 && place.averageCommunityRating != null && (
                <><br />★ {place.averageCommunityRating.toFixed(1)} community safety rating</>
              )}
            </Popup>
          </Marker>
        </Fragment>
      ))}
      {origin && (
        <CircleMarker
          center={[origin.latitude, origin.longitude]}
          radius={8}
          pathOptions={{ color: LOCATION_MARKER_COLOR, fillColor: "#ffffff", fillOpacity: 1, weight: 2 }}
        >
          <Popup>Your location</Popup>
        </CircleMarker>
      )}
    </MapContainer>
  );
}

export default function NeighborhoodMap({
  neighborhoods,
  googlePlaces,
  localPlaces,
  selected,
  origin,
  searchArea,
  googleEnabled,
  mapError,
  onMapError,
  minimumRating,
  onMinimumRatingChange,
  radiusKm,
  onRadiusChange,
  onUseLocation,
  onSearch,
  locating,
  searching,
  searchError,
  onSelectNeighborhood,
  onSelectPlace,
  neighborhoodPanel,
  detailPanel,
  nearbyOpen,
  onToggleNearby,
  mobileView,
  mapExpanded,
  onToggleMap,
  children,
}) {
  const [showCommunityHeatmap, setShowCommunityHeatmap] = useState(true);
  const [activePlace, setActivePlace] = useState(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [resultLimit, setResultLimit] = useState(8);
  const useGoogleMap = googleEnabled;
  const normalizedPlaceQuery = placeQuery.trim().toLowerCase();
  const hasOsmData = neighborhoods.some((neighborhood) =>
    neighborhood.dataSource?.includes("OpenStreetMap"))
    || localPlaces.some((place) => place.source === "OSM");
  const visibleGooglePlaces = useMemo(() => (useGoogleMap ? googlePlaces : []).filter((place) =>
    !normalizedPlaceQuery || `${place.name} ${place.address}`.toLowerCase().includes(normalizedPlaceQuery)),
  [googlePlaces, normalizedPlaceQuery, useGoogleMap]);
  const matchingLocalPlaces = useMemo(() => localPlaces.filter((place) =>
    !normalizedPlaceQuery || `${place.name} ${place.address ?? ""}`.toLowerCase().includes(normalizedPlaceQuery)),
  [localPlaces, normalizedPlaceQuery]);
  const localResults = useMemo(() => {
    const center = searchArea ?? origin ?? selected ?? { latitude: BENGALURU_CENTER[0], longitude: BENGALURU_CENTER[1] };
    return selectLocalResults(matchingLocalPlaces, center);
  }, [matchingLocalPlaces, origin, searchArea, selected]);
  const localMarkers = useMemo(() => {
    const markers = localResults.slice(0, LOCAL_MARKER_LIMIT);
    const focusedPlace = localResults.find((place) => place.id === activePlace?.id);
    return focusedPlace && !markers.includes(focusedPlace)
      ? [...markers.slice(0, -1), focusedPlace]
      : markers;
  }, [activePlace?.id, localResults]);
  const visiblePlaces = [...visibleGooglePlaces, ...localResults];
  const mapPlaceCount = visibleGooglePlaces.length + localMarkers.length;
  const matchingPlaceCount = visibleGooglePlaces.length + matchingLocalPlaces.length;
  const selectPlace = useCallback((place) => {
    setActivePlace(place);
    onSelectPlace(place);
  }, [onSelectPlace]);

  return (
    <div
      className="workspace-body"
      data-mobile-view={mobileView}
      style={{
        "--unrated-place-color": UNRATED_PLACE_COLOR,
        "--neighborhood-marker-color": NEIGHBORHOOD_MARKER_COLOR,
        "--location-marker-color": LOCATION_MARKER_COLOR,
      }}
    >
      {children}
      <aside aria-label="Map and local information" className="workspace-sidebar">
        <section className="map-column" aria-labelledby="map-heading">
          <div className="map-toolbar">
            <div>
              <h2 id="map-heading">Map</h2>
              <p>{searchArea?.name ?? (origin ? "Near your location" : "Bengaluru, India")}</p>
            </div>
            <div className="map-toolbar__actions">
              <button className="button button--outline" disabled={locating} onClick={onUseLocation} type="button">
                <span aria-hidden="true">◎</span>
                {locating ? "Finding you…" : origin && !searchArea ? "Update location" : "My location"}
              </button>
              <button
                aria-controls="cityscope-map-frame"
                aria-expanded={mapExpanded}
                className="button button--outline"
                onClick={onToggleMap}
                type="button"
              >
                {mapExpanded ? "Shrink map" : "Expand map"}
              </button>
            </div>
          </div>
          <div className="map-frame" id="cityscope-map-frame">
            {useGoogleMap ? (
              <GoogleMapCanvas
                apiKey={GOOGLE_MAPS_API_KEY}
                googlePlaces={visibleGooglePlaces}
                localPlaces={localMarkers}
                neighborhoods={neighborhoods}
                onMapError={onMapError}
                onSelectNeighborhood={onSelectNeighborhood}
                onSelectPlace={selectPlace}
                origin={origin}
                searchArea={searchArea}
                selected={selected}
                showCommunityHeatmap={showCommunityHeatmap}
                activePlace={activePlace}
              />
            ) : (
              <OpenStreetMapFallback
                localPlaces={localMarkers}
                neighborhoods={neighborhoods}
                onSelectNeighborhood={onSelectNeighborhood}
                onSelectPlace={selectPlace}
                origin={origin}
                selected={selected}
                showCommunityHeatmap={showCommunityHeatmap}
              />
            )}
          </div>
          <div className="map-tools">
            {useGoogleMap && (
              <div className="rating-legend">
                <strong>Google place ratings</strong>
                <span className="rating-legend__scale" role="img" aria-label="1 star red, 3 stars yellow, 5 stars green">
                  <i aria-hidden="true" style={{ background: GOOGLE_RATING_GRADIENT }} />
                  <span aria-hidden="true">1</span>
                  <span aria-hidden="true">3</span>
                  <span aria-hidden="true">5</span>
                </span>
              </div>
            )}
            <button
              aria-pressed={showCommunityHeatmap}
              className={`heatmap-toggle ${showCommunityHeatmap ? "is-active" : ""}`}
              onClick={() => setShowCommunityHeatmap((visible) => !visible)}
              type="button"
            >
              <span className="heatmap-toggle__swatch" />
              Community heatmap
            </button>
            <div className="map-legend" aria-label="Map legend">
              <span><i className="legend-place" />No Google rating</span>
              <span><i className="legend-dot" />Neighborhood</span>
              <span><i className="legend-society" />Society</span>
              {origin && <span><i className="legend-location" />Your location</span>}
            </div>
          </div>
          {(searchError || mapError) && (
            <p className="map-status map-status--error" role="alert">
              {mapError ? `${mapError} Showing OpenStreetMap and CityScope places.` : searchError}
            </p>
          )}
          <div className="map-footer">
            <span>
              <strong>{mapPlaceCount.toLocaleString()}</strong>
              {mapPlaceCount < matchingPlaceCount && ` of ${matchingPlaceCount.toLocaleString()}`} places on map
            </span>
            {useGoogleMap && hasOsmData && (
              <a className="osm-attribution" href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">
                © OpenStreetMap contributors
              </a>
            )}
          </div>
          {useGoogleMap && (
            <p className="location-disclosure">
              Nearby Google searches use the area you choose or your shared location. CityScope does not save it.
            </p>
          )}
        </section>
        <div className="workspace-panels">
          {neighborhoodPanel}
          <SidebarPanel count={visiblePlaces.length} onToggle={onToggleNearby} open={nearbyOpen} title="Nearby places">
            <MapDiscoveryToolbar
              hasGoogleKey={useGoogleMap}
              hasSearchCenter={Boolean(searchArea || origin)}
              minimumRating={minimumRating}
              onMinimumRatingChange={onMinimumRatingChange}
              onRadiusChange={onRadiusChange}
              onPlaceQueryChange={(value) => {
                setPlaceQuery(value);
                setResultLimit(8);
              }}
              onSearch={onSearch}
              placeQuery={placeQuery}
              radiusKm={radiusKm}
              searching={searching}
            />
            {searching && <p className="map-status" role="status">Finding places around you…</p>}
            {visiblePlaces.length ? (
              <div className="nearby-results">
                <ol>
                  {visiblePlaces.slice(0, resultLimit).map((place) => {
                    const googleRating = googleRatingFor(place);
                    return (
                      <li key={`${place.source ?? "CITYSCOPE"}-${place.id}`}>
                        <button className="nearby-result" onClick={() => selectPlace(place)} type="button">
                          <span
                            aria-hidden="true"
                            className={`nearby-result__icon ${isSociety(place) ? "is-society" : ""}`}
                            style={{ "--place-marker-color": placeMarkerColor(place) }}
                          />
                          <span className="nearby-result__copy">
                            <strong>{place.name}</strong>
                            <small>
                              {place.address
                                || place.primaryType?.replaceAll("_", " ")
                                || place.category?.replaceAll("_", " ")
                                || "Nearby place"}
                            </small>
                          </span>
                          {googleRating != null && (
                            <span className="nearby-result__rating">★ {googleRating.toFixed(1)}</span>
                          )}
                          {place.source !== "GOOGLE"
                            && place.communityReviewCount >= 3
                            && place.averageCommunityRating != null && (
                              <span className="nearby-result__rating">
                                ★ {place.averageCommunityRating.toFixed(1)}
                              </span>
                            )}
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {visiblePlaces.length > resultLimit && (
                  <button className="button button--outline nearby-results__more" onClick={() => setResultLimit((limit) => limit + 8)} type="button">
                    Show more places
                  </button>
                )}
                {visibleGooglePlaces.length > 0 && <p className="google-attribution" translate="no">Google Maps</p>}
              </div>
            ) : (
              !searching && <p className="empty-copy">No places match these filters.</p>
            )}
          </SidebarPanel>
          {detailPanel}
        </div>
      </aside>
    </div>
  );
}
