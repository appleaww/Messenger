package io.github.appleaww.messenger.service;

import io.github.appleaww.messenger.metrics.MetricsService;
import io.github.appleaww.messenger.model.entity.Chat;
import io.github.appleaww.messenger.model.entity.Message;
import io.github.appleaww.messenger.model.entity.User;
import io.github.appleaww.messenger.realtime.ChatChange;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class MessageActionService {
    private static final Set<String> EMOJI = Set.of("👍", "❤️", "😂", "\uD83E\uDD2F", "😢", "🔥");
    private final EntityManager em;
    private final ApplicationEventPublisher events;
    private final MetricsService metrics;

    public record Command(String action, String content, String emoji, Long targetChatId) {}
    public record Result(Long chatId, Long messageId) {}

    @Transactional
    public Result apply(Long chatId, Long messageId, Command cmd, Long actor) {
        if (cmd.action() == null) throw new IllegalArgumentException("Укажи действие");
        boolean forward = "forward".equals(cmd.action());
        Long target = forward ? cmd.targetChatId() : chatId;
        if (target == null || (forward && chatId.equals(target))) {
            throw new IllegalArgumentException("Выбери другой чат");
        }
        Chat first = accessible(Math.min(chatId, target), actor);
        Chat second = forward ? accessible(Math.max(chatId, target), actor) : first;
        Chat source = first.getId().equals(chatId) ? first : second;
        Chat destination = first.getId().equals(target) ? first : second;
        Message message = em.find(Message.class, messageId, LockModeType.PESSIMISTIC_WRITE);
        if (message == null || !message.getChat().getId().equals(chatId) || !message.visibleTo(actor)) {
            throw new EntityNotFoundException("Сообщение недоступно");
        }
        Long affected = messageId;
        switch (cmd.action()) {
            case "edit" -> {
                requireAuthor(message, actor);
                message.setContent(validText(cmd.content()));
                message.setEditedAt(Instant.now());
            }
            case "hide" -> message.getHiddenFor().add(actor);
            case "delete" -> {
                requireAuthor(message, actor);
                if (messageId.equals(source.getPinnedMessageId())) source.setPinnedMessageId(null);
                em.remove(message);
            }
            case "react" -> {
                if (cmd.emoji() == null) message.getReactions().remove(actor);
                else if (EMOJI.contains(cmd.emoji())) message.getReactions().put(actor, cmd.emoji());
                else throw new IllegalArgumentException("Такая реакция недоступна");
            }
            case "pin" -> source.setPinnedMessageId(messageId);
            case "unpin" -> {
                if (messageId.equals(source.getPinnedMessageId())) source.setPinnedMessageId(null);
            }
            case "reply", "forward" -> {
                Message created = new Message();
                created.setChat(destination);
                created.setSender(em.getReference(User.class, actor));
                created.setSendingTime(Instant.now());
                created.setForwarded(forward);
                created.setContent(forward ? message.getContent() : validText(cmd.content()));
                if (!forward) created.setReplyToId(messageId);
                em.persist(created);
                affected = created.getId();
                metrics.messageSent();
            }
            default -> throw new IllegalArgumentException("Неизвестное действие");
        }
        if ("edit".equals(cmd.action()) || "delete".equals(cmd.action()) || forward || "reply".equals(cmd.action())) {
            String preview = em.createQuery("""
                    select m.content from Message m where m.chat = :chat
                    order by m.sendingTime desc, m.id desc
                    """, String.class)
                    .setParameter("chat", destination).setMaxResults(1)
                    .getResultList().stream().findFirst().orElse("Send the first message!");
            destination.setLastMessage(preview);
        }
        List<Long> recipients = "hide".equals(cmd.action()) ? List.of(actor)
                : destination.getParticipants().stream().map(User::getId).toList();
        events.publishEvent(new ChatChange(target, cmd.action(), recipients));
        return new Result(target, affected);
    }

    private Chat accessible(Long id, Long actor) {
        Chat chat = em.find(Chat.class, id, LockModeType.PESSIMISTIC_WRITE);
        if (chat == null || chat.getParticipants().stream().noneMatch(u -> actor.equals(u.getId()))) {
            throw new AccessDeniedException("Нет доступа к чату");
        }
        return chat;
    }

    private static void requireAuthor(Message message, Long actor) {
        if (!actor.equals(message.getSender().getId())) throw new AccessDeniedException("Только для автора");
    }

    private static String validText(String content) {
        if (content == null || content.isBlank() || content.codePointCount(0, content.length()) > 255) {
            throw new IllegalArgumentException("Допустимо от 1 до 255 символов");
        }
        return content.strip();
    }
}