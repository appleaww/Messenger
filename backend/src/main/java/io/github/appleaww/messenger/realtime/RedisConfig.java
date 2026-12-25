package io.github.appleaww.messenger.realtime;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.List;

@Configuration(proxyBeanMethods = false)
public class RedisConfig {
    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor realtimeDispatcher() {
        var dispatcher = new ThreadPoolTaskExecutor();
        dispatcher.setThreadNamePrefix("realtime-dispatch-");
        dispatcher.setCorePoolSize(1);
        dispatcher.setMaxPoolSize(1);
        dispatcher.setQueueCapacity(4096);
        return dispatcher;
    }

    @Bean
    RedisMessageListenerContainer realtimeListeners(RedisConnectionFactory connectionFactory, RealtimeBus bus, @Qualifier("realtimeDispatcher") ThreadPoolTaskExecutor dispatcher) {
        var listeners = new RedisMessageListenerContainer();
        listeners.setConnectionFactory(connectionFactory);
        listeners.setSubscriptionExecutor(new org.springframework.core.task.SimpleAsyncTaskExecutor("redis-sub-"));
        listeners.setTaskExecutor(dispatcher);
        listeners.addMessageListener(bus, List.of(
                new ChannelTopic(RealtimeBus.CHANGES),
                new ChannelTopic(RealtimeBus.MESSAGES), new ChannelTopic(RealtimeBus.RECEIPTS),
                new ChannelTopic(RealtimeBus.TYPING), new ChannelTopic(RealtimeBus.STATUS)));
        return listeners;
    }
}