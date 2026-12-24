import { useRef } from 'react';
import * as Menu from '@radix-ui/react-context-menu';
import { Check, CheckCheck, Copy, Quote } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MessageBubbleProps {
    content: string;
    sendingTime: string;
    isMine: boolean;
    isRead: boolean;
    senderName?: string;
    onQuote: (text: string) => void;
}

const itemStyle = `
    !flex !items-center !gap-2
    !px-3 !py-2
    !rounded-lg !text-sm
    cursor-pointer outline-none
    data-[highlighted]:bg-violet-100
    data-[highlighted]:text-violet-700
`;

export function MessageBubble({
    content,
    sendingTime,
    isMine,
    isRead,
    onQuote
}: MessageBubbleProps) {

    const quoting = useRef(false);

    const time = new Date(sendingTime)
        .toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit'
        });

    const Status = isRead ? CheckCheck : Check;

    async function copyText() {
        try {
            await navigator.clipboard.writeText(content);
        } catch {
            window.prompt('Скопируй текст вручную', content);
        }
    }

    return (
        <div
            className={cn(
                '!flex !mb-4',
                isMine ? 'justify-end' : 'justify-start'
            )}
        >
            <Menu.Root>
                <Menu.Trigger asChild>

                    <div
                        tabIndex={0}
                        className={cn(
                            '!max-w-[50%] !px-3 !py-2',
                            '!rounded-2xl !shadow-sm',
                            '!overflow-hidden text-white',
                            isMine
                                ? '!bg-gradient-to-r !from-teal-500 !to-purple-600 rounded-br-sm'
                                : '!bg-gradient-to-r !from-purple-500 !to-teal-600 rounded-bl-sm'
                        )}
                    >
                        <div
                            className={cn(
                                '!flex !items-end !gap-2 !flex-wrap',
                                isMine
                                    ? '!flex-row'
                                    : '!flex-row-reverse'
                            )}
                        >
                            <p
                                className="
                                    !text-base
                                    !break-all
                                    !whitespace-pre-wrap
                                    !leading-tight
                                    !font-sans
                                    !text-white
                                    !overflow-hidden
                                    !min-w-0
                                    !flex-1
                                "
                            >
                                {content}
                            </p>
                            <div
                                className="
                                    !flex !items-center
                                    !gap-1 !shrink-0
                                "
                            >
                                <span
                                    className="
                                        !text-[13px]
                                        !font-black
                                        !text-white
                                        !drop-shadow-sm
                                    "
                                >
                                    {time}
                                </span>

                                {isMine && (
                                    <Status
                                        className="
                                            !h-4 !w-4
                                            !text-white/80
                                        "
                                    />
                                )}
                            </div>
                        </div>
                    </div>

                </Menu.Trigger>
                <Menu.Portal>

                    <Menu.Content
                        collisionPadding={8}
                        className="
                            !z-50
                            !min-w-44
                            !rounded-xl
                            !bg-white
                            !p-1
                            !text-slate-800
                            !shadow-xl
                        "
                        onCloseAutoFocus={(event) => {
                            if (quoting.current) {
                                event.preventDefault();
                                quoting.current = false;
                                onQuote(content);
                            }
                        }}
                    >
                        <Menu.Item
                            className={itemStyle}
                            onSelect={copyText}
                        >
                            <Copy size={16} />
                            Копировать
                        </Menu.Item>
                        <Menu.Item
                            className={itemStyle}
                            onSelect={() => {
                                quoting.current = true;
                            }}
                        >
                            <Quote size={16} />
                            Цитировать
                        </Menu.Item>

                    </Menu.Content>

                </Menu.Portal>

            </Menu.Root>
        </div>
    );
}