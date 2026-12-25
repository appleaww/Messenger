import { useRef } from 'react';
import * as Menu from '@radix-ui/react-context-menu';
import { Check, CheckCheck, Copy, Quote, Pencil, Forward, Pin, PinOff, Reply, Trash2 } from 'lucide-react';
import type { MessageDTO, MessageCommand } from '@/services/chatService';
import { cn } from '@/lib/utils';
import './MessageActions.css';

const emoji = ['👍', '❤️', '😂', '🤯', '😢', '🔥'];
export type Selection = 'reply' | 'edit' | 'forward' | 'delete' | 'quote';

interface Props {
    message: MessageDTO;
    parent?: MessageDTO;
    pinned: boolean;
    userId: number | null;
    busy: boolean;
    jump: (id: number) => void;
    choose: (action: Selection, message: MessageDTO) => void;
    change: (id: number, command: MessageCommand) => void;
}

export function MessageBubble({ message, parent, pinned, userId, busy, jump, choose, change }: Props) {
    const { id, content, sendingTime, isRead, senderId, reactions = {} } = message;
    const mine = senderId === userId;
    const active = reactions[String(userId)];
    const counts = Object.values(reactions);
    const time = new Date(sendingTime).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const Status = isRead ? CheckCheck : Check;
    const pending = useRef<Selection | null>(null);
    const react = (symbol: string) => change(id, { action: 'react', emoji: active === symbol ? null : symbol });

    async function copyText() {
        try {
            await navigator.clipboard.writeText(content);
        } catch {
            window.prompt('Скопируй текст вручную', content);
        }
    }

    return (
        <div className={cn('!flex !mb-4', mine ? 'justify-end' : 'justify-start')}>
            <Menu.Root>
                <Menu.Trigger asChild>
                    <div id={`msg-${id}`} tabIndex={0} className={cn(
                        'msg-bubble !px-3 !py-2 !rounded-2xl !shadow-sm text-white',
                        mine ? '!bg-gradient-to-r !from-teal-500 !to-purple-600'
                            : '!bg-gradient-to-r !from-purple-500 !to-teal-600'
                    )}>
                        {message.forwarded && <small className="msg-forwarded"><Forward size={14}/>Переслано</small>}
                        {message.replyToId != null && (
                            <button className="msg-reference" disabled={!parent} onClick={() => parent && jump(parent.id)}>
                                <strong>{parent ? (parent.senderId === userId ? 'Вы' : parent.senderName) : 'Сообщение недоступно'}</strong>
                                <span>{parent?.content}</span>
                            </button>
                        )}
                        <div className={cn('!flex !items-end !gap-2 !flex-wrap', !mine && '!flex-row-reverse')}>
                            <p className="msg-text">{content}</p>
                            <div className="!flex !items-center !gap-1 !shrink-0">
                                {pinned && <Pin aria-label="Закреплено" size={13}/>}
                                {message.editedAt && <small>изменено</small>}
                                <span className="!text-[13px] !font-black !text-white !drop-shadow-sm">{time}</span>
                                {mine && <Status className="!h-4 !w-4 !text-white/80" />}
                            </div>
                        </div>
                        {counts.length > 0 && <div className="msg-chips">
                            {[...new Set(counts)].map(symbol => (
                                <button key={symbol} disabled={busy} aria-pressed={active === symbol}
                                    onClick={() => react(symbol)}>{symbol} {counts.filter(s => s === symbol).length}</button>
                            ))}
                        </div>}
                    </div>
                </Menu.Trigger>
                <Menu.Portal>
                    <Menu.Content collisionPadding={8} className="msg-menu" onCloseAutoFocus={event => {
                        if (pending.current) {
                            event.preventDefault();
                            choose(pending.current, message);
                            pending.current = null;
                        }
                    }}>
                        <Menu.Group className="msg-reactions" aria-label="Реакции">
                            {emoji.map(symbol => (
                                <Menu.Item key={symbol} disabled={busy} onSelect={() => react(symbol)}
                                    data-selected={symbol === active}>{symbol}</Menu.Item>
                            ))}
                        </Menu.Group>
                        <Menu.Item disabled={busy} onSelect={() => { pending.current = 'reply'; }}><Reply/>Ответить</Menu.Item>
                        <Menu.Item onSelect={copyText}><Copy/>Копировать</Menu.Item>
                        <Menu.Item disabled={busy} onSelect={() => { pending.current = 'quote'; }}><Quote/>Цитировать</Menu.Item>
                        {mine && <Menu.Item disabled={busy} onSelect={() => { pending.current = 'edit'; }}><Pencil/>Редактировать</Menu.Item>}
                        <Menu.Item disabled={busy} onSelect={() => { pending.current = 'forward'; }}><Forward/>Переслать</Menu.Item>
                        <Menu.Item disabled={busy} onSelect={() => change(id, { action: pinned ? 'unpin' : 'pin' })}>
                            {pinned ? <PinOff/> : <Pin/>}{pinned ? 'Открепить' : 'Закрепить'}
                        </Menu.Item>
                        <Menu.Separator/>
                        <Menu.Item className="msg-danger" disabled={busy} onSelect={() => { pending.current = 'delete'; }}><Trash2/>Удалить</Menu.Item>
                    </Menu.Content>
                </Menu.Portal>
            </Menu.Root>
        </div>
    );
}