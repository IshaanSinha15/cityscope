package com.cityscope.cityscope.dto;

import com.cityscope.cityscope.enums.PlaceCategory;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PlaceRequest(
        @NotBlank @Size(max = 180) String name,
        @NotNull PlaceCategory category,
        @Size(max = 500) String address,
        @Min(-90) @Max(90) double latitude,
        @Min(-180) @Max(180) double longitude,
        Long neighborhoodId,
        @Size(max = 500) String openingHours,
        @Size(max = 80) String contactPhone) {
}
