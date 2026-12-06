package com.cityscope.cityscope.repository;

import com.cityscope.cityscope.entity.Place;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlaceRepository extends JpaRepository<Place, Long> {
    long countBySource(String source);
}
