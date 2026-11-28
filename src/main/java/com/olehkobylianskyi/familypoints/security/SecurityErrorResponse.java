package com.olehkobylianskyi.familypoints.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.util.UUID;

/**
 * Stable, non-sensitive API error envelope for Security-filter responses.
 * Only generated correlation IDs are returned; never echo a JWT or exception cause.
 */
public final class SecurityErrorResponse {
    private static final String CORRELATION_ATTRIBUTE =
            SecurityErrorResponse.class.getName() + ".correlationId";
    public static final String AUTH_FAILURE_ATTRIBUTE =
            SecurityErrorResponse.class.getName() + ".authFailure";

    private SecurityErrorResponse() {}

    public static String correlationId(HttpServletRequest request) {
        Object existing = request.getAttribute(CORRELATION_ATTRIBUTE);
        if (existing instanceof String id) return id;
        String generated = UUID.randomUUID().toString();
        request.setAttribute(CORRELATION_ATTRIBUTE, generated);
        return generated;
    }

    public static void write(HttpServletRequest request, HttpServletResponse response,
                             int status, String error, String code, String message)
            throws IOException {
        if (response.isCommitted()) return;
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Request-Id", correlationId(request));
        response.getWriter().write("{\"status\":" + status
                + ",\"error\":\"" + error
                + "\",\"code\":\"" + code
                + "\",\"message\":\"" + message
                + "\",\"requestId\":\"" + correlationId(request) + "\"}");
    }

    public static void requireAuthentication(HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        Object reason = request.getAttribute(AUTH_FAILURE_ATTRIBUTE);
        String code = reason instanceof String value && (
                value.equals("AUTH_INVALID_CREDENTIALS") || value.equals("AUTH_SESSION_INVALID"))
                ? (String) reason : "AUTH_REQUIRED";
        write(request, response, HttpServletResponse.SC_UNAUTHORIZED,
                "Unauthorized", code,
                code.equals("AUTH_REQUIRED") ? "Authentication is required"
                        : "Your session is invalid or expired. Please sign in again");
    }
}
