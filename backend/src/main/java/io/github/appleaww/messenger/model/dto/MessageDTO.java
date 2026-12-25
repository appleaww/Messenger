package io.github.appleaww.messenger.model.dto;

import java.time.Instant;
import java.util.Map;

public record MessageDTO(Long id,
                         String content,
                         Instant sendingTime,
                         Long senderId,
                         String senderUsername,
                         String senderName,
                         boolean isRead,
                         boolean isMine,
                         Long replyToId,
                         boolean forwarded,
                         Instant editedAt,
                         Map<Long, String> reactions) {
}
