package com.cityscope.cityscope.repository;

import com.cityscope.cityscope.entity.NeighborhoodReview;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NeighborhoodReviewRepository extends JpaRepository<NeighborhoodReview, Long> {
    List<NeighborhoodReview> findByNeighborhoodIdOrderByCreatedAtDesc(Long neighborhoodId);

    List<NeighborhoodReview> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<NeighborhoodReview> findByNeighborhoodIdAndUserId(Long neighborhoodId, Long userId);

    long countByNeighborhoodId(Long neighborhoodId);

    @Query("select avg(review.rating) from NeighborhoodReview review where review.neighborhood.id = :neighborhoodId")
    Double findAverageRatingByNeighborhoodId(@Param("neighborhoodId") Long neighborhoodId);
}
