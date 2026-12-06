package com.cityscope.cityscope.repository;

import com.cityscope.cityscope.entity.Neighborhood;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NeighborhoodRepository extends JpaRepository<Neighborhood, Long> {
    List<Neighborhood> findAllByOrderByNameAsc();

    boolean existsByNameIgnoreCaseAndCityIgnoreCase(String name, String city);

    Optional<Neighborhood> findByNameIgnoreCaseAndCityIgnoreCase(String name, String city);
}
