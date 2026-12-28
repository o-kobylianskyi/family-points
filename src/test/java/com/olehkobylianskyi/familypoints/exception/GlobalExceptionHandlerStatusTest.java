package com.olehkobylianskyi.familypoints.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class GlobalExceptionHandlerStatusTest {
    @Test
    void cooldownProducesConflictResponseNotAuthenticationError() {
        var response = new GlobalExceptionHandler().handleResponseStatus(
                new ResponseStatusException(HttpStatus.CONFLICT, "Reward is on cooldown. Try again later."));
        assertEquals(409, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertEquals(409, response.getBody().get("status"));
        assertEquals("Reward is on cooldown. Try again later.", response.getBody().get("message"));
        assertEquals("REQUEST_REJECTED", response.getBody().get("code"));
        assertNotNull(response.getBody().get("requestId"));
    }

    @Test void domainConflictRetainsMachineCodeAndHttp409() {
        var response = new GlobalExceptionHandler().handleResponseStatus(
                new ResponseStatusException(HttpStatus.CONFLICT,"WORKSPACE_DATA_EPOCH_STALE"));
        assertEquals(409,response.getStatusCode().value());
        assertEquals("WORKSPACE_DATA_EPOCH_STALE",response.getBody().get("code"));
        assertNotNull(response.getBody().get("requestId"));
    }

    @Test void missingRewardIs404NotGenericAuthenticationFailure() {
        var response = new GlobalExceptionHandler().handleNotFound(
                new ResourceNotFoundException("Reward missing"));
        assertEquals(404,response.getStatusCode().value());
        assertEquals("RESOURCE_NOT_FOUND",response.getBody().get("code"));
        assertEquals("Reward missing",response.getBody().get("message"));
    }

    @Test void explicitServiceFailurePreserves503AndHidesInternalReason() {
        var response = new GlobalExceptionHandler().handleResponseStatus(
                new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "private infrastructure detail"));
        assertEquals(503, response.getStatusCode().value());
        assertEquals("SERVICE_UNAVAILABLE", response.getBody().get("code"));
        assertFalse(response.getBody().toString().contains("private infrastructure detail"));
        assertEquals(response.getBody().get("requestId"), response.getHeaders().getFirst("X-Request-Id"));
        assertEquals("no-store", response.getHeaders().getFirst("Cache-Control"));
    }

    @Test void databaseFailureReturnsSafe500WithCorrelationId() {
        var response = new GlobalExceptionHandler().handleDatabaseFailure(
                new org.springframework.dao.DataAccessResourceFailureException("private database detail"));
        assertEquals(500, response.getStatusCode().value());
        assertEquals("INTERNAL_SERVER_ERROR", response.getBody().get("code"));
        assertFalse(response.getBody().toString().contains("private database detail"));
        assertNotNull(response.getBody().get("requestId"));
        assertEquals(response.getBody().get("requestId"), response.getHeaders().getFirst("X-Request-Id"));
    }

    @Test void forbiddenAndNotFoundPreserveOriginalStatus() {
        var handler = new GlobalExceptionHandler();
        assertEquals(403, handler.handleResponseStatus(
                new ResponseStatusException(HttpStatus.FORBIDDEN)).getStatusCode().value());
        assertEquals(404, handler.handleResponseStatus(
                new ResponseStatusException(HttpStatus.NOT_FOUND)).getStatusCode().value());
    }
}
