package io.github.appleaww.messenger.websocket;

import io.github.appleaww.messenger.model.dto.TypingDTO;
import io.github.appleaww.messenger.model.dto.request.MessageCreateRequestDTO;
import io.github.appleaww.messenger.model.dto.request.ReadReceiptRequestDTO;
import io.github.appleaww.messenger.model.dto.response.MessageCreateResponseDTO;
import io.github.appleaww.messenger.model.dto.response.ReadReceiptResponseDTO;
import io.github.appleaww.messenger.realtime.RealtimeBus;
import io.github.appleaww.messenger.service.MessageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;

import java.security.Principal;

@Controller
@RequiredArgsConstructor
@Slf4j
public class MessageController {

    private final RealtimeBus realtimeBus;
    private final MessageService messageService;

    @MessageMapping("/chat.sendMessage")
    public void sendMessage(
            @Payload MessageCreateRequestDTO request,
            Principal principal) {

        if (principal == null) {
            log.error("User principal is null");
            return;
        }

        Authentication authentication = (Authentication) principal;

        UserPrincipal userPrincipal = (UserPrincipal) authentication.getPrincipal();

        MessageCreateResponseDTO response = messageService.createMessage(request, userPrincipal.getUser());

        realtimeBus.publish(response);

        log.debug("Message published from User {} to User {}", response.senderId(), response.recipientId());
    }

    @MessageMapping("/chat.readMessages")
    public void markMessagesAsRead(
            @Payload ReadReceiptRequestDTO request,
            Principal principal) {

        if (principal == null) {
            log.error("User principal is null");
            return;
        }

        Authentication authentication = (Authentication) principal;

        UserPrincipal userPrincipal = (UserPrincipal) authentication.getPrincipal();

        ReadReceiptResponseDTO response = messageService.processReadReceipt(request, userPrincipal.getUser());

        realtimeBus.publish(response);

        log.debug("User {} read messages in chat {}", userPrincipal.getUserId(), request.chatId());
    }

    @MessageMapping("/chat.typing")
    public void displayTypingProcess(@Payload TypingDTO typingDTO, Principal principal) {

        if (principal == null) {
            log.error("User principal is null");
            return;
        }

        Authentication authentication = (Authentication) principal;

        UserPrincipal userPrincipal = (UserPrincipal) authentication.getPrincipal();

        TypingDTO response = messageService.processTyping(typingDTO, userPrincipal.getUser());

        realtimeBus.publish(response);
    }
}