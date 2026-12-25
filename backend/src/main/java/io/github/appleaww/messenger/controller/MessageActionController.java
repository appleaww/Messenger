package io.github.appleaww.messenger.controller;

import io.github.appleaww.messenger.model.entity.User;
import io.github.appleaww.messenger.service.MessageActionService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/chats/{chatId}/messages/{messageId}")
public class MessageActionController {
    private final MessageActionService actions;

    @PostMapping("/actions")
    public MessageActionService.Result apply(@PathVariable Long chatId, @PathVariable Long messageId,
                                             @RequestBody MessageActionService.Command command, @AuthenticationPrincipal User user) {
        return actions.apply(chatId, messageId, command, user.getId());
    }
}