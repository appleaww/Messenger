import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Send, Paperclip, Smile, Pin, PinOff, X, Check } from 'lucide-react';
import { MessageDialog } from '@/components/chat/MessageDialog';
import { MessageBubble, type Selection } from '@/components/chat/MessageBubble';
import { ChatSidebar } from '@/components/chat/ChatSidebar';
import { chatService, ChatDetail, ChatListItem, statusService, MessageDTO, MessageCommand } from '@/services/chatService';
import { websocketService, OnlineStatus } from '@/services/websocketService';
import { authService } from '@/services/authService';
import { cn } from '@/lib/utils';
import './ChatPage.css';

interface ChatPageProps {
    chatId: number;
    onBack: () => void;
    onChatSelect: (chatId: number) => void;
}

export const ChatPage: React.FC<ChatPageProps> = ({ chatId, onBack, onChatSelect }) => {
    const [chatDetail, setChatDetail] = useState<ChatDetail | null>(null);
    const [allChats, setAllChats] = useState<ChatListItem[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [companionTyping, setCompanionTyping] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isOnline, setIsOnline] = useState(false);
    const [compose, setCompose] = useState<{ type: 'reply' | 'edit'; id: number } | null>(null);
    const [dialog, setDialog] = useState<{ type: 'forward' | 'delete'; id: number } | null>(null);
    const [editText, setEditText] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const isTypingRef = useRef(false);
    const currentUserId = authService.getUserId();
    const companionId = allChats.find(c => c.chatId === chatId)?.companionId;
    const messages = chatDetail?.messages ?? [];
    const byId = new Map(messages.map(m => [m.id, m]));
    const pinned = byId.get(chatDetail?.pinnedMessageId ?? -1);
    const selected = compose && byId.get(compose.id);
    const modalMessage = dialog && byId.get(dialog.id);
    const editing = compose?.type === 'edit';
    const value = editing ? editText : newMessage;
    const lastId = messages[messages.length - 1]?.id;
    const version = useRef(0);
    const listVersion = useRef(0);

    const loadList = useCallback(async () => {
        const v = ++listVersion.current;
        try {
            const chats = await chatService.getAllChats();
            if (v === listVersion.current) setAllChats(chats.map(c => c.chatId === chatId
                ? { ...c, unreadMessagesCount: 0 } : c));
        } catch {
            if (v === listVersion.current) setError('Не удалось обновить список чатов');
        }
    }, [chatId]);

    const refresh = useCallback(async () => {
        const v = ++version.current;
        try {
            const detail = await chatService.openChat(chatId);
            if (v === version.current) setChatDetail(detail);
        } catch {
            if (v === version.current) setError('Не удалось обновить переписку');
        } finally {
            if (v === version.current) setLoading(false);
        }
    }, [chatId]);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        function reload(id: number) {
            if (id !== chatId) { void loadList(); return; }
            if (timer !== undefined) return;
            timer = setTimeout(() => {
                timer = undefined;
                void refresh();
            }, 45);
        }
        const sync = () => { void refresh(); void loadList(); };
        sync();
        const offReady = websocketService.onConnected(sync);
        const offUpdate = websocketService.onChange(event => reload(event.chatId));
        const offMessage = websocketService.onMessage(event => reload(event.chatId));
        const offRead = websocketService.onReadReceipt(event => {
            if (event.chatId === chatId) reload(chatId);
        });
        const offTyping = websocketService.onTyping(event => {
            if (event.chatId === chatId && event.userId !== currentUserId) {
                setCompanionTyping(event.isTyping);
            }
        });
        return () => {
            offReady();
            offUpdate();
            offMessage();
            offRead();
            offTyping();
            clearTimeout(timer);
            clearTimeout(typingTimeoutRef.current);
            if (isTypingRef.current) websocketService.sendTyping(chatId, false);
            version.current++;
            listVersion.current++;
        };
    }, [chatId, currentUserId, refresh, loadList]);

    useEffect(() => {
        if (lastId) messagesEndRef.current?.scrollIntoView({ block: 'end' });
    }, [lastId]);

    function jump(id: number) {
        const node = document.getElementById(`msg-${id}`);
        node?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        node?.animate([{ boxShadow: '0 0 0 4px #fff' }, { boxShadow: 'none' }], 1400);
    }

    function choose(action: Selection, message: MessageDTO) {
        setError('');
        if (action === 'forward' || action === 'delete') {
            if (action === 'forward') void loadList();
            setDialog({ type: action, id: message.id });
            return;
        }
        if (action === 'quote') {
            const text = `«${message.content.replace(/\s+/g, ' ').trim()}» ${value}`;
            if (Array.from(text).length > 255) {
                setError('Цитата не помещается в 255 символов. Выбери «Ответить».');
                return;
            }
            if (editing) setEditText(text);
            else setNewMessage(text);
        } else {
            if (action === 'edit') setEditText(message.content);
            setCompose({ type: action, id: message.id });
        }
        requestAnimationFrame(() => inputRef.current?.focus());
    }

    async function change(id: number, command: MessageCommand) {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await chatService.change(chatId, id, command);
            setDialog(null);
            if (command.action === 'forward') void loadList();
            else await refresh();
            return true;
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Не удалось выполнить действие');
            return false;
        } finally {
            setBusy(false);
        }
    }

    useEffect(() => {
        if (chatDetail?.companionName) {
            document.title = `Chat with ${chatDetail.companionName}`;
        } else {
            document.title = 'Messenger';
        }

        return () => {
            document.title = 'Messenger';
        };
    }, [chatDetail]);

    useEffect(() => {
        if (!companionId) return;

        const loadOnlineStatus = async () => {
            try {
                const onlineUsers = await statusService.getOnlineUsers();
                setIsOnline(onlineUsers.includes(companionId));
            } catch (error) {
                console.error('Error loading online status:', error);
            }
        };

        loadOnlineStatus();
    }, [companionId]);

    useEffect(() => {
        if (!companionId) return;

        const unsubOnlineStatus = websocketService.onOnlineStatus((status: OnlineStatus) => {
            if (status.userId === companionId) {
                setIsOnline(status.isOnline);
            }
        });

        return () => {
            unsubOnlineStatus();
        };
    }, [companionId]);

    const handleSendMessage = async () => {
        const content = value.trim();
        if (!content || busy) return;
        if (Array.from(content).length > 255) {
            setError('Максимум 255 символов');
            return;
        }
        setError('');
        if (compose) {
            if (!selected || !await change(compose.id, { action: compose.type, content })) return;
            setCompose(null);
        } else {
            if (!websocketService.isConnected()) {
                setError('Соединение потеряно. Повтори отправку после подключения.');
                return;
            }
            websocketService.sendMessage(content, chatId);
        }
        if (!editing) setNewMessage('');
        isTypingRef.current = false;
        clearTimeout(typingTimeoutRef.current);
        websocketService.sendTyping(chatId, false);
        requestAnimationFrame(() => inputRef.current?.focus());
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        if (editing) { setEditText(value); return; }
        setNewMessage(value);

        const shouldBeTyping = value.length > 0;

        if (shouldBeTyping !== isTypingRef.current) {
            isTypingRef.current = shouldBeTyping;
            websocketService.sendTyping(chatId, shouldBeTyping);
        }

        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }

        typingTimeoutRef.current = setTimeout(() => {
            if (isTypingRef.current) {
                isTypingRef.current = false;
                websocketService.sendTyping(chatId, false);
            }
        }, 2000);
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape' && !busy) setCompose(null);
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    const getStatusText = () => {
        if (companionTyping) return 'печатает...';
        if (isOnline) return 'в сети';
        return 'не в сети';
    };

    if (loading) {
        return (
            <div className="chat-page-loading">
                <div className="loading-spinner" />
                <p>Загрузка чата...</p>
            </div>
        );
    }

    if (!chatDetail) {
        return (
            <div className="chat-page-error">
                <p>Не удалось загрузить чат</p>
                <Button onClick={onBack}>Назад</Button>
            </div>
        );
    }

    return (
        <div className="chat-page">
            <ChatSidebar
                chats={allChats}
                activeChatId={chatId}
                onChatSelect={onChatSelect}
            />
            <div className="chat-main-area">
                <header className="chat-header">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onBack}
                        className="!mr-2"
                    >
                        <ArrowLeft className="!h-5 !w-5" />
                    </Button>

                    <div className="!relative">
                        <Avatar className="!h-10 !w-10 !mr-3">
                            <AvatarFallback className="!bg-gradient-to-br !from-violet-800 !to-purple-300 !text-white">
                                {getInitials(chatDetail.companionName)}
                            </AvatarFallback>
                        </Avatar>
                        <span
                            className={cn(
                                '!absolute !bottom-0 !right-2 !h-3 !w-3 !rounded-full !border-2 !border-white',
                                isOnline ? '!bg-green-500' : '!bg-gray-400'
                            )}
                        />
                    </div>

                    <div className="flex-1">
                        <h2 className="!font-semibold !text-white !text-lg">{chatDetail.companionName}</h2>
                        <p className="!text-xs !text-gray-300">@{chatDetail.companionUsername}</p>
                        <p className={cn(
                            '!text-sm !font-medium',
                            companionTyping ? '!text-blue-400' : (isOnline ? '!text-green-400' : '!text-gray-400')
                        )}>
                            {getStatusText()}
                        </p>
                    </div>
                </header>

                {pinned && <div className="msg-bar">
                    <Pin size={18}/>
                    <button className="msg-preview" onClick={() => jump(pinned.id)}>
                        <strong>Закреплённое сообщение</strong><span>{pinned.content}</span>
                    </button>
                    <button aria-label="Открепить" disabled={busy} onClick={() => change(pinned.id, { action: 'unpin' })}>
                        <PinOff size={17}/>
                    </button>
                </div>}
                <div className="chat-messages">
                    {messages.length === 0 ? (
                        <div className="chat-empty-messages">
                            <p className="!text-gray-500">Начните диалог!</p>
                        </div>
                    ) : (
                        messages.map(message => (
                            <MessageBubble
                                key={message.id}
                                message={message} parent={byId.get(message.replyToId ?? -1)}
                                pinned={message.id === pinned?.id} busy={busy} userId={currentUserId}
                                choose={choose} jump={jump} change={change}
                            />
                        ))
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {error && !modalMessage && <div role="alert" className="msg-bar msg-danger">
                    <span>{error}</span><button aria-label="Закрыть" onClick={() => setError('')}><X size={17}/></button>
                </div>}
                {compose && <div className="msg-bar">
                    <div className="msg-preview">
                        <strong>{editing ? 'Редактирование' : 'Ответ'}</strong>
                        <span>{selected?.content ?? 'Сообщение больше недоступно'}</span>
                    </div>
                    <button disabled={busy} aria-label="Отменить" onClick={() => setCompose(null)}><X size={18}/></button>
                </div>}
                {dialog && modalMessage && <MessageDialog action={dialog.type} message={modalMessage}
                    mine={modalMessage.senderId === currentUserId} busy={busy} error={error}
                    chats={allChats.filter(c => c.chatId !== chatId)}
                    close={() => { setDialog(null); setError(''); }}
                    submit={command => change(modalMessage.id, command)}/>}
                <div className="chat-input-area">
                    <Button variant="ghost" size="icon" className="!text-green-500 !hover:text-violet-500">
                        <Paperclip className="!h-5 !w-5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="!text-green-500 !hover:text-violet-500">
                        <Smile className="!h-5 !w-5" />
                    </Button>

                    <Input
                        ref={inputRef}
                        value={value}
                        readOnly={busy}
                        onChange={handleInputChange}
                        onKeyDown={handleKeyPress}
                        placeholder="Написать сообщение..."
                        className="!flex-1 !border-0 !bg-gray-100 !focus-visible:ring-1 !focus-visible:ring-violet-500 !pl-5  !text-base !font-sans"
                    />

                    <Button
                        onClick={handleSendMessage}
                        disabled={busy || !value.trim() || Boolean(compose && !selected)}
                        aria-label={editing ? 'Сохранить' : 'Отправить'}
                        className="!bg-gradient-to-r !from-violet-500 !to-purple-600 !hover:from-violet-600 hover:to-purple-700 !text-white !rounded-full !h-10 !w-10 !p-0"
                    >
                        {editing ? <Check size={20}/> : <Send className="!h-5 !w-5" />}
                    </Button>
                </div>
            </div>
        </div>
    );
};