package com.cityscope.cityscope.dto;

import java.time.LocalDateTime;
import java.util.List;

public record NeighborhoodResponse(
        Long id,
        String name,
        String city,
        String description,
        double latitude,
        double longitude,
        Double averageRating,
        long reviewCount,
        String boundaryGeoJson,
        List<AccessibilityIndicator> accessibility,
        List<PlaceResponse> nearbyPlaces,
        Double livabilityScore,
        int dataCoveragePercent,
        String dataSource,
        LocalDateTime dataUpdatedAt) {
}
