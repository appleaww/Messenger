package io.github.appleaww.messenger.service;

import io.github.appleaww.messenger.metrics.MetricsService;
import io.github.appleaww.messenger.realtime.RedisPresence;
import io.github.appleaww.messenger.realtime.RedisPresence.Action;
import io.github.appleaww.messenger.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class OnlineStatusService {

    private final RedisPresence presence;
    private final SimpUserRegistry localSessions;
    private final UserRepository userRepository;
    private final MetricsService metrics;

    public void userConnected(Long userId, String sessionId) {
        update(Action.CONNECT, userId, sessionId);
    }

    public void userDisconnected(Long userId, String sessionId) {
        update(Action.DISCONNECT, userId, sessionId);
    }

    @Scheduled(fixedDelay = 15000)
    public void renewSessions() {
        for (var user : localSessions.getUsers()) {
            for (var session : user.getSessions()) {
                update(Action.RENEW, Long.valueOf(user.getName()), session.getId());
            }
        }
    }

    @Scheduled(fixedDelay = 5000)
    public void removeExpiredSessions() {
        for (Long userId : presence.expiredUsers()) {
            update(Action.CLEANUP, userId, "");
        }
    }

    private void update(Action action, Long userId, String sessionId) {
        RedisPresence.Change change = presence.apply(action, userId, sessionId);
        if (change.changed()) {
            try {
                userRepository.updatePresence(userId, change.online(), change.at());

            } catch (DataAccessException e) {
                log.warn("Failed to update PostgreSQL presence for user {}", userId, e);
            }
        }

        if (action == Action.CONNECT && change.fresh()) {
            metrics.recordUserActivity(userId.toString(), "session_started");
        }
        if (change.durationMs() >= 0) {metrics.recordSessionDuration(change.durationMs());
        }
    }

    public boolean isUserOnline(Long userId) {
        return presence.isOnline(userId);
    }

    public Set<Long> getOnlineUsers() {
        return presence.onlineUsers();
    }
}