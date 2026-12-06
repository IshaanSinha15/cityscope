package com.cityscope.cityscope.controller;

import com.cityscope.cityscope.dto.NeighborhoodResponse;
import com.cityscope.cityscope.dto.ReviewRequest;
import com.cityscope.cityscope.dto.ReviewResponse;
import com.cityscope.cityscope.service.NeighborhoodService;
import com.cityscope.cityscope.service.ReviewService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/neighborhoods")
public class NeighborhoodController {
    private final NeighborhoodService neighborhoodService;
    private final ReviewService reviewService;

    public NeighborhoodController(NeighborhoodService neighborhoodService, ReviewService reviewService) {
        this.neighborhoodService = neighborhoodService;
        this.reviewService = reviewService;
    }

    @GetMapping
    public List<NeighborhoodResponse> list(@RequestParam(required = false) String search) {
        return neighborhoodService.list(search);
    }

    @GetMapping("/{id}")
    public NeighborhoodResponse get(@PathVariable Long id) {
        return neighborhoodService.get(id);
    }

    @GetMapping("/{id}/reviews")
    public List<ReviewResponse> listReviews(@PathVariable Long id) {
        return reviewService.list(id);
    }

    @PostMapping("/{id}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse createReview(
            @PathVariable Long id,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        return reviewService.create(id, authentication.getName(), request);
    }
}
