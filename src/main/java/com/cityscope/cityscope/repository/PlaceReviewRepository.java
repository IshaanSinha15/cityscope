package com.cityscope.cityscope.repository;

import com.cityscope.cityscope.entity.PlaceReview;
import com.cityscope.cityscope.dto.PlaceReviewSummary;
import com.cityscope.cityscope.dto.GooglePlaceReviewSummary;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlaceReviewRepository extends JpaRepository<PlaceReview, Long> {
    @Query("""
            select new com.cityscope.cityscope.dto.PlaceReviewSummary(
                review.place.id, avg(review.rating), count(review.id))
            from PlaceReview review
            where review.place.id in :placeIds
            group by review.place.id
            """)
    List<PlaceReviewSummary> summarizeForPlaces(@Param("placeIds") Collection<Long> placeIds);

    @Query("""
            select new com.cityscope.cityscope.dto.GooglePlaceReviewSummary(
                review.googlePlaceId, avg(review.rating), count(review.id))
            from PlaceReview review
            where review.googlePlaceId in :googlePlaceIds
            group by review.googlePlaceId
            """)
    List<GooglePlaceReviewSummary> summarizeForGooglePlaces(
            @Param("googlePlaceIds") Collection<String> googlePlaceIds);

    List<PlaceReview> findByPlaceIdOrderByCreatedAtDesc(Long placeId);

    List<PlaceReview> findByPlaceIdOrderByRatingDescCreatedAtDesc(Long placeId);

    List<PlaceReview> findByGooglePlaceIdOrderByCreatedAtDesc(String googlePlaceId);

    List<PlaceReview> findByGooglePlaceIdOrderByRatingDescCreatedAtDesc(String googlePlaceId);

    List<PlaceReview> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<PlaceReview> findByPlaceIdAndUserId(Long placeId, Long userId);

    Optional<PlaceReview> findByGooglePlaceIdAndUserId(String googlePlaceId, Long userId);
}
