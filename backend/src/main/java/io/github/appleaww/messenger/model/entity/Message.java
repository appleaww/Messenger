package io.github.appleaww.messenger.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.*;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;

@Entity
@DynamicUpdate
@Table(name = "messages", schema = "public")
@AllArgsConstructor
@Getter
@Setter
@NoArgsConstructor
public class Message {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sending_time", columnDefinition = "TIMESTAMP WITH TIME ZONE", nullable = false)
    private Instant sendingTime;

    @Column(name = "message_content")
    private String content;

    @Column(name = "is_read", nullable = false)
    private boolean isRead = false;

    @ManyToOne
    @JoinColumn(name = "chat_id", nullable = false)
    private Chat chat;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false)
    private User sender;

    @Column(name = "edited_at")
    private Instant editedAt;

    @Column(name = "reply_to_id")
    private Long replyToId;

    @Column(nullable = false)
    private boolean forwarded;

    @ElementCollection
    @CollectionTable(name = "hidden_messages", joinColumns = @JoinColumn(name = "message_id", nullable = false))
    @Column(name = "user_id", nullable = false)
    @Fetch(FetchMode.SUBSELECT)
    private Set<Long> hiddenFor = new HashSet<>();

    @ElementCollection
    @CollectionTable(name = "message_reactions", joinColumns = @JoinColumn(name = "message_id", nullable = false))
    @MapKeyColumn(name = "user_id")
    @Column(name = "emoji", length = 16, nullable = false)
    @Fetch(FetchMode.SUBSELECT)
    private Map<Long, String> reactions = new HashMap<>();

    public boolean visibleTo(Long userId) {
        return !hiddenFor.contains(userId);
    }

    @Override
    public boolean equals(Object o){
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Message message = (Message)o;
        return Objects.equals(id, message.id);
    }

    @Override
    public int hashCode(){
        return Objects.hashCode(id);
    }
}