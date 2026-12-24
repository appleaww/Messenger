package io.github.appleaww.messenger.realtime;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.SimpleAsyncTaskExecutor;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.List;

@Configuration(proxyBeanMethods = false)
public class RedisConfig {

    @Bean(defaultCandidate = false)
    public ThreadPoolTaskExecutor realtimeDispatcher() {
        ThreadPoolTaskExecutor executor =
                new ThreadPoolTaskExecutor();

        executor.setThreadNamePrefix("realtime-dispatch-");
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(4096);

        return executor;
    }

    @Bean
    public RedisMessageListenerContainer realtimeListeners(
            RedisConnectionFactory connectionFactory,
            RealtimeBus realtimeBus,
            @Qualifier("realtimeDispatcher")
            ThreadPoolTaskExecutor dispatcher) {

        RedisMessageListenerContainer container =
                new RedisMessageListenerContainer();

        container.setConnectionFactory(connectionFactory);

        container.setSubscriptionExecutor(new SimpleAsyncTaskExecutor("redis-sub-"));

        container.setTaskExecutor(dispatcher);

        container.addMessageListener(
                realtimeBus,
                List.of(
                        new ChannelTopic(RealtimeBus.MESSAGES),
                        new ChannelTopic(RealtimeBus.RECEIPTS),
                        new ChannelTopic(RealtimeBus.TYPING),
                        new ChannelTopic(RealtimeBus.STATUS)
                )
        );

        return container;
    }
}