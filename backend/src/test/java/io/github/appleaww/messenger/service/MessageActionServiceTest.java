package io.github.appleaww.messenger.service;

import io.github.appleaww.messenger.metrics.MetricsService;
import io.github.appleaww.messenger.model.entity.Chat;
import io.github.appleaww.messenger.model.entity.Message;
import io.github.appleaww.messenger.model.entity.User;
import io.github.appleaww.messenger.realtime.ChatChange;
import io.github.appleaww.messenger.service.MessageActionService.Command;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.Set;

import static jakarta.persistence.LockModeType.PESSIMISTIC_WRITE;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class MessageActionServiceTest {
    private final EntityManager em = mock(EntityManager.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final MessageActionService service = new MessageActionService(em, events, mock(MetricsService.class));
    private final Chat chat = new Chat();
    private final Message message = new Message();

    @BeforeEach
    void prepare() {
        User sender = new User();
        sender.setId(1L);
        User recipient = new User();
        recipient.setId(2L);
        chat.setId(10L);
        chat.setParticipants(Set.of(sender, recipient));
        message.setId(12L);
        message.setChat(chat);
        message.setSender(sender);
        message.setContent("text");
        when(em.find(Chat.class, 10L, PESSIMISTIC_WRITE)).thenReturn(chat);
        when(em.find(Message.class, 12L, PESSIMISTIC_WRITE)).thenReturn(message);
    }

    @Test
    void onlySenderMayEditOrDeleteForBoth() {
        for (String action : List.of("edit", "delete")) {
            assertThrows(AccessDeniedException.class, () ->
                    service.apply(10L, 12L, new Command(action, "replacement", null, null), 2L));
        }
        assertEquals("text", message.getContent());
        verify(em, never()).remove(message);
        verifyNoInteractions(events);
    }

    @Test
    void hideOnlyNotifiesActorAndBlocksFurtherUse() {
        service.apply(10L, 12L, new Command("hide", null, null, null), 2L);
        verify(events).publishEvent(new ChatChange(10L, "hide", List.of(2L)));
        assertTrue(message.visibleTo(1L));
        assertFalse(message.visibleTo(2L));
        assertThrows(EntityNotFoundException.class, () ->
                service.apply(10L, 12L, new Command("pin", null, null, null), 2L));
    }

    @Test
    void staleUnpinDoesNotRemoveAnotherPin() {
        chat.setPinnedMessageId(13L);
        service.apply(10L, 12L, new Command("unpin", null, null, null), 1L);
        assertEquals(13L, chat.getPinnedMessageId());
    }

    @Test
    void replaceThenRemoveReaction() {
        for (String emoji : List.of("🔥", "👍")) {
            service.apply(10L, 12L, new Command("react", null, emoji, null), 1L);
        }
        assertEquals(1, message.getReactions().size());
        assertEquals("👍", message.getReactions().get(1L));
        service.apply(10L, 12L, new Command("react", null, null, null), 1L);
        assertTrue(message.getReactions().isEmpty());
    }

    @Test
    void invalidReplyAndUnauthorizedForwardDoNotPublish() {
        assertThrows(IllegalArgumentException.class, () ->
                service.apply(10L, 12L, new Command("reply", "x".repeat(256), null, null), 1L));
        assertThrows(AccessDeniedException.class, () ->
                service.apply(10L, 12L, new Command("forward", null, null, 11L), 1L));
        verifyNoInteractions(events);
    }
}