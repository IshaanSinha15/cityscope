package com.cityscope.cityscope.service;

import com.cityscope.cityscope.dto.NeighborhoodResponse;
import com.cityscope.cityscope.dto.AccessibilityIndicator;
import com.cityscope.cityscope.dto.PlaceResponse;
import com.cityscope.cityscope.dto.PlaceReviewSummary;
import com.cityscope.cityscope.entity.Neighborhood;
import com.cityscope.cityscope.entity.Place;
import com.cityscope.cityscope.enums.PlaceCategory;
import com.cityscope.cityscope.exception.ResourceNotFoundException;
import com.cityscope.cityscope.repository.NeighborhoodRepository;
import com.cityscope.cityscope.repository.NeighborhoodReviewRepository;
import com.cityscope.cityscope.repository.PlaceRepository;
import com.cityscope.cityscope.repository.PlaceReviewRepository;
import com.cityscope.cityscope.util.GeoDistance;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NeighborhoodService {
    private final NeighborhoodRepository neighborhoodRepository;
    private final NeighborhoodReviewRepository reviewRepository;
    private final PlaceRepository placeRepository;
    private final PlaceReviewRepository placeReviewRepository;

    public NeighborhoodService(
            NeighborhoodRepository neighborhoodRepository,
            NeighborhoodReviewRepository reviewRepository,
            PlaceRepository placeRepository,
            PlaceReviewRepository placeReviewRepository) {
        this.neighborhoodRepository = neighborhoodRepository;
        this.reviewRepository = reviewRepository;
        this.placeRepository = placeRepository;
        this.placeReviewRepository = placeReviewRepository;
    }

    @Transactional(readOnly = true)
    public List<NeighborhoodResponse> list(String search) {
        List<Place> places = placeRepository.findAll();
        Map<Long, PlaceReviewSummary> reviewSummaries = reviewSummaries(places);
        return neighborhoodRepository.findAllByOrderByNameAsc().stream()
                .filter(neighborhood -> search == null || search.isBlank()
                        || neighborhood.getName().toLowerCase(Locale.ROOT)
                                .contains(search.trim().toLowerCase(Locale.ROOT)))
                .map(neighborhood -> toResponse(neighborhood, places, reviewSummaries))
                .toList();
    }

    @Transactional(readOnly = true)
    public NeighborhoodResponse get(Long id) {
        List<Place> places = placeRepository.findAll();
        return toResponse(findNeighborhood(id), places, reviewSummaries(places));
    }

    public Neighborhood findNeighborhood(Long id) {
        return neighborhoodRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Neighborhood was not found."));
    }

    private NeighborhoodResponse toResponse(
            Neighborhood neighborhood,
            List<Place> allPlaces,
            Map<Long, PlaceReviewSummary> reviewSummaries) {
        List<PlaceWithDistance> nearby = allPlaces.stream()
                .filter(place -> "OSM".equals(place.getSource()) || "CITYSCOPE".equals(place.getSource()))
                .map(place -> new PlaceWithDistance(
                        place,
                        GeoDistance.betweenKm(
                                neighborhood.getLatitude(),
                                neighborhood.getLongitude(),
                                place.getLatitude(),
                                place.getLongitude())))
                .filter(place -> place.distanceKm() <= 3.0)
                .sorted((first, second) -> Double.compare(first.distanceKm(), second.distanceKm()))
                .toList();

        List<AccessibilityIndicator> indicators = List.of(
                indicator("Healthcare", nearby, Set.of(PlaceCategory.HOSPITAL, PlaceCategory.CLINIC, PlaceCategory.PHARMACY)),
                indicator("Public transport", nearby, Set.of(PlaceCategory.TRANSIT, PlaceCategory.BUS_STOP,
                        PlaceCategory.METRO_STATION, PlaceCategory.RAILWAY_STATION)),
                indicator("Public amenities", nearby, Set.of(PlaceCategory.PUBLIC_TOILET, PlaceCategory.ATM,
                        PlaceCategory.DRINKING_WATER)),
                indicator("Recreation", nearby, Set.of(PlaceCategory.PARK, PlaceCategory.PLAYGROUND, PlaceCategory.GYM)),
                indicator("Education", nearby, Set.of(PlaceCategory.SCHOOL, PlaceCategory.COLLEGE, PlaceCategory.LIBRARY)),
                indicator("Food and shopping", nearby, Set.of(PlaceCategory.CAFE, PlaceCategory.RESTAURANT,
                        PlaceCategory.BAKERY, PlaceCategory.SUPERMARKET, PlaceCategory.GROCERY,
                        PlaceCategory.SHOPPING_CENTRE)));
        List<Double> availableScores = indicators.stream()
                .map(AccessibilityIndicator::score)
                .filter(score -> score != null)
                .toList();
        Double livabilityScore = availableScores.isEmpty()
                ? null
                : Math.round(availableScores.stream().mapToDouble(Double::doubleValue).average().orElseThrow()) * 1.0;
        int dataCoveragePercent = (int) Math.round(100.0 * availableScores.size() / indicators.size());
        long reviewCount = reviewRepository.countByNeighborhoodId(neighborhood.getId());
        Double communityRating = reviewCount >= 3
                ? reviewRepository.findAverageRatingByNeighborhoodId(neighborhood.getId())
                : null;
        List<PlaceResponse> nearbyPlaces = nearby.stream()
                .limit(20)
                .map(place -> toPlaceResponse(
                        place.place(),
                        place.distanceKm(),
                        neighborhood,
                        reviewSummaries.get(place.place().getId())))
                .toList();
        var dataUpdatedAt = nearby.stream()
                .filter(place -> "OSM".equals(place.place().getSource()))
                .map(place -> place.place().getSourceUpdatedAt())
                .filter(updatedAt -> updatedAt != null)
                .max(java.time.LocalDateTime::compareTo)
                .orElse(null);
        String dataSource = nearby.stream().anyMatch(place -> "OSM".equals(place.place().getSource()))
                ? "OpenStreetMap; accessibility uses approximate 3 km neighborhood-center distances"
                : "No imported OSM data available; neighborhood center is approximate";
        return new NeighborhoodResponse(
                neighborhood.getId(),
                neighborhood.getName(),
                neighborhood.getCity(),
                neighborhood.getDescription(),
                neighborhood.getLatitude(),
                neighborhood.getLongitude(),
                communityRating,
                reviewCount,
                neighborhood.getBoundaryGeoJson(),
                indicators,
                nearbyPlaces,
                livabilityScore,
                dataCoveragePercent,
                dataSource,
                dataUpdatedAt);
    }

    private AccessibilityIndicator indicator(
            String label,
            List<PlaceWithDistance> nearby,
            Set<PlaceCategory> categories) {
        List<PlaceWithDistance> matches = nearby.stream()
                .filter(place -> categories.contains(place.place().getCategory()))
                .toList();
        Double nearest = matches.isEmpty() ? null : matches.get(0).distanceKm();
        Double score = nearest == null ? null : Math.max(0, Math.round(100.0 * (1 - nearest / 3.0))) * 1.0;
        return new AccessibilityIndicator(label, matches.size(), nearest, score);
    }

    private Map<Long, PlaceReviewSummary> reviewSummaries(List<Place> places) {
        List<Long> placeIds = places.stream().map(Place::getId).toList();
        if (placeIds.isEmpty()) return Map.of();
        return placeReviewRepository.summarizeForPlaces(placeIds).stream()
                .collect(Collectors.toMap(PlaceReviewSummary::placeId, Function.identity()));
    }

    private PlaceResponse toPlaceResponse(
            Place place,
            double distanceKm,
            Neighborhood neighborhood,
            PlaceReviewSummary reviewSummary) {
        long reviewCount = reviewSummary == null ? 0 : reviewSummary.reviewCount();
        Double averageRating = reviewCount >= 3 ? reviewSummary.averageRating() : null;
        return new PlaceResponse(
                place.getId(),
                place.getName(),
                place.getCategory(),
                place.getAddress(),
                place.getLatitude(),
                place.getLongitude(),
                neighborhood.getId(),
                neighborhood.getName(),
                Math.round(distanceKm * 10.0) / 10.0,
                place.getOpeningHours(),
                place.getContactPhone(),
                place.getSource() == null ? "CITYSCOPE" : place.getSource(),
                averageRating,
                reviewCount);
    }

    private record PlaceWithDistance(Place place, double distanceKm) {}
}
