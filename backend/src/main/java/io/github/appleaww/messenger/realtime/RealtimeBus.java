package io.github.appleaww.messenger.realtime;

import io.github.appleaww.messenger.model.dto.OnlineStatusDTO;
import io.github.appleaww.messenger.model.dto.TypingDTO;
import io.github.appleaww.messenger.model.dto.response.MessageCreateResponseDTO;
import io.github.appleaww.messenger.model.dto.response.ReadReceiptResponseDTO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

@Component
@Slf4j
@RequiredArgsConstructor
public class RealtimeBus implements MessageListener {
    static final String CHANGES = "messenger:v1:chat:updates";
    static final String MESSAGES = "messenger:v1:chat:messages";
    static final String RECEIPTS = "messenger:v1:chat:read-receipts";
    static final String TYPING = "messenger:v1:chat:typing";
    static final String STATUS = "messenger:v1:user:online-status";

    private final StringRedisTemplate redis;
    private final ObjectMapper json;
    private final SimpMessagingTemplate localBroker;

    @TransactionalEventListener
    public void afterCommit(ChatChange change) {
        try {
            redis.convertAndSend(CHANGES, json.writeValueAsString(change));
        } catch (RuntimeException ex) {
            log.error("Cannot notify clients of a change in chat {}", change.chatId(), ex);
        }
    }

    public void publish(MessageCreateResponseDTO message) {
        redis.convertAndSend(MESSAGES, json.writeValueAsString(message));
    }

    public void publish(ReadReceiptResponseDTO receipt) {
        redis.convertAndSend(RECEIPTS, json.writeValueAsString(receipt));
    }

    public void publish(TypingDTO typing) {
        redis.convertAndSend(TYPING, json.writeValueAsString(typing));
    }

    @Override
    public void onMessage(Message event, byte[] pattern) {
        String channel = new String(event.getChannel(), StandardCharsets.UTF_8);
        switch (channel) {
            case CHANGES -> {
                var change = json.readValue(event.getBody(), ChatChange.class);
                var notice = new ChatChange.Notice(change.chatId(), change.kind());
                change.recipients().forEach(id -> send(id, "/queue/chat-updates", notice));
            }
            case MESSAGES -> {
                var message = json.readValue(event.getBody(), MessageCreateResponseDTO.class);
                send(message.senderId(), "/queue/chat-messages", message);
                if (!message.senderId().equals(message.recipientId())) {
                    send(message.recipientId(), "/queue/chat-messages", message);
                }
            }
            case RECEIPTS -> {
                var receipt = json.readValue(event.getBody(), ReadReceiptResponseDTO.class);
                send(receipt.recipientId(), "/queue/read-receipts", receipt);
            }
            case TYPING -> {
                var typing = json.readValue(event.getBody(), TypingDTO.class);
                send(typing.recipientId(), "/queue/typing-events", typing);
            }
            case STATUS -> {
                String[] parts = new String(event.getBody(), StandardCharsets.UTF_8).split(":");
                var status = new OnlineStatusDTO(Long.valueOf(parts[0]), "1".equals(parts[1]),
                        Instant.ofEpochMilli(Long.parseLong(parts[2])));
                localBroker.convertAndSend("/topic/online-status", status);
            }
            default -> log.warn("Unexpected Redis channel {}", channel);
        }
    }

    private void send(Long userId, String destination, Object payload) {
        localBroker.convertAndSendToUser(userId.toString(), destination, payload);
    }
}