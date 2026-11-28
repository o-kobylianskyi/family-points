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
}
