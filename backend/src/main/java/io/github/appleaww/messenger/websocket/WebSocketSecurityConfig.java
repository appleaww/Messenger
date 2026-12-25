package io.github.appleaww.messenger.websocket;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.config.annotation.web.socket.EnableWebSocketSecurity;
import org.springframework.security.messaging.access.intercept.MessageMatcherDelegatingAuthorizationManager;

@Configuration
@EnableWebSocketSecurity
public class WebSocketSecurityConfig {

    @Bean
    public AuthorizationManager<Message<?>> messageAuthorizationManager(
            MessageMatcherDelegatingAuthorizationManager.Builder messages) {
        messages.simpTypeMatchers(
                        SimpMessageType.CONNECT,
                        SimpMessageType.DISCONNECT,
                        SimpMessageType.HEARTBEAT
                ).permitAll()

                .simpSubscribeDestMatchers("/user/queue/chat-messages", "/user/queue/chat-updates", "/user/queue/typing-events", "/user/queue/read-receipts", "/topic/online-status").authenticated()
                .simpTypeMatchers(SimpMessageType.SUBSCRIBE).denyAll()
                .simpDestMatchers("/app/chat.sendMessage", "/app/chat.typing", "/app/chat.readMessages").authenticated()
                .simpTypeMatchers(SimpMessageType.UNSUBSCRIBE).authenticated()
                .anyMessage().denyAll();

        return messages.build();
    }
    @Bean
    public ChannelInterceptor csrfChannelInterceptor() {
        return new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                return message;
            }
        };
    }
}