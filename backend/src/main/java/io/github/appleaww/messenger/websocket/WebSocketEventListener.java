package io.github.appleaww.messenger.websocket;

import io.github.appleaww.messenger.service.OnlineStatusService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
@RequiredArgsConstructor
public class WebSocketEventListener {

    private final OnlineStatusService onlineStatusService;

    @EventListener
    public void connected(SessionConnectedEvent event) {
        String sessionId = SimpMessageHeaderAccessor.getSessionId(event.getMessage().getHeaders());

        if (sessionId != null && event.getUser() instanceof Authentication auth && auth.getPrincipal() instanceof UserPrincipal user) {
            onlineStatusService.userConnected(user.getUserId(), sessionId);
        }
    }

    @EventListener
    public void disconnected(SessionDisconnectEvent event) {
        if (event.getUser() instanceof Authentication auth && auth.getPrincipal() instanceof UserPrincipal user) {
            onlineStatusService.userDisconnected(user.getUserId(), event.getSessionId());
        }
    }
}