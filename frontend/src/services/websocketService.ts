import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = '/websocket';

export interface WebSocketMessage {
    id: number;
    sendingTime: string;
    content: string;
    isRead: boolean;
    senderId: number;
    recipientId: number;
    chatId: number;
}

export interface TypingEvent {
    chatId: number;
    userId: number;
    username: string;
    recipientId: number;
    isTyping: boolean;
}

export interface ReadReceipt {
    chatId: number;
    messageIds: number[];
    readerId: number;
    recipientId: number;
}

export interface OnlineStatus {
    userId: number;
    isOnline: boolean;
    lastSeen?: string;
}

export interface ChatChange { chatId: number; kind: string }

class WebSocketService {
    private connected = new Set<() => void>();
    private changes = new Set<(notice: ChatChange) => void>();

    onConnected(handler: () => void) {
        this.connected.add(handler);
        return () => { this.connected.delete(handler); };
    }

    onChange(handler: (notice: ChatChange) => void) {
        this.changes.add(handler);
        return () => { this.changes.delete(handler); };
    }

    private client: Client | null = null;
    private isConnecting = false;

    private messageHandlers: ((message: WebSocketMessage) => void)[] = [];
    private typingHandlers: ((event: TypingEvent) => void)[] = [];
    private readReceiptHandlers: ((receipt: ReadReceipt) => void)[] = [];
    private onlineStatusHandlers: ((status: OnlineStatus) => void)[] = [];

    connect(token: string): Promise<void> {
        if (this.client?.active || this.isConnecting) {
            return Promise.resolve();
        }

        this.isConnecting = true;

        return new Promise((resolve, reject) => {
            this.client = new Client({
                webSocketFactory: () => new SockJS(WS_URL),
                connectHeaders: {
                    Authorization: `Bearer ${token}`
                },
                onConnect: () => {
                    console.log('WebSocket connected successfully');
                    this.isConnecting = false;
                    this.subscribeToMessages();
                    this.connected.forEach(callback => callback());
                    resolve();
                },
                onStompError: (frame) => {
                    console.error('STOMP error:', frame);
                    this.isConnecting = false;
                    reject(new Error('STOMP connection error'));
                },
                onWebSocketError: (event) => {
                    console.error('WebSocket error:', event);
                    this.isConnecting = false;
                },
                reconnectDelay: 5000,
                heartbeatIncoming: 4000,
                heartbeatOutgoing: 4000,
            });

            this.client.activate();
        });
    }

    private subscribeToMessages() {
        if (!this.client) return;

        this.client.subscribe('/user/queue/chat-updates', (frame: IMessage) => {
            const change: ChatChange = JSON.parse(frame.body);
            this.changes.forEach(handler => handler(change));
        });

        this.client.subscribe('/user/queue/chat-messages', (message: IMessage) => {
            const data = JSON.parse(message.body);
            const msg: WebSocketMessage = { ...data, id: data.messageId ?? data.id };
            this.messageHandlers.forEach(handler => handler(msg));
        });

        this.client.subscribe('/user/queue/typing-events', (message: IMessage) => {
            const event: TypingEvent = JSON.parse(message.body);
            this.typingHandlers.forEach(handler => handler(event));
        });

        this.client.subscribe('/user/queue/read-receipts', (message: IMessage) => {
            const receipt: ReadReceipt = JSON.parse(message.body);
            this.readReceiptHandlers.forEach(handler => handler(receipt));
        });

        this.client.subscribe('/topic/online-status', (message: IMessage) => {
            const status: OnlineStatus = JSON.parse(message.body);
            this.onlineStatusHandlers.forEach(handler => handler(status));
        });
    }

    onOnlineStatus(handler: (status: OnlineStatus) => void) {
        this.onlineStatusHandlers.push(handler);
        return () => {
            this.onlineStatusHandlers = this.onlineStatusHandlers.filter(h => h !== handler);
        };
    }

    onMessage(handler: (message: WebSocketMessage) => void) {
        this.messageHandlers.push(handler);
        return () => {
            this.messageHandlers = this.messageHandlers.filter(h => h !== handler);
        };
    }

    onTyping(handler: (event: TypingEvent) => void) {
        this.typingHandlers.push(handler);
        return () => {
            this.typingHandlers = this.typingHandlers.filter(h => h !== handler);
        };
    }

    onReadReceipt(handler: (receipt: ReadReceipt) => void) {
        this.readReceiptHandlers.push(handler);
        return () => {
            this.readReceiptHandlers = this.readReceiptHandlers.filter(h => h !== handler);
        };
    }

    sendMessage(content: string, chatId: number) {
        if (!this.client?.connected) return;
        this.client.publish({
            destination: '/app/chat.sendMessage',
            body: JSON.stringify({ content, chatId })
        });
    }

    sendTyping(chatId: number, isTyping: boolean) {
        if (!this.client?.connected) return;
        this.client.publish({
            destination: '/app/chat.typing',
            body: JSON.stringify({ chatId, isTyping })
        });
    }

    sendReadReceipt(chatId: number, messageIds: number[]) {
        if (!this.client?.connected) return;
        this.client.publish({
            destination: '/app/chat.readMessages',
            body: JSON.stringify({ chatId, messageIds })
        });
    }

    disconnect() {
        if (this.client) {
            this.client.deactivate();
            this.client = null;
        }
        this.isConnecting = false;
    }

    isConnected(): boolean {
        return this.client?.connected ?? false;
    }
}

export const websocketService = new WebSocketService();