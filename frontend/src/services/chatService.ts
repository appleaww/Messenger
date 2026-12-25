const API_BASE = '/api';

export interface ChatListItem {
    chatId: number;
    companionId: number;
    companionName: string;
    lastMessage: string;
    lastMessageSendingTime: string;
    unreadMessagesCount: number;
}

export interface ChatDetail {
    chatId: number;
    companionName: string;
    companionUsername: string;
    messages: MessageDTO[];
    pinnedMessageId: number | null;
}

export interface MessageDTO {
    id: number;
    content: string;
    sendingTime: string;
    senderId: number;
    senderUsername: string;
    senderName: string;
    isRead: boolean;
    isMine: boolean;
    editedAt: string | null;
    replyToId: number | null;
    forwarded: boolean;
    reactions: Record<string, string>;
}

export interface ChatCreateRequest {
    companionUsername: string;
}

export interface ChatCreateResponse {
    id: number;
    lastMessage: string;
    companionName: string;
    participantDTOList: { id: number; name: string; username: string }[];
}

const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
};

export type MessageCommand =
    | { action: 'react'; emoji: string | null }
    | { action: 'edit' | 'reply'; content: string }
    | { action: 'forward'; targetChatId: number }
    | { action: 'pin' | 'unpin' | 'hide' | 'delete' };

export const chatService = {
    async change(chatId: number, messageId: number, command: MessageCommand) {
        const response = await fetch(`${API_BASE}/chats/${chatId}/messages/${messageId}/actions`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(command)
        });
        if (response.status === 403) throw new Error('Для этого действия нет прав');
        if (response.status === 404) throw new Error('Сообщение уже недоступно');
        if (!response.ok) throw new Error('Не удалось изменить сообщение. Проверь соединение.');
        return await response.json() as { chatId: number; messageId: number };
    },

    async getAllChats(): Promise<ChatListItem[]> {
        const response = await fetch(`${API_BASE}/chats`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) throw new Error('Ошибка загрузки чатов');
        return response.json();
    },

    async createChat(request: ChatCreateRequest): Promise<ChatCreateResponse> {
        const response = await fetch(`${API_BASE}/chats`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(request)
        });
        if (!response.ok) throw new Error('Ошибка создания чата');
        return response.json();
    },

    async deleteChat(chatId: number): Promise<ChatListItem[]> {
        const response = await fetch(`${API_BASE}/chats/${chatId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (!response.ok) throw new Error('Ошибка удаления чата');
        return response.json();
    },

    async openChat(chatId: number): Promise<ChatDetail> {
        const response = await fetch(`${API_BASE}/chats/${chatId}`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) throw new Error('Ошибка открытия чата');
        return response.json();
    }
};

export const statusService = {
    async getOnlineUsers(): Promise<number[]> {
        const response = await fetch(`${API_BASE}/status/online`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) throw new Error('Ошибка загрузки статусов');
        return response.json();
    }
};
export const subscriptionService = {
    async activateSubscription(tier: 'BASIC' | 'PREMIUM' = 'PREMIUM'): Promise<string> {
        const response = await fetch(`${API_BASE}/subscribe`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ tier })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(error || 'Ошибка активации подписки');
        }

        return response.text();
    }
};