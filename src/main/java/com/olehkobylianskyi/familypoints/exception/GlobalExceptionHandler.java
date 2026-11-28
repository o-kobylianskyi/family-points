package com.olehkobylianskyi.familypoints.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import com.olehkobylianskyi.familypoints.security.SecurityErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleResponseStatus(ResponseStatusException exception) {
        if (exception.getStatusCode().is5xxServerError()) {
            return safeServerFailure(exception.getStatusCode(), exception);
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", LocalDateTime.now());
        body.put("requestId", requestId());
        body.put("status", exception.getStatusCode().value());
        body.put("code", machineCode(exception.getReason(), "REQUEST_REJECTED"));
        body.put("error", "Request Rejected");
        body.put("message", exception.getReason() == null ? "Request rejected" : exception.getReason());
        return ResponseEntity.status(exception.getStatusCode()).body(body);
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNotFound(
            ResourceNotFoundException exception
    ) {
        Map<String, Object> body = new LinkedHashMap<>();

        body.put("timestamp", LocalDateTime.now());
        body.put("requestId", requestId());
        body.put("status", HttpStatus.NOT_FOUND.value());
        body.put("code", "RESOURCE_NOT_FOUND");
        body.put("error", "Not Found");
        body.put("message", exception.getMessage());

        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(body);
    }

    @ExceptionHandler(InsufficientPointsException.class)
    public ResponseEntity<Map<String, Object>> handleInsufficientPoints(
            InsufficientPointsException exception
    ) {
        Map<String, Object> body = new LinkedHashMap<>();

        body.put("timestamp", LocalDateTime.now());
        body.put("requestId", requestId());
        body.put("status", HttpStatus.CONFLICT.value());
        body.put("code", "INSUFFICIENT_POINTS");
        body.put("error", "Insufficient Points");
        body.put("message", exception.getMessage());
        body.put("required", exception.getRequired());
        body.put("available", exception.getAvailable());

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(body);
    }

    @ExceptionHandler(InvalidPointExchangeException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidPointExchange(
            InvalidPointExchangeException exception
    ) {
        Map<String, Object> body = new LinkedHashMap<>();

        body.put("timestamp", LocalDateTime.now());
        body.put("requestId", requestId());
        body.put("status", 400);
        body.put("code", "INVALID_POINT_EXCHANGE");
        body.put("error", "Invalid Point Exchange");
        body.put("message", exception.getMessage());

        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(body);
    }

    @ExceptionHandler(PointExchangeRateAlreadyExistsException.class)
    public ResponseEntity<Map<String, Object>>
    handlePointExchangeRateAlreadyExists(
            PointExchangeRateAlreadyExistsException exception
    ) {
        Map<String, Object> body = new LinkedHashMap<>();

        body.put("timestamp", LocalDateTime.now());
        body.put("requestId", requestId());
        body.put("status", 409);
        body.put("code", "EXCHANGE_RATE_EXISTS");
        body.put("error", "Exchange Rate Already Exists");
        body.put("message", exception.getMessage());

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(body);
    }

    @ExceptionHandler(InvalidTaskStateException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidTaskState(
            InvalidTaskStateException exception
    ) {
        Map<String, Object> body = new LinkedHashMap<>();

        body.put("timestamp", LocalDateTime.now());
        body.put("requestId", requestId());
        body.put("status", 409);
        body.put("code", "INVALID_TASK_STATE");
        body.put("error", "Invalid Task State");
        body.put("message", exception.getMessage());

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(body);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalArgument(IllegalArgumentException exception) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", LocalDateTime.now());
        body.put("requestId", requestId());
        body.put("status", HttpStatus.BAD_REQUEST.value());
        body.put("code", "INVALID_REQUEST");
        body.put("error", "Bad Request");
        body.put("message", exception.getMessage());
        return ResponseEntity.badRequest().body(body);
    }

    @ExceptionHandler(org.springframework.dao.DataAccessException.class)
    public ResponseEntity<Map<String, Object>> handleDatabaseFailure(
            org.springframework.dao.DataAccessException exception) {
        return safeServerFailure(HttpStatus.INTERNAL_SERVER_ERROR, exception);
    }

    private ResponseEntity<Map<String, Object>> safeServerFailure(
            org.springframework.http.HttpStatusCode status, Exception exception) {
        String id = requestId();
        org.slf4j.LoggerFactory.getLogger(GlobalExceptionHandler.class)
                .error("API server failure requestId={} status={} class={}",
                        id, status.value(), exception.getClass().getSimpleName());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", LocalDateTime.now());
        body.put("requestId", id);
        body.put("status", status.value());
        body.put("code", status.value() == 503 ? "SERVICE_UNAVAILABLE" : "INTERNAL_SERVER_ERROR");
        body.put("error", "Server Error");
        body.put("message", "The server could not complete the request");
        return ResponseEntity.status(status)
                .header("X-Request-Id", id)
                .header("Cache-Control", "no-store")
                .body(body);
    }

    private static String requestId() {
        var attributes = RequestContextHolder.getRequestAttributes();
        if (attributes instanceof ServletRequestAttributes servlet)
            return SecurityErrorResponse.correlationId(servlet.getRequest());
        return java.util.UUID.randomUUID().toString();
    }

    private static String machineCode(String reason, String fallback) {
        // Preserve only explicit, stable ASCII machine codes from existing domain guards.
        return reason != null && reason.matches("[A-Z][A-Z0-9_]{2,79}") ? reason : fallback;
    }


}