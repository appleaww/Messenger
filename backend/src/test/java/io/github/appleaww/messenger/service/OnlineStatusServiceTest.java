package io.github.appleaww.messenger.service;

import io.github.appleaww.messenger.metrics.MetricsService;
import io.github.appleaww.messenger.realtime.RedisPresence;
import io.github.appleaww.messenger.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.user.SimpUserRegistry;

import java.time.Instant;
import java.util.Set;

import static io.github.appleaww.messenger.realtime.RedisPresence.Action.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class OnlineStatusServiceTest {
    private final RedisPresence presence = mock(RedisPresence.class);
    private final SimpUserRegistry registry = mock(SimpUserRegistry.class);
    private final UserRepository users = mock(UserRepository.class);
    private final MetricsService metrics = mock(MetricsService.class);
    private final OnlineStatusService service = new OnlineStatusService(presence, registry, users, metrics);
    private final Instant now = Instant.now();

    @Test
    void firstConnectionUpdatesStatus() {
        when(presence.apply(CONNECT, 1L, "a")).thenReturn(new RedisPresence.Change(true, true, now, -1, true));
        service.userConnected(1L, "a");
        verify(users).updatePresence(1L, true, now);
        verify(metrics).recordUserActivity("1", "session_started");
    }

    @Test
    void anotherDeviceStillConnected() {
        when(presence.apply(DISCONNECT, 1L, "a")).thenReturn(new RedisPresence.Change(false, false, now, 57, false));
        service.userDisconnected(1L, "a");
        verifyNoInteractions(users);
        verify(metrics).recordSessionDuration(57);
    }

    @Test
    void lastSessionDisconnected() {
        when(presence.apply(DISCONNECT, 1L, "b")).thenReturn(new RedisPresence.Change(true, false, now, 82, false));
        service.userDisconnected(1L, "b");
        verify(users).updatePresence(1L, false, now);
        verify(metrics).recordSessionDuration(82);
    }

    @Test
    void statusQueriesUseRedis() {
        when(presence.isOnline(2L)).thenReturn(true);
        when(presence.onlineUsers()).thenReturn(Set.of(2L, 3L));
        assertThat(service.isUserOnline(2L)).isTrue();
        assertThat(service.getOnlineUsers()).containsExactlyInAnyOrder(2L, 3L);
        verifyNoInteractions(registry);
    }
}