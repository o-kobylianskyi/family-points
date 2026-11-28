package com.olehkobylianskyi.familypoints.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
public class RestAuthenticationEntryPoint
        implements AuthenticationEntryPoint {

    @Override
    public void commence(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException authException
    ) throws IOException {

        Object reason = request.getAttribute(SecurityErrorResponse.AUTH_FAILURE_ATTRIBUTE);
        String classification = reason instanceof String text ? text : "AUTH_REQUIRED";
        org.slf4j.LoggerFactory.getLogger(RestAuthenticationEntryPoint.class)
                .warn("AUTH_401 requestId={} classification={} method={}",
                        SecurityErrorResponse.correlationId(request), classification,
                        request.getMethod());
        SecurityErrorResponse.requireAuthentication(request, response);
    }
}