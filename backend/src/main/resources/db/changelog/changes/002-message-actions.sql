ALTER TABLE messages
    ADD COLUMN edited_at timestamptz,
    ADD COLUMN reply_to_id bigint REFERENCES messages(id) ON DELETE SET NULL,
    ADD COLUMN forwarded boolean NOT NULL DEFAULT false;
CREATE INDEX messages_reply_to_idx ON messages(reply_to_id) WHERE reply_to_id IS NOT NULL;
ALTER TABLE chats ADD COLUMN pinned_message_id bigint REFERENCES messages(id) ON DELETE SET NULL;
CREATE INDEX chats_pinned_idx ON chats(pinned_message_id) WHERE pinned_message_id IS NOT NULL;

CREATE TABLE message_reactions (
    message_id bigint NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji varchar(16) NOT NULL,
    PRIMARY KEY (message_id, user_id)
);
CREATE TABLE hidden_messages (
    message_id bigint NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (message_id, user_id)
);
--rollback DROP TABLE hidden_messages, message_reactions;
--rollback ALTER TABLE chats DROP COLUMN pinned_message_id;
--rollback ALTER TABLE messages DROP COLUMN forwarded, DROP COLUMN reply_to_id, DROP COLUMN edited_at;