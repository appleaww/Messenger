package io.github.appleaww.messenger.realtime;

import java.util.List;

public record ChatChange(Long chatId, String kind, List<Long> recipients) {
    public record Notice(Long chatId, String kind) {}
}