package com.cityscope.cityscope.dto;

import com.cityscope.cityscope.enums.Role;
import java.time.LocalDateTime;

public record UserResponse(Long id, String name, String email, Role role, LocalDateTime createdAt) {
}
