package com.cityscope.cityscope.dto;

import com.cityscope.cityscope.enums.PlaceCategory;

public record PlaceResponse(
        Long id,
        String name,
        PlaceCategory category,
        String address,
        double latitude,
        double longitude,
        Long neighborhoodId,
        String neighborhoodName,
        Double distanceKm,
        String openingHours,
        String contactPhone,
        String source,
        Double averageCommunityRating,
        long communityReviewCount) {
}
