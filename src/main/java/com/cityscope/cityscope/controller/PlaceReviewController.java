package com.cityscope.cityscope.controller;

import com.cityscope.cityscope.dto.PlaceReviewResponse;
import com.cityscope.cityscope.dto.GooglePlaceReviewSummary;
import com.cityscope.cityscope.dto.ReviewRequest;
import com.cityscope.cityscope.service.PlaceReviewService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class PlaceReviewController {
    private final PlaceReviewService reviewService;

    public PlaceReviewController(PlaceReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/google-places/review-summaries")
    public List<GooglePlaceReviewSummary> summarizeGooglePlaces(
            @RequestParam(required = false) List<String> placeIds) {
        return reviewService.summarizeForGooglePlaces(placeIds);
    }

    @GetMapping("/places/{placeId}/reviews")
    public List<PlaceReviewResponse> listForPlace(
            @PathVariable Long placeId,
            @RequestParam(defaultValue = "recent") String sort) {
        return reviewService.listForPlace(placeId, sort);
    }

    @PostMapping("/places/{placeId}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public PlaceReviewResponse createForPlace(
            @PathVariable Long placeId,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        return reviewService.createForPlace(placeId, authentication.getName(), request);
    }

    @GetMapping("/google-places/{googlePlaceId}/reviews")
    public List<PlaceReviewResponse> listForGooglePlace(
            @PathVariable String googlePlaceId,
            @RequestParam(defaultValue = "recent") String sort) {
        return reviewService.listForGooglePlace(googlePlaceId, sort);
    }

    @PostMapping("/google-places/{googlePlaceId}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public PlaceReviewResponse createForGooglePlace(
            @PathVariable String googlePlaceId,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        return reviewService.createForGooglePlace(googlePlaceId, authentication.getName(), request);
    }

    @GetMapping("/place-reviews/mine")
    public List<PlaceReviewResponse> listMine(Authentication authentication) {
        return reviewService.listMine(authentication.getName());
    }

    @PutMapping("/place-reviews/{reviewId}")
    public PlaceReviewResponse update(
            @PathVariable Long reviewId,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        return reviewService.update(reviewId, authentication.getName(), request);
    }

    @DeleteMapping("/place-reviews/{reviewId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long reviewId, Authentication authentication) {
        reviewService.delete(reviewId, authentication.getName());
    }
}
