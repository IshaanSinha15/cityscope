package com.cityscope.cityscope.service;

import com.cityscope.cityscope.dto.PlaceRequest;
import com.cityscope.cityscope.dto.PlaceResponse;
import com.cityscope.cityscope.dto.PlaceReviewSummary;
import com.cityscope.cityscope.entity.Neighborhood;
import com.cityscope.cityscope.entity.Place;
import com.cityscope.cityscope.enums.PlaceCategory;
import com.cityscope.cityscope.exception.ResourceNotFoundException;
import com.cityscope.cityscope.repository.NeighborhoodRepository;
import com.cityscope.cityscope.repository.PlaceRepository;
import com.cityscope.cityscope.repository.PlaceReviewRepository;
import com.cityscope.cityscope.util.GeoDistance;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlaceService {
    private final PlaceRepository placeRepository;
    private final PlaceReviewRepository placeReviewRepository;
    private final NeighborhoodRepository neighborhoodRepository;

    public PlaceService(
            PlaceRepository placeRepository,
            PlaceReviewRepository placeReviewRepository,
            NeighborhoodRepository neighborhoodRepository) {
        this.placeRepository = placeRepository;
        this.placeReviewRepository = placeReviewRepository;
        this.neighborhoodRepository = neighborhoodRepository;
    }

    @Transactional(readOnly = true)
    public List<PlaceResponse> list(
            PlaceCategory category,
            Double latitude,
            Double longitude,
            Double radiusKm) {
        boolean hasLatitude = latitude != null;
        boolean hasLongitude = longitude != null;
        if (hasLatitude != hasLongitude) {
            throw new IllegalArgumentException("Provide both latitude and longitude for distance filtering.");
        }
        if (hasLatitude && (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)) {
            throw new IllegalArgumentException("Coordinates are outside the valid latitude/longitude range.");
        }
        if (radiusKm != null && (!hasLatitude || radiusKm <= 0 || radiusKm > 100)) {
            throw new IllegalArgumentException("Distance filtering requires coordinates and a radius from 0 to 100 km.");
        }

        List<Place> places = placeRepository.findAll();
        Map<Long, PlaceReviewSummary> reviewSummaries = reviewSummaries(places);
        return places.stream()
                .filter(place -> category == null || place.getCategory() == category)
                .map(place -> toResponse(place, latitude, longitude, reviewSummaries.get(place.getId())))
                .filter(place -> radiusKm == null || place.distanceKm() <= radiusKm)
                .sorted((first, second) -> {
                    if (first.distanceKm() == null) {
                        return second.distanceKm() == null ? first.name().compareToIgnoreCase(second.name()) : 1;
                    }
                    return second.distanceKm() == null
                            ? -1
                            : Double.compare(first.distanceKm(), second.distanceKm());
                })
                .toList();
    }

    @Transactional
    public PlaceResponse create(PlaceRequest request) {
        Place place = new Place();
        place.setName(request.name().trim());
        place.setCategory(request.category());
        place.setAddress(request.address() == null ? null : request.address().trim());
        place.setOpeningHours(request.openingHours());
        place.setContactPhone(request.contactPhone());
        place.setLatitude(request.latitude());
        place.setLongitude(request.longitude());
        if (request.neighborhoodId() != null) {
            Neighborhood neighborhood = neighborhoodRepository.findById(request.neighborhoodId())
                    .orElseThrow(() -> new ResourceNotFoundException("Neighborhood was not found."));
            place.setNeighborhood(neighborhood);
        }
        return toResponse(placeRepository.save(place), null, null, null);
    }

    private Map<Long, PlaceReviewSummary> reviewSummaries(List<Place> places) {
        List<Long> placeIds = places.stream().map(Place::getId).toList();
        if (placeIds.isEmpty()) return Map.of();
        return placeReviewRepository.summarizeForPlaces(placeIds).stream()
                .collect(Collectors.toMap(PlaceReviewSummary::placeId, Function.identity()));
    }

    private PlaceResponse toResponse(
            Place place,
            Double originLatitude,
            Double originLongitude,
            PlaceReviewSummary reviewSummary) {
        Double distance = originLatitude == null
                ? null
                : GeoDistance.betweenKm(originLatitude, originLongitude, place.getLatitude(), place.getLongitude());
        Neighborhood neighborhood = place.getNeighborhood();
        long reviewCount = reviewSummary == null ? 0 : reviewSummary.reviewCount();
        Double averageRating = reviewCount >= 3 ? reviewSummary.averageRating() : null;
        return new PlaceResponse(
                place.getId(),
                place.getName(),
                place.getCategory(),
                place.getAddress(),
                place.getLatitude(),
                place.getLongitude(),
                neighborhood == null ? null : neighborhood.getId(),
                neighborhood == null ? null : neighborhood.getName(),
                distance == null ? null : Math.round(distance * 10.0) / 10.0,
                place.getOpeningHours(),
                place.getContactPhone(),
                place.getSource() == null ? "CITYSCOPE" : place.getSource(),
                averageRating,
                reviewCount);
    }

}
