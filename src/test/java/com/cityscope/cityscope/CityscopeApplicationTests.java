package com.cityscope.cityscope;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.beans.factory.annotation.Value;

@SpringBootTest(
		webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = "cityscope.osm.import-on-startup=false")
class CityscopeApplicationTests {

	@Value("${local.server.port}")
	private int port;

	@Test
	void neighborhoodsEndpointIsAvailable() throws IOException, InterruptedException {
		HttpRequest request = HttpRequest.newBuilder()
				.uri(URI.create("http://localhost:" + port + "/api/neighborhoods"))
				.GET()
				.build();
		HttpResponse<String> response = HttpClient.newHttpClient().send(
				request,
				HttpResponse.BodyHandlers.ofString());

		assertEquals(200, response.statusCode());
	}

	@Test
	void neighborhoodsIncludeAccessibilityAndNearbyPlaces() throws IOException, InterruptedException {
		HttpRequest request = HttpRequest.newBuilder()
				.uri(URI.create("http://localhost:" + port + "/api/neighborhoods"))
				.GET()
				.build();
		HttpResponse<String> response = HttpClient.newHttpClient().send(
				request,
				HttpResponse.BodyHandlers.ofString());

		assertEquals(200, response.statusCode());
		assertTrue(response.body().contains("\"accessibility\""));
		assertTrue(response.body().contains("\"nearbyPlaces\""));
		assertTrue(response.body().contains("\"dataCoveragePercent\""));
	}

	@Test
	void reviewHistoryEndpointsRequireAuthentication() throws IOException, InterruptedException {
		HttpClient client = HttpClient.newHttpClient();
		for (String path : new String[] {"/api/reviews/mine", "/api/place-reviews/mine"}) {
			HttpRequest request = HttpRequest.newBuilder()
					.uri(URI.create("http://localhost:" + port + path))
					.GET()
					.build();
			HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());

			assertEquals(401, response.statusCode(), path);
		}
	}

	@Test
	void googlePlaceCommunitySummaryEndpointReturnsOnlyCityScopeData() throws IOException, InterruptedException {
		HttpRequest request = HttpRequest.newBuilder()
				.uri(URI.create("http://localhost:" + port
						+ "/api/google-places/review-summaries?placeIds=cityscope-test-place"))
				.GET()
				.build();
		HttpResponse<String> response = HttpClient.newHttpClient().send(
				request,
				HttpResponse.BodyHandlers.ofString());

		assertEquals(200, response.statusCode());
		assertEquals("[]", response.body());
	}

	@Test
	void anonymousSessionCheckReturnsNoContent() throws IOException, InterruptedException {
		HttpRequest request = HttpRequest.newBuilder()
				.uri(URI.create("http://localhost:" + port + "/api/auth/me"))
				.GET()
				.build();
		HttpResponse<String> response = HttpClient.newHttpClient().send(
				request,
				HttpResponse.BodyHandlers.ofString());

		assertEquals(204, response.statusCode());
	}

	@Test
	void browserStyleCsrfTokenReachesRegistrationValidation() throws IOException, InterruptedException {
		HttpClient client = HttpClient.newHttpClient();
		URI baseUri = URI.create("http://localhost:" + port);
		HttpRequest csrfRequest = HttpRequest.newBuilder()
				.uri(baseUri.resolve("/api/auth/csrf"))
				.GET()
				.build();
		HttpResponse<String> csrfResponse = client.send(
				csrfRequest,
				HttpResponse.BodyHandlers.ofString());
		String csrfCookie = csrfResponse.headers()
				.firstValue("Set-Cookie")
				.orElseThrow()
				.split(";", 2)[0];
		assertTrue(csrfCookie.startsWith("XSRF-TOKEN="));
		String csrfToken = csrfCookie.substring("XSRF-TOKEN=".length());

		HttpRequest registrationRequest = HttpRequest.newBuilder()
				.uri(baseUri.resolve("/api/auth/register"))
				.header("Cookie", csrfCookie)
				.header("Content-Type", "application/json")
				.header("X-XSRF-TOKEN", csrfToken)
				.POST(HttpRequest.BodyPublishers.ofString("{}"))
				.build();
		HttpResponse<String> registrationResponse = client.send(
				registrationRequest,
				HttpResponse.BodyHandlers.ofString());

		assertEquals(400, registrationResponse.statusCode());
	}

}
