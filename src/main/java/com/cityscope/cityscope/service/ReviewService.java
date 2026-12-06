package com.cityscope.cityscope.service;

import com.cityscope.cityscope.dto.ReviewRequest;
import com.cityscope.cityscope.dto.ReviewResponse;
import com.cityscope.cityscope.entity.NeighborhoodReview;
import com.cityscope.cityscope.entity.User;
import com.cityscope.cityscope.exception.ConflictException;
import com.cityscope.cityscope.exception.ResourceNotFoundException;
import com.cityscope.cityscope.repository.NeighborhoodReviewRepository;
import com.cityscope.cityscope.repository.UserRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewService {
    private final NeighborhoodService neighborhoodService;
    private final NeighborhoodReviewRepository reviewRepository;
    private final UserRepository userRepository;

    public ReviewService(
            NeighborhoodService neighborhoodService,
            NeighborhoodReviewRepository reviewRepository,
            UserRepository userRepository) {
        this.neighborhoodService = neighborhoodService;
        this.reviewRepository = reviewRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> list(Long neighborhoodId) {
        neighborhoodService.findNeighborhood(neighborhoodId);
        return reviewRepository.findByNeighborhoodIdOrderByCreatedAtDesc(neighborhoodId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> listMine(String email) {
        User user = findUser(email);
        return reviewRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ReviewResponse create(Long neighborhoodId, String email, ReviewRequest request) {
        User user = findUser(email);
        if (reviewRepository.findByNeighborhoodIdAndUserId(neighborhoodId, user.getId()).isPresent()) {
            throw new ConflictException("You have already reviewed this neighborhood. Edit your existing review instead.");
        }

        NeighborhoodReview review = new NeighborhoodReview();
        review.setNeighborhood(neighborhoodService.findNeighborhood(neighborhoodId));
        review.setUser(user);
        applyRequest(review, request);
        return toResponse(reviewRepository.save(review));
    }

    @Transactional
    public ReviewResponse update(Long reviewId, String email, ReviewRequest request) {
        User user = findUser(email);
        NeighborhoodReview review = findReview(reviewId);
        ensureOwner(review, user);
        applyRequest(review, request);
        return toResponse(reviewRepository.save(review));
    }

    @Transactional
    public void delete(Long reviewId, String email) {
        User user = findUser(email);
        NeighborhoodReview review = findReview(reviewId);
        ensureOwner(review, user);
        reviewRepository.delete(review);
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("The signed-in account no longer exists."));
    }

    private NeighborhoodReview findReview(Long reviewId) {
        return reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review was not found."));
    }

    private void ensureOwner(NeighborhoodReview review, User user) {
        if (!review.getUser().getId().equals(user.getId())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You can only change or remove your own reviews.");
        }
    }

    private void applyRequest(NeighborhoodReview review, ReviewRequest request) {
        review.setRating(request.rating());
        review.setReviewText(request.reviewText().trim());
    }

    private ReviewResponse toResponse(NeighborhoodReview review) {
        return new ReviewResponse(
                review.getId(),
                review.getNeighborhood().getId(),
                review.getUser().getId(),
                review.getUser().getName(),
                review.getRating(),
                review.getReviewText(),
                review.getCreatedAt(),
                review.getUpdatedAt());
    }
}
