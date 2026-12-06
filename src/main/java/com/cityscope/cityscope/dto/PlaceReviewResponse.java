package com.cityscope.cityscope.dto;

import com.cityscope.cityscope.enums.PlaceCategory;
import java.time.LocalDateTime;

public record PlaceReviewResponse(
        Long id,
        Long placeId,
        String googlePlaceId,
        String placeName,
        PlaceCategory placeCategory,
        Long userId,
        String reviewerName,
        int rating,
        String reviewText,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
