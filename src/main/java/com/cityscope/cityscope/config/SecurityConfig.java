package com.cityscope.cityscope.config;

import com.cityscope.cityscope.dto.ApiError;
import java.time.Instant;
import tools.jackson.databind.ObjectMapper;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

@Configuration
public class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            ObjectMapper objectMapper,
            SecurityContextRepository securityContextRepository) throws Exception {
        http
                .csrf(csrf -> csrf.spa())
                .securityContext(context -> context.securityContextRepository(securityContextRepository))
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                        .sessionFixation(fixation -> fixation.migrateSession()))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers("/api/auth/csrf", "/api/auth/register", "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/neighborhoods/**", "/api/places/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/places").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/auth/logout", "/api/neighborhoods/*/reviews").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/places/*/reviews", "/api/google-places/*/reviews").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/reviews/mine").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/reviews/**", "/api/place-reviews/**").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/reviews/**", "/api/place-reviews/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/place-reviews/mine").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/google-places/**").permitAll()
                        .requestMatchers("/api/auth/me").permitAll()
                        .anyRequest().denyAll())
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, exception) -> {
                            response.setStatus(HttpStatus.UNAUTHORIZED.value());
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            objectMapper.writeValue(response.getOutputStream(),
                                    new ApiError(Instant.now(), 401, "Unauthorized", "Please sign in to continue."));
                        })
                        .accessDeniedHandler((request, response, exception) -> {
                            response.setStatus(HttpStatus.FORBIDDEN.value());
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            objectMapper.writeValue(response.getOutputStream(),
                                    new ApiError(Instant.now(), 403, "Forbidden", "You are not allowed to perform this action."));
                        }));
        return http.build();
    }
}
