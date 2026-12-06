package com.cityscope.cityscope.service;

import com.cityscope.cityscope.dto.PlaceReviewResponse;
import com.cityscope.cityscope.dto.GooglePlaceReviewSummary;
import com.cityscope.cityscope.dto.ReviewRequest;
import com.cityscope.cityscope.entity.Place;
import com.cityscope.cityscope.entity.PlaceReview;
import com.cityscope.cityscope.entity.User;
import com.cityscope.cityscope.exception.ConflictException;
import com.cityscope.cityscope.exception.ResourceNotFoundException;
import com.cityscope.cityscope.repository.PlaceRepository;
import com.cityscope.cityscope.repository.PlaceReviewRepository;
import com.cityscope.cityscope.repository.UserRepository;
import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlaceReviewService {
    private final PlaceReviewRepository reviewRepository;
    private final PlaceRepository placeRepository;
    private final UserRepository userRepository;

    public PlaceReviewService(
            PlaceReviewRepository reviewRepository,
            PlaceRepository placeRepository,
            UserRepository userRepository) {
        this.reviewRepository = reviewRepository;
        this.placeRepository = placeRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<PlaceReviewResponse> listForPlace(Long placeId, String sort) {
        requirePlace(placeId);
        List<PlaceReview> reviews = "rating".equalsIgnoreCase(sort)
                ? reviewRepository.findByPlaceIdOrderByRatingDescCreatedAtDesc(placeId)
                : reviewRepository.findByPlaceIdOrderByCreatedAtDesc(placeId);
        return reviews.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<PlaceReviewResponse> listForGooglePlace(String googlePlaceId, String sort) {
        String normalizedId = normalizeGooglePlaceId(googlePlaceId);
        List<PlaceReview> reviews = "rating".equalsIgnoreCase(sort)
                ? reviewRepository.findByGooglePlaceIdOrderByRatingDescCreatedAtDesc(normalizedId)
                : reviewRepository.findByGooglePlaceIdOrderByCreatedAtDesc(normalizedId);
        return reviews.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<PlaceReviewResponse> listMine(String email) {
        User user = findUser(email);
        return reviewRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<GooglePlaceReviewSummary> summarizeForGooglePlaces(List<String> googlePlaceIds) {
        if (googlePlaceIds == null || googlePlaceIds.isEmpty()) return List.of();
        if (googlePlaceIds.size() > 20) {
            throw new IllegalArgumentException("A maximum of 20 Google Place IDs can be summarized at once.");
        }
        List<String> normalizedIds = googlePlaceIds.stream()
                .map(this::normalizeGooglePlaceId)
                .distinct()
                .toList();
        return reviewRepository.summarizeForGooglePlaces(normalizedIds).stream()
                .map(summary -> new GooglePlaceReviewSummary(
                        summary.googlePlaceId(),
                        summary.reviewCount() >= 3 ? summary.averageRating() : null,
                        summary.reviewCount()))
                .toList();
    }

    @Transactional
    public PlaceReviewResponse createForPlace(Long placeId, String email, ReviewRequest request) {
        Place place = requirePlace(placeId);
        User user = findUser(email);
        if (reviewRepository.findByPlaceIdAndUserId(placeId, user.getId()).isPresent()) {
            throw new ConflictException("You have already reviewed this place. Edit your existing review instead.");
        }

        PlaceReview review = new PlaceReview();
        review.setPlace(place);
        review.setUser(user);
        applyRequest(review, request);
        return toResponse(reviewRepository.save(review));
    }

    @Transactional
    public PlaceReviewResponse createForGooglePlace(
            String googlePlaceId,
            String email,
            ReviewRequest request) {
        String normalizedId = normalizeGooglePlaceId(googlePlaceId);
        User user = findUser(email);
        if (reviewRepository.findByGooglePlaceIdAndUserId(normalizedId, user.getId()).isPresent()) {
            throw new ConflictException("You have already reviewed this place. Edit your existing review instead.");
        }

        PlaceReview review = new PlaceReview();
        review.setGooglePlaceId(normalizedId);
        review.setUser(user);
        applyRequest(review, request);
        return toResponse(reviewRepository.save(review));
    }

    @Transactional
    public PlaceReviewResponse update(Long reviewId, String email, ReviewRequest request) {
        User user = findUser(email);
        PlaceReview review = findReview(reviewId);
        ensureOwner(review, user);
        applyRequest(review, request);
        return toResponse(reviewRepository.save(review));
    }

    @Transactional
    public void delete(Long reviewId, String email) {
        User user = findUser(email);
        PlaceReview review = findReview(reviewId);
        ensureOwner(review, user);
        reviewRepository.delete(review);
    }

    private Place requirePlace(Long placeId) {
        return placeRepository.findById(placeId)
                .orElseThrow(() -> new ResourceNotFoundException("Place was not found."));
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("The signed-in account no longer exists."));
    }

    private PlaceReview findReview(Long reviewId) {
        return reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review was not found."));
    }

    private String normalizeGooglePlaceId(String googlePlaceId) {
        if (googlePlaceId == null || googlePlaceId.isBlank() || googlePlaceId.length() > 255) {
            throw new IllegalArgumentException("A valid Google Place ID is required.");
        }
        return googlePlaceId.trim();
    }

    private void ensureOwner(PlaceReview review, User user) {
        if (!review.getUser().getId().equals(user.getId())) {
            throw new AccessDeniedException("You can only change or remove your own reviews.");
        }
    }

    private void applyRequest(PlaceReview review, ReviewRequest request) {
        review.setRating(request.rating());
        review.setReviewText(request.reviewText().trim());
    }

    private PlaceReviewResponse toResponse(PlaceReview review) {
        return new PlaceReviewResponse(
                review.getId(),
                review.getPlace() == null ? null : review.getPlace().getId(),
                review.getGooglePlaceId(),
                review.getPlace() == null ? null : review.getPlace().getName(),
                review.getPlace() == null ? null : review.getPlace().getCategory(),
                review.getUser().getId(),
                review.getUser().getName(),
                review.getRating(),
                review.getReviewText(),
                review.getCreatedAt(),
                review.getUpdatedAt());
    }
}
