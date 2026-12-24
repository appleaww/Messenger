package io.github.appleaww.messenger.realtime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
public class RedisPresence {

    private static final String PREFIX = "messenger:v1:{presence}:";

    private static final String INDEX = PREFIX + "deadlines";

    private static final DefaultRedisScript<String> CHANGE = script("presence", String.class);

    private static final DefaultRedisScript<List> QUERY = script("presence-query", List.class);

    private final StringRedisTemplate redis;


    private final String nodeId = UUID.randomUUID().toString();

    private final long ttlMs;

    public RedisPresence(StringRedisTemplate redis, @Value("${messenger.presence.ttl-ms:60000}")long ttlMs) {
        this.redis = redis;
        this.ttlMs = ttlMs;
    }

    private static <T> DefaultRedisScript<T> script(String name, Class<T> resultType) {
        DefaultRedisScript<T> script = new DefaultRedisScript<>();

        script.setLocation(new ClassPathResource("redis/" + name + ".lua"));
        script.setResultType(resultType);
        return script;
    }

    public enum Action {
        CONNECT,
        RENEW,
        DISCONNECT,
        CLEANUP
    }

    public record Change(
            boolean changed,
            boolean online,
            Instant at,
            long durationMs,
            boolean fresh
    ) {}

    public Change apply(Action action, Long userId, String sessionId) {

        String userKey = PREFIX + userId;
        String uniqueSessionId = nodeId + ":" + sessionId;
        String result = redis.execute(
                CHANGE,
                List.of(INDEX, userKey + ":sessions", userKey + ":start:" + uniqueSessionId),
                action.name().toLowerCase(Locale.ROOT),
                userId.toString(),
                uniqueSessionId,
                Long.toString(ttlMs),
                RealtimeBus.STATUS
        );

        String[] parts = result.split(":");

        return new Change(
                !parts[0].equals("-"),
                parts[0].equals("1"),
                Instant.ofEpochMilli(
                        Long.parseLong(parts[1])
                ),
                Long.parseLong(parts[2]),
                parts[3].equals("1")
        );
    }

    public boolean isOnline(Long userId) {
        return !query(userId.toString()).isEmpty();
    }

    public Set<Long> onlineUsers() {
        return query("online");
    }

    public Set<Long> expiredUsers() {
        return query("expired");
    }

    private Set<Long> query(String mode) {

        List<?> ids = redis.execute(QUERY, List.of(INDEX), mode);

        return ids.stream()
                .map(id -> Long.valueOf(id.toString()))
                .collect(Collectors.toSet());
    }
}