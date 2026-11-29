package com.olehkobylianskyi.familypoints.security;

import com.olehkobylianskyi.familypoints.repository.UserAccountRepository;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SecurityErrorContractTest {
    private final JwtService jwt = mock(JwtService.class);
    private final UserDetailsService details = mock(UserDetailsService.class);
    private final UserAccountRepository accounts = mock(UserAccountRepository.class);
    private final WorkspaceSessionService sessions = mock(WorkspaceSessionService.class);
    private final FilterChain chain = mock(FilterChain.class);

    @AfterEach void clear() { SecurityContextHolder.clearContext(); }

    @Test void noBearerIs401AuthRequiredWithSafeCorrelationId() throws Exception {
        var request = new MockHttpServletRequest("GET", "/workspaces/15/rewards/history");
        var response = new MockHttpServletResponse();
        new JwtAuthenticationFilter(jwt,details,accounts,sessions).doFilter(request,response,chain);
        verify(chain).doFilter(request,response);
        assertNull(SecurityContextHolder.getContext().getAuthentication());
        new RestAuthenticationEntryPoint().commence(request,response,
                new BadCredentialsException("hidden credential data"));
        assertEquals(401,response.getStatus());
        assertTrue(response.getContentAsString().contains("\"code\":\"AUTH_REQUIRED\""));
        assertFalse(response.getContentAsString().contains("hidden credential data"));
        assertEquals(SecurityErrorResponse.correlationId(request),response.getHeader("X-Request-Id"));
        assertEquals("no-store",response.getHeader("Cache-Control"));
    }

    @Test void invalidBearerIs401InvalidCredentialsWithoutTokenDisclosure() throws Exception {
        var request=new MockHttpServletRequest("GET","/workspaces/15/rewards/history");
        request.addHeader("Authorization","Bearer private-do-not-print");
        var response=new MockHttpServletResponse();
        when(jwt.extractUsername("private-do-not-print")).thenThrow(
                new io.jsonwebtoken.MalformedJwtException("private-do-not-print"));
        new JwtAuthenticationFilter(jwt,details,accounts,sessions).doFilter(request,response,chain);
        new RestAuthenticationEntryPoint().commence(request,response,
                new BadCredentialsException("bad"));
        assertEquals(401,response.getStatus());
        assertTrue(response.getContentAsString().contains("\"code\":\"AUTH_INVALID_CREDENTIALS\""));
        assertFalse(response.getContentAsString().contains("private-do-not-print"));
    }

    @Test void revokedWorkspaceSessionIs401SessionInvalidNotGenericMissingAuth() throws Exception {
        var request=new MockHttpServletRequest("GET","/workspaces/15/rewards/history");
        request.addHeader("Authorization","Bearer synthetic");
        var response=new MockHttpServletResponse();
        var user=User.withUsername("synthetic").password("none").roles("USER").build();
        when(jwt.extractUsername("synthetic")).thenReturn("synthetic");
        when(details.loadUserByUsername("synthetic")).thenReturn(user);
        when(jwt.isTokenValid("synthetic",user)).thenReturn(true);
        when(jwt.extractWorkspaceId("synthetic")).thenReturn(15L);
        var account=mock(com.olehkobylianskyi.familypoints.entity.UserAccount.class);
        when(accounts.findWithSecurityDataByUsername("synthetic"))
                .thenReturn(java.util.Optional.of(account));
        when(sessions.requireSession(account,15L))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN,"hidden member details"));
        new JwtAuthenticationFilter(jwt,details,accounts,sessions).doFilter(request,response,chain);
        new RestAuthenticationEntryPoint().commence(request,response,new BadCredentialsException("no"));
        assertEquals(401,response.getStatus());
        assertTrue(response.getContentAsString().contains("\"code\":\"AUTH_SESSION_INVALID\""));
        assertFalse(response.getContentAsString().contains("hidden member details"));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test void authenticationDbFailureIs503AndStopsDownstreamHandler() throws Exception {
        var request=new MockHttpServletRequest("GET","/workspaces/15/rewards/history");
        request.addHeader("Authorization","Bearer synthetic");
        var response=new MockHttpServletResponse();
        when(jwt.extractUsername("synthetic")).thenReturn("synthetic");
        when(details.loadUserByUsername("synthetic")).thenThrow(
                new DataAccessResourceFailureException("private JDBC hostname"));
        new JwtAuthenticationFilter(jwt,details,accounts,sessions).doFilter(request,response,chain);
        assertEquals(503,response.getStatus());
        assertTrue(response.getContentAsString().contains("\"code\":\"AUTH_SERVICE_UNAVAILABLE\""));
        assertFalse(response.getContentAsString().contains("private JDBC hostname"));
        verifyNoInteractions(chain);
    }

    @Test void accessDeniedKeeps403WithSafeCodeAndDoesNotReport401() throws Exception {
        var request=new MockHttpServletRequest("GET","/workspaces/15/rewards/history");
        var response=new MockHttpServletResponse();
        new RestAccessDeniedHandler().handle(request,response,
                new org.springframework.security.access.AccessDeniedException("private permission"));
        assertEquals(403,response.getStatus());
        assertTrue(response.getContentAsString().contains("\"code\":\"ACCESS_DENIED\""));
        assertFalse(response.getContentAsString().contains("private permission"));
        assertNotNull(response.getHeader("X-Request-Id"));
    }

    @Test void missingScopedWiringIsServiceFailure() throws Exception {
        var request = new MockHttpServletRequest("GET", "/workspaces/15/rewards/history");
        request.addHeader("Authorization", "Bearer synthetic");
        var response = new MockHttpServletResponse();
        var user = User.withUsername("synthetic").password("none").roles("USER").build();
        when(jwt.extractUsername("synthetic")).thenReturn("synthetic");
        when(details.loadUserByUsername("synthetic")).thenReturn(user);
        when(jwt.isTokenValid("synthetic", user)).thenReturn(true);
        when(jwt.extractWorkspaceId("synthetic")).thenReturn(15L);
        new JwtAuthenticationFilter(jwt, details).doFilter(request, response, chain);
        assertEquals(503, response.getStatus());
        assertTrue(response.getContentAsString().contains("\"code\":\"AUTH_SERVICE_UNAVAILABLE\""));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verifyNoInteractions(chain);
    }

    @Test void workspaceServiceFailureIsNotPermissionDenial() throws Exception {
        var request = new MockHttpServletRequest("GET", "/workspaces/15/rewards/history");
        request.setServletPath("/workspaces/15/rewards/history");
        var response = new MockHttpServletResponse();
        var currentUser = mock(CurrentUserService.class);
        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                        "synthetic", null, java.util.List.of()));
        when(currentUser.belongsToWorkspace(15L)).thenThrow(
                new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "private details"));
        new WorkspaceIsolationFilter(currentUser).doFilter(request, response, chain);
        assertEquals(503, response.getStatus());
        assertTrue(response.getContentAsString().contains("\"code\":\"AUTH_SERVICE_UNAVAILABLE\""));
        assertFalse(response.getContentAsString().contains("private details"));
        assertNotNull(response.getHeader("X-Request-Id"));
        verifyNoInteractions(chain);
    }
}
