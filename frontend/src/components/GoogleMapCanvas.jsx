import { useEffect, useRef, useState } from "react";
import {
  communityHeatColor,
  googleRatingFor,
  isSociety,
  LOCATION_MARKER_COLOR,
  NEIGHBORHOOD_MARKER_COLOR,
  placeMarkerColor,
} from "../constants/mapMarkers";
import { loadGoogleMaps } from "../services/googleMaps";

const DIAMOND_PATH = "M 0,-1 L 1,0 L 0,1 L -1,0 Z";

function coordinates(item) {
  return { lat: item.latitude, lng: item.longitude };
}

function placeMarkerKey(place) {
  return `place-${place.source}-${place.id}`;
}

function markerIcon(path, color, scale, strokeColor = "#ffffff") {
  return {
    path,
    scale,
    fillColor: color,
    fillOpacity: 1,
    strokeColor,
    strokeWeight: 2,
  };
}

function infoContent(title, detail, rating, reviewCount, link) {
  const content = document.createElement("div");
  content.className = "google-info";

  const heading = document.createElement("strong");
  heading.textContent = title;
  content.appendChild(heading);

  if (detail) {
    const address = document.createElement("p");
    address.textContent = detail;
    content.appendChild(address);
  }

  if (rating != null) {
    const score = document.createElement("p");
    score.textContent = `★ ${rating.toFixed(1)} · ${reviewCount} Google ratings`;
    content.appendChild(score);
  }

  if (link) {
    const source = document.createElement("a");
    source.href = link;
    source.target = "_blank";
    source.rel = "noreferrer";
    source.textContent = "View on Google Maps";
    content.appendChild(source);
  }

  return content;
}

export default function GoogleMapCanvas({
  apiKey,
  neighborhoods,
  googlePlaces,
  localPlaces,
  selected,
  origin,
  searchArea,
  activePlace,
  showCommunityHeatmap,
  onSelectNeighborhood,
  onSelectPlace,
  onMapError,
}) {
  const elementRef = useRef(null);
  const mapRef = useRef(null);
  const markerRefs = useRef(new Map());
  const overlaysRef = useRef([]);
  const infoWindowRef = useRef(null);
  const [mapsApi, setMapsApi] = useState(null);

  useEffect(() => {
    let active = true;
    const previousAuthFailure = window.gm_authFailure;
    const onAuthFailure = () => {
      if (active) onMapError("Google Maps could not authenticate. Check the API key, billing, and allowed referrers.");
      previousAuthFailure?.();
    };
    window.gm_authFailure = onAuthFailure;

    loadGoogleMaps(apiKey)
      .then(async (maps) => {
        const [{ Map, InfoWindow, Circle }, { SymbolPath }] = await Promise.all([
          maps.importLibrary("maps"),
          maps.importLibrary("core"),
        ]);
        if (!active || !elementRef.current) return;

        const initialCenter = searchArea ?? origin ?? selected ?? { latitude: 12.9716, longitude: 77.5946 };
        const map = new Map(elementRef.current, {
          center: coordinates(initialCenter),
          zoom: searchArea || origin ? 14 : 12,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
        });

        mapRef.current = map;
        infoWindowRef.current = new InfoWindow();
        setMapsApi({ Map, InfoWindow, Circle, Marker: maps.Marker, SymbolPath });
      })
      .catch((error) => {
        if (active) onMapError(error.message);
      });

    return () => {
      active = false;
      if (window.gm_authFailure === onAuthFailure) {
        window.gm_authFailure = previousAuthFailure;
      }
      infoWindowRef.current?.close();
      markerRefs.current.forEach((marker) => marker.setMap(null));
      markerRefs.current.clear();
      overlaysRef.current.forEach((overlay) => overlay.setMap(null));
      overlaysRef.current = [];
      mapRef.current = null;
    };
  }, [apiKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapsApi) return;

    const center = searchArea ?? origin ?? selected;
    if (center) {
      if (searchArea) infoWindowRef.current?.close();
      map.panTo(coordinates(center));
      map.setZoom(searchArea || origin ? 14 : 12);
    }
  }, [mapsApi, origin, searchArea, selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapsApi) return;

    markerRefs.current.forEach((marker) => marker.setMap(null));
    markerRefs.current.clear();
    overlaysRef.current.forEach((overlay) => overlay.setMap(null));
    overlaysRef.current = [];

    const { Circle, Marker, SymbolPath } = mapsApi;
    const infoWindow = infoWindowRef.current;
    const addMarker = (key, item, title, icon, detail, rating, reviewCount, link, onClick) => {
      const marker = new Marker({
        map,
        position: coordinates(item),
        title: rating == null ? title : `${title} · ${rating.toFixed(1)} Google rating`,
        icon,
      });
      marker.addListener("click", () => {
        onClick?.();
        infoWindow.setContent(infoContent(title, detail, rating, reviewCount, link));
        infoWindow.open({ map, anchor: marker });
      });
      markerRefs.current.set(key, marker);
    };

    if (showCommunityHeatmap) {
      neighborhoods
        .filter((neighborhood) => neighborhood.reviewCount >= 3 && neighborhood.averageRating != null)
        .forEach((neighborhood) => {
          const color = communityHeatColor(neighborhood.averageRating);
          const radius = Math.min(350 + neighborhood.reviewCount * 75, 1800);
          [1, 0.68, 0.36].forEach((scale, index) => {
            overlaysRef.current.push(new Circle({
              map,
              center: coordinates(neighborhood),
              radius: radius * scale,
              strokeOpacity: 0,
              fillColor: color,
              fillOpacity: [0.07, 0.1, 0.15][index],
              clickable: false,
            }));
          });
        });
      localPlaces
        .filter(isSociety)
          .filter((place) => place.communityReviewCount >= 3 && place.averageCommunityRating != null)
          .forEach((place) => {
            const color = communityHeatColor(place.averageCommunityRating);
            const radius = Math.min(250 + place.communityReviewCount * 60, 900);
            [1, 0.62].forEach((scale, index) => {
              overlaysRef.current.push(new Circle({
                map,
                center: coordinates(place),
                radius: radius * scale,
                strokeOpacity: 0,
                fillColor: color,
                fillOpacity: index === 0 ? 0.08 : 0.17,
                clickable: false,
              }));
            });
          });
      googlePlaces
        .filter(isSociety)
        .filter((place) => place.communityReviewCount >= 3 && place.averageCommunityRating != null)
        .forEach((place) => {
          const color = communityHeatColor(place.averageCommunityRating);
          const radius = Math.min(250 + place.communityReviewCount * 60, 900);
          [1, 0.62].forEach((scale, index) => {
            overlaysRef.current.push(new Circle({
              map,
              center: coordinates(place),
              radius: radius * scale,
              strokeOpacity: 0,
              fillColor: color,
              fillOpacity: index === 0 ? 0.08 : 0.17,
              clickable: false,
            }));
          });
        });
    }

    neighborhoods.forEach((neighborhood) => {
      const isSelected = selected?.id === neighborhood.id;
      addMarker(
        `neighborhood-${neighborhood.id}`,
        neighborhood,
        neighborhood.name,
        markerIcon(SymbolPath.CIRCLE, "#ffffff", isSelected ? 10 : 7, NEIGHBORHOOD_MARKER_COLOR),
        neighborhood.reviewCount < 3 || neighborhood.averageRating == null
          ? "Approximate neighborhood center · insufficient community safety reviews for a score"
          : `${neighborhood.averageRating.toFixed(1)} / 5 community-reported safety rating (not official data)`,
        null,
        neighborhood.reviewCount,
        "",
        () => onSelectNeighborhood(neighborhood),
      );
    });

    googlePlaces.forEach((place) => {
      const society = isSociety(place);
      const hasCommunityScore = place.communityReviewCount >= 3
        && place.averageCommunityRating != null;
      addMarker(
        placeMarkerKey(place),
        place,
        place.name,
        markerIcon(society ? DIAMOND_PATH : SymbolPath.CIRCLE, placeMarkerColor(place), society ? 9 : 8),
        [
          place.address,
          hasCommunityScore
            ? `${place.averageCommunityRating.toFixed(1)} / 5 CityScope safety rating (${place.communityReviewCount} reviews)`
            : "",
        ].filter(Boolean).join(" · "),
        googleRatingFor(place),
        place.reviewCount,
        place.googleMapsUri,
        () => onSelectPlace(place),
      );
    });

    localPlaces.forEach((place) => {
      const society = isSociety(place);
      const communityRatingIsReliable = place.communityReviewCount >= 3
        && place.averageCommunityRating != null;
      const detail = [
        place.address,
        communityRatingIsReliable
          ? `${place.averageCommunityRating.toFixed(1)} / 5 community safety rating (${place.communityReviewCount} reviews)`
          : society
            ? "Community safety score requires at least 3 reviews"
            : "",
      ].filter(Boolean).join(" · ");
      addMarker(
        placeMarkerKey(place),
        place,
        place.name,
        markerIcon(society ? DIAMOND_PATH : SymbolPath.CIRCLE, placeMarkerColor(place), society ? 8 : 7),
        detail,
        null,
        0,
        "",
        () => onSelectPlace(place),
      );
    });

    if (origin) {
      const marker = new Marker({
        map,
        position: coordinates(origin),
        title: "Your location",
        icon: markerIcon(SymbolPath.CIRCLE, "#ffffff", 9, LOCATION_MARKER_COLOR),
      });
      markerRefs.current.set("cityscope-user-location", marker);
    }
  }, [
    googlePlaces,
    localPlaces,
    mapsApi,
    neighborhoods,
    onSelectNeighborhood,
    onSelectPlace,
    origin,
    selected,
    showCommunityHeatmap,
  ]);

  useEffect(() => {
    const placeMarker = activePlace && markerRefs.current.get(placeMarkerKey(activePlace));
    if (!placeMarker || !mapRef.current) return;

    mapRef.current.panTo(placeMarker.getPosition());
    infoWindowRef.current.setContent(infoContent(
      activePlace.name,
      activePlace.address,
      googleRatingFor(activePlace),
      activePlace.reviewCount,
      activePlace.googleMapsUri,
    ));
    infoWindowRef.current.open({ map: mapRef.current, anchor: placeMarker });
  }, [activePlace, mapsApi]);

  return <div aria-label="Google map of neighborhoods and nearby places" className="google-map" ref={elementRef} />;
}
