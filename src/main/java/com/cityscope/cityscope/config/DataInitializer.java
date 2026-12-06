package com.cityscope.cityscope.config;

import com.cityscope.cityscope.entity.Neighborhood;
import com.cityscope.cityscope.repository.NeighborhoodRepository;
import java.util.List;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration
public class DataInitializer {
    @Bean
    CommandLineRunner migratePlaceCategoryColumn(JdbcTemplate jdbcTemplate) {
        return args -> {
            List<String> types = jdbcTemplate.queryForList("""
                    SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'places' AND COLUMN_NAME = 'category'
                    """, String.class);
            if (types.stream().anyMatch("enum"::equalsIgnoreCase)) {
                // Existing MySQL ENUM columns omit categories added since the table was first created.
                jdbcTemplate.execute("ALTER TABLE places MODIFY COLUMN category VARCHAR(30) NOT NULL");
                LoggerFactory.getLogger(DataInitializer.class).info("Migrated places.category to VARCHAR.");
            }
        };
    }

    @Bean
    CommandLineRunner seedNeighborhoods(NeighborhoodRepository neighborhoodRepository) {
        return args -> {
            if (neighborhoodRepository.count() > 0) {
                return;
            }

            List<Neighborhood> neighborhoods = List.of(
                    neighborhood("Indiranagar", 12.9784, 77.6408),
                    neighborhood("Koramangala", 12.9352, 77.6245),
                    neighborhood("Jayanagar", 12.9250, 77.5838),
                    neighborhood("Malleshwaram", 13.0035, 77.5640),
                    neighborhood("Whitefield", 12.9698, 77.7500),
                    neighborhood("Rajajinagar", 12.9911, 77.5525),
                    neighborhood("HSR Layout", 12.9116, 77.6389),
                    neighborhood("Yelahanka", 13.1007, 77.5963));
            neighborhoodRepository.saveAll(neighborhoods);
        };
    }

    private Neighborhood neighborhood(String name, double latitude, double longitude) {
        Neighborhood neighborhood = new Neighborhood();
        neighborhood.setName(name);
        neighborhood.setCity("Bengaluru");
        neighborhood.setDescription("Community-submitted reviews and local places for this area.");
        neighborhood.setLatitude(latitude);
        neighborhood.setLongitude(longitude);
        return neighborhood;
    }
}
