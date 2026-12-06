package com.cityscope.cityscope.dto;

public record AccessibilityIndicator(
        String category,
        long nearbyPlaceCount,
        Double nearestDistanceKm,
        Double score) {
}
