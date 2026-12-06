package com.cityscope.cityscope.dto;

import java.time.LocalDateTime;

public record ReviewResponse(
        Long id,
        Long neighborhoodId,
        Long userId,
        String reviewerName,
        int rating,
        String reviewText,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
