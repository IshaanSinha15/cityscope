# CityScope – Urban Discovery & Neighborhood Intelligence

## Overview

CityScope is a full-stack web application that helps users explore and evaluate urban neighborhoods based on community reviews, safety ratings, nearby facilities and accessibility.

The platform combines interactive maps, community-driven feedback and geographical data analysis to provide neighborhood-level insights beyond conventional location discovery. The current implementation focuses on Bengaluru, India.

## Features

- **User Authentication:** Secure registration, login, logout, BCrypt password hashing and session-based authentication using Spring Security.
- **Neighborhood Discovery:** Explore neighborhoods, view community safety ratings and discover nearby essential facilities.
- **Interactive Maps:** Google Maps and OpenStreetMap integration with location search, interactive markers, geolocation and category-based filtering.
- **Community Reviews:** Create, view, update and delete reviews for neighborhoods, individual places and residential societies.
- **Community Safety Ratings:** Aggregated user ratings with a minimum review threshold to reduce unreliable assessments.
- **Accessibility Index:** Neighborhood accessibility scoring based on the proximity and availability of healthcare, education, transportation, recreation and other essential facilities.
- **Heatmap Visualization:** Geographical visualization of community ratings across neighborhoods and residential societies.
- **Location-Based Discovery:** Nearby facility discovery and distance calculation using the Haversine formula.
- **Geographical Data Integration:** Automated facility data acquisition from OpenStreetMap through the Overpass API.
- **Personal Dashboard:** View and manage previously submitted reviews.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, CSS, Axios |
| Backend | Java, Spring Boot |
| Database | MySQL |
| ORM | Spring Data JPA, Hibernate |
| Security | Spring Security, BCrypt |
| Authentication | Session-based Authentication |
| Maps | Google Maps, Leaflet, OpenStreetMap |
| External APIs | Google Places API, Overpass API |
| Build Tools | Maven, Vite |

## System Architecture

CityScope follows a layered client-server architecture with separation of concerns.

- **Presentation Layer:** React-based user interface and interactive geographical visualizations.
- **Controller Layer:** REST APIs for authentication, neighborhoods, places and reviews.
- **Service Layer:** Business logic, rating aggregation, accessibility calculations and validations.
- **Repository Layer:** Database operations using Spring Data JPA.
- **Database Layer:** Persistent storage of users, neighborhoods, places and reviews.
- **Integration Layer:** External map services and geographical data acquisition.

## Database Entities

- User
- Neighborhood
- Place
- Neighborhood Review
- Place Review

The database maintains relationships between users, geographical entities and community reviews, with ownership validation and duplicate review prevention.

## Core Technical Concepts

- Object-Oriented Programming
- Layered Architecture
- RESTful API Design
- Dependency Injection
- Object-Relational Mapping
- Session Management
- Role-Based Access Representation
- CRUD Operations
- Input Validation
- Geospatial Distance Calculation
- External API Integration
- Data Aggregation and Visualization

## What Makes CityScope Different?

CityScope focuses on understanding neighborhoods rather than simply locating destinations. By combining community safety ratings, accessibility scoring, nearby facility discovery and geographical visualizations, it provides users with a centralized platform for evaluating urban living environments.
