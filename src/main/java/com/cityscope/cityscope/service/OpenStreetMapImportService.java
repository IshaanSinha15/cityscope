package com.cityscope.cityscope.service;

import com.cityscope.cityscope.entity.Neighborhood;
import com.cityscope.cityscope.entity.Place;
import com.cityscope.cityscope.enums.PlaceCategory;
import com.cityscope.cityscope.repository.NeighborhoodRepository;
import com.cityscope.cityscope.repository.PlaceRepository;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionException;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
@ConditionalOnProperty(name = "cityscope.osm.import-on-startup", havingValue = "true")
public class OpenStreetMapImportService {
    private static final Logger LOGGER = LoggerFactory.getLogger(OpenStreetMapImportService.class);
    private static final int IMPORT_RADIUS_METERS = 3000;
    private static final String PLACE_FILTERS = """
            (
              nwr.named["amenity"~"^(cafe|restaurant|fast_food|bakery|hospital|clinic|doctors|pharmacy|school|college|university|library|toilets|atm|drinking_water|bus_station|police|fire_station|parking)$"];
              nwr.named["shop"~"^(supermarket|convenience|mall)$"];
              nwr.named["leisure"~"^(park|playground|fitness_centre)$"];
              nwr.named["railway"~"^(station|halt|subway)$"];
              nwr.named["public_transport"~"^(platform|station)$"];
              nwr.named["building"="apartments"];
              nwr.named["highway"~"^(footway|pedestrian)$"];
            );
            out center;
            """;

    private final NeighborhoodRepository neighborhoodRepository;
    private final PlaceRepository placeRepository;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final TaskExecutor taskExecutor;
    private final URI overpassUrl;

    public OpenStreetMapImportService(
            NeighborhoodRepository neighborhoodRepository,
            PlaceRepository placeRepository,
            ObjectMapper objectMapper,
            @Qualifier("applicationTaskExecutor") TaskExecutor taskExecutor,
            @Value("${cityscope.osm.overpass-url}") URI overpassUrl) {
        this.neighborhoodRepository = neighborhoodRepository;
        this.placeRepository = placeRepository;
        this.objectMapper = objectMapper;
        this.taskExecutor = taskExecutor;
        this.overpassUrl = overpassUrl;
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofSeconds(50));
        restClient = RestClient.builder()
                .requestFactory(requestFactory)
                .defaultHeader("User-Agent", "CityScope/1.0 neighborhood-data-import")
                .build();
    }

    @EventListener(ApplicationReadyEvent.class)
    public void scheduleImport() {
        taskExecutor.execute(this::importPlaces);
    }

    private void importPlaces() {
        try {
            if (placeRepository.countBySource("OSM") > 0) {
                return;
            }
            List<Neighborhood> neighborhoods = neighborhoodRepository.findAllByOrderByNameAsc().stream()
                    .filter(neighborhood -> "Bengaluru".equalsIgnoreCase(neighborhood.getCity()))
                    .toList();
            if (neighborhoods.isEmpty()) {
                return;
            }

            String namedPlaces = neighborhoods.stream()
                    .map(neighborhood -> "nwr[\"name\"](around:" + IMPORT_RADIUS_METERS + ","
                            + neighborhood.getLatitude() + "," + neighborhood.getLongitude() + ");")
                    .collect(Collectors.joining("\n", "[out:json][timeout:40];\n(\n", "\n)->.named;\n"));
            var form = new LinkedMultiValueMap<String, String>();
            form.add("data", namedPlaces + PLACE_FILTERS);
            LOGGER.info("Fetching OpenStreetMap places in the background.");
            String response = restClient.post()
                    .uri(overpassUrl)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(form)
                    .retrieve()
                    .body(String.class);
            importResponse(response);
        } catch (RestClientException | JacksonException | DataAccessException | TransactionException exception) {
            LOGGER.warn("OpenStreetMap import did not complete. Existing place data is still available. {}",
                    exception.getMessage());
            LOGGER.debug("OpenStreetMap import failure", exception);
        }
    }

    private void importResponse(String response) {
        if (response == null || response.isBlank()) {
            LOGGER.warn("OpenStreetMap returned an empty place dataset.");
            return;
        }

        JsonNode payload = objectMapper.readTree(response);
        JsonNode elements = payload.path("elements");
        if (!elements.isArray() || payload.hasNonNull("remark")) {
            LOGGER.warn("OpenStreetMap returned an incomplete dataset. The import will retry on the next start.");
            return;
        }

        List<Place> places = new ArrayList<>();
        Set<String> externalIds = new HashSet<>();
        for (JsonNode element : elements) {
            Place place = toPlace(element);
            if (place != null && externalIds.add(place.getExternalId())) {
                places.add(place);
            }
        }
        // JpaRepository commits this saveAll in one transaction. A failed import leaves no partial set.
        placeRepository.saveAll(places);
        LOGGER.info("Imported {} OpenStreetMap places; skipped {} other elements.",
                places.size(), elements.size() - places.size());
    }

    private Place toPlace(JsonNode element) {
        JsonNode tags = element.path("tags");
        String name = tags.path("name").asText("").trim();
        PlaceCategory category = categoryFor(tags);
        if (name.isBlank() || category == null) {
            return null;
        }

        JsonNode center = element.path("center");
        JsonNode latitude = element.has("lat") ? element.path("lat") : center.path("lat");
        JsonNode longitude = element.has("lon") ? element.path("lon") : center.path("lon");
        if (!latitude.isNumber() || !longitude.isNumber()
                || !element.path("id").isIntegralNumber() || !element.path("type").isTextual()) {
            return null;
        }

        String address = addressFrom(tags);
        Place place = new Place();
        place.setName(limitLength(name, 180));
        place.setCategory(category);
        place.setAddress(limitLength(address, 500));
        place.setLatitude(latitude.asDouble());
        place.setLongitude(longitude.asDouble());
        place.setSource("OSM");
        place.setExternalId(element.path("type").asText() + "/" + element.path("id").asText());
        place.setOpeningHours(limitLength(tags.path("opening_hours").asText(null), 500));
        place.setContactPhone(limitLength(firstText(tags, "phone", "contact:phone"), 80));
        String timestamp = element.path("timestamp").asText(null);
        if (timestamp != null) {
            try {
                place.setSourceUpdatedAt(OffsetDateTime.parse(timestamp).toLocalDateTime());
            } catch (DateTimeParseException exception) {
                LOGGER.debug("Ignoring invalid OSM timestamp for {}.", place.getExternalId());
            }
        }
        return place;
    }

    private PlaceCategory categoryFor(JsonNode tags) {
        String amenity = tags.path("amenity").asText("");
        String shop = tags.path("shop").asText("");
        String leisure = tags.path("leisure").asText("");
        String railway = tags.path("railway").asText("");
        String publicTransport = tags.path("public_transport").asText("");
        String building = tags.path("building").asText("");
        String highway = tags.path("highway").asText("");

        if ("apartments".equals(building)) return PlaceCategory.APARTMENT_COMPLEX;
        return switch (amenity) {
            case "cafe" -> PlaceCategory.CAFE;
            case "restaurant", "fast_food" -> PlaceCategory.RESTAURANT;
            case "bakery" -> PlaceCategory.BAKERY;
            case "hospital" -> PlaceCategory.HOSPITAL;
            case "clinic", "doctors" -> PlaceCategory.CLINIC;
            case "pharmacy" -> PlaceCategory.PHARMACY;
            case "school" -> PlaceCategory.SCHOOL;
            case "college", "university" -> PlaceCategory.COLLEGE;
            case "library" -> PlaceCategory.LIBRARY;
            case "toilets" -> PlaceCategory.PUBLIC_TOILET;
            case "atm" -> PlaceCategory.ATM;
            case "drinking_water" -> PlaceCategory.DRINKING_WATER;
            case "bus_station" -> PlaceCategory.BUS_STOP;
            case "police" -> PlaceCategory.POLICE_STATION;
            case "fire_station" -> PlaceCategory.FIRE_STATION;
            case "parking" -> PlaceCategory.PARKING;
            default -> categoryFromOtherTags(shop, leisure, railway, publicTransport, highway);
        };
    }

    private PlaceCategory categoryFromOtherTags(
            String shop,
            String leisure,
            String railway,
            String publicTransport,
            String highway) {
        if ("supermarket".equals(shop)) return PlaceCategory.SUPERMARKET;
        if ("convenience".equals(shop)) return PlaceCategory.GROCERY;
        if ("mall".equals(shop)) return PlaceCategory.SHOPPING_CENTRE;
        if ("park".equals(leisure)) return PlaceCategory.PARK;
        if ("playground".equals(leisure)) return PlaceCategory.PLAYGROUND;
        if ("fitness_centre".equals(leisure)) return PlaceCategory.GYM;
        if ("subway".equals(railway) || "station".equals(publicTransport)) return PlaceCategory.METRO_STATION;
        if ("station".equals(railway) || "halt".equals(railway)) return PlaceCategory.RAILWAY_STATION;
        if ("platform".equals(publicTransport)) return PlaceCategory.BUS_STOP;
        if ("footway".equals(highway) || "pedestrian".equals(highway)) return PlaceCategory.PEDESTRIAN_FACILITY;
        return null;
    }

    private String addressFrom(JsonNode tags) {
        String houseNumber = tags.path("addr:housenumber").asText("");
        String street = tags.path("addr:street").asText("");
        String suburb = tags.path("addr:suburb").asText("");
        return List.of(houseNumber, street, suburb).stream()
                .filter(value -> !value.isBlank())
                .reduce((first, second) -> first + ", " + second)
                .orElse(null);
    }

    private String firstText(JsonNode tags, String first, String second) {
        String value = tags.path(first).asText("");
        return value.isBlank() ? tags.path(second).asText(null) : value;
    }

    private String limitLength(String value, int maxLength) {
        if (value == null || value.codePointCount(0, value.length()) <= maxLength) {
            return value;
        }
        return value.substring(0, value.offsetByCodePoints(0, maxLength));
    }
}
