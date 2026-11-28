package com.olehkobylianskyi.familypoints.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import com.olehkobylianskyi.familypoints.repository.UserAccountRepository;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final UserAccountRepository accounts;
    private final WorkspaceSessionService workspaceSessions;

    @Autowired
    public JwtAuthenticationFilter(JwtService jwtService, UserDetailsService userDetailsService,
                                   UserAccountRepository accounts, WorkspaceSessionService workspaceSessions) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.accounts = accounts;
        this.workspaceSessions = workspaceSessions;
    }

    // Kept only for existing isolated legacy-filter unit tests.
    public JwtAuthenticationFilter(JwtService jwtService, UserDetailsService userDetailsService) {
        this(jwtService, userDetailsService, null, null);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String authorizationHeader =
                request.getHeader("Authorization");

        if (authorizationHeader == null
                || !authorizationHeader.startsWith("Bearer ")) {

            filterChain.doFilter(request, response);
            return;
        }

        String token =
                authorizationHeader.substring(7);
        if (token.isBlank()) {
            request.setAttribute(SecurityErrorResponse.AUTH_FAILURE_ATTRIBUTE,
                    "AUTH_INVALID_CREDENTIALS");
            filterChain.doFilter(request, response);
            return;
        }

        try {

            String username =
                    jwtService.extractUsername(token);

            if (username == null || username.isBlank()) {
                request.setAttribute(SecurityErrorResponse.AUTH_FAILURE_ATTRIBUTE,
                        "AUTH_INVALID_CREDENTIALS");
            } else if (SecurityContextHolder
                    .getContext()
                    .getAuthentication() == null) {

                UserDetails userDetails =
                        userDetailsService.loadUserByUsername(username);

                if (!jwtService.isTokenValid(token, userDetails)) {
                    request.setAttribute(SecurityErrorResponse.AUTH_FAILURE_ATTRIBUTE,
                            "AUTH_INVALID_CREDENTIALS");
                } else {
                    Long selectedWorkspaceId = jwtService.extractWorkspaceId(token);
                    UsernamePasswordAuthenticationToken authentication;

                    if (selectedWorkspaceId == null) {
                        authentication = new UsernamePasswordAuthenticationToken(
                                userDetails, null, userDetails.getAuthorities());
                        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    } else {
                        // The signed claim identifies a requested workspace, not authorization.
                        // Recheck membership on every request and use ONLY that workspace's rights.
                        if (accounts == null || workspaceSessions == null) {
                            throw new org.springframework.security.authentication.BadCredentialsException(
                                    "Scoped JWT authentication unavailable");
                        }
                        var account = accounts.findWithSecurityDataByUsername(username)
                                .orElseThrow(() -> new org.springframework.security.core.userdetails.UsernameNotFoundException(
                                        "Account not found"));
                        var session = workspaceSessions.requireSession(account, selectedWorkspaceId);
                        var authorities = session.permissions().stream()
                                .map(permission -> new SimpleGrantedAuthority(permission.name()))
                                .toList();
                        authentication = new UsernamePasswordAuthenticationToken(
                                userDetails, null, authorities);
                        authentication.setDetails(new WorkspaceAuthenticationDetails(
                                session.accountId(), session.workspaceId(), session.memberId()));
                    }

                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            }

        } catch (org.springframework.web.server.ResponseStatusException exception) {
            SecurityContextHolder.clearContext();
            if (exception.getStatusCode().is5xxServerError()) {
                log.error("JWT workspace session unavailable requestId={} status={}",
                        SecurityErrorResponse.correlationId(request), exception.getStatusCode().value());
                SecurityErrorResponse.write(request, response,
                        HttpServletResponse.SC_SERVICE_UNAVAILABLE,
                        "Service Unavailable", "AUTH_SERVICE_UNAVAILABLE",
                        "Authentication service is temporarily unavailable");
                return;
            }
            request.setAttribute(SecurityErrorResponse.AUTH_FAILURE_ATTRIBUTE,
                    "AUTH_SESSION_INVALID");
            log.warn("JWT session rejected requestId={} reason=WORKSPACE_SESSION_DENIED",
                    SecurityErrorResponse.correlationId(request));
        } catch (org.springframework.dao.DataAccessException exception) {
            SecurityContextHolder.clearContext();
            log.error("JWT authentication database failure requestId={} class={}",
                    SecurityErrorResponse.correlationId(request),
                    exception.getClass().getSimpleName());
            SecurityErrorResponse.write(request, response,
                    HttpServletResponse.SC_SERVICE_UNAVAILABLE,
                    "Service Unavailable", "AUTH_SERVICE_UNAVAILABLE",
                    "Authentication service is temporarily unavailable");
            return;
        } catch (org.springframework.security.core.AuthenticationException
                 | io.jsonwebtoken.JwtException | IllegalArgumentException exception) {
            SecurityContextHolder.clearContext();
            request.setAttribute(SecurityErrorResponse.AUTH_FAILURE_ATTRIBUTE,
                    "AUTH_INVALID_CREDENTIALS");
            log.warn("JWT credentials rejected requestId={} class={}",
                    SecurityErrorResponse.correlationId(request),
                    exception.getClass().getSimpleName());
        } catch (RuntimeException exception) {
            SecurityContextHolder.clearContext();
            log.error("JWT internal authentication failure requestId={} class={}",
                    SecurityErrorResponse.correlationId(request),
                    exception.getClass().getSimpleName());
            SecurityErrorResponse.write(request, response,
                    HttpServletResponse.SC_SERVICE_UNAVAILABLE,
                    "Service Unavailable", "AUTH_SERVICE_UNAVAILABLE",
                    "Authentication service is temporarily unavailable");
            return;
        }

        filterChain.doFilter(request, response);
    }
}