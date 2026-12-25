import * as Dialog from '@radix-ui/react-dialog';
import type { ChatListItem, MessageCommand, MessageDTO } from '@/services/chatService';

interface Props {
    action: 'delete' | 'forward';
    message: MessageDTO;
    mine: boolean;
    chats: ChatListItem[];
    busy: boolean;
    error: string;
    close: () => void;
    submit: (command: MessageCommand) => void;
}

export function MessageDialog({ action, message, mine, chats, busy, error, close, submit }: Props) {
    const deleting = action === 'delete';
    return (
        <Dialog.Root open onOpenChange={open => { if (!open && !busy) close(); }}>
            <Dialog.Portal>
                <Dialog.Overlay className="msg-overlay"/>
                <Dialog.Content className="msg-dialog">
                    <Dialog.Title>{deleting ? 'Удалить сообщение?' : 'Переслать в чат'}</Dialog.Title>
                    <Dialog.Description>{message.content}</Dialog.Description>
                    {error && <p role="alert" className="msg-danger">{error}</p>}
                    <Dialog.Close asChild><button disabled={busy}>Отмена</button></Dialog.Close>
                    {deleting ? <>
                        <button disabled={busy} onClick={() => submit({ action: 'hide' })}>Удалить у себя</button>
                        {mine && <button className="msg-danger" disabled={busy}
                            onClick={() => submit({ action: 'delete' })}>Удалить у всех</button>}
                    </> : chats.length > 0 ? chats.map(chat => (
                        <button disabled={busy} key={chat.chatId} onClick={() => submit({
                            action: 'forward', targetChatId: chat.chatId
                        })}>{chat.companionName}</button>
                    )) : <p>Пока нет других чатов</p>}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}