// Real-time chat session management
// Handles chat conversations between customers and dealers

interface ChatMessage {
  id: string;
  conversationId: string;
  senderType: 'customer' | 'dealer';
  senderName?: string;
  content: string;
  timestamp: Date;
}

interface ChatConversation {
  id: string;
  dealerId: string;
  vehicleId?: string;
  customerName?: string;
  customerEmail?: string;
  messages: ChatMessage[];
  status: 'active' | 'closed';
  createdAt: Date;
  lastMessageAt: Date;
}

// In-memory store for active chat sessions
const activeConversations = new Map<string, ChatConversation>();
const dealerOnlineStatus = new Map<string, boolean>();

export function createConversation(
  dealerId: string,
  vehicleId?: string,
  customerName?: string,
  customerEmail?: string
): ChatConversation {
  const id = `conv-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  
  const conversation: ChatConversation = {
    id,
    dealerId,
    vehicleId,
    customerName,
    customerEmail,
    messages: [],
    status: 'active',
    createdAt: new Date(),
    lastMessageAt: new Date(),
  };
  
  activeConversations.set(id, conversation);
  return conversation;
}

export function getConversation(conversationId: string): ChatConversation | undefined {
  return activeConversations.get(conversationId);
}

export function addMessage(
  conversationId: string,
  senderType: 'customer' | 'dealer',
  content: string,
  senderName?: string
): ChatMessage | null {
  const conversation = activeConversations.get(conversationId);
  
  if (!conversation) return null;
  
  const message: ChatMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    conversationId,
    senderType,
    senderName,
    content,
    timestamp: new Date(),
  };
  
  conversation.messages.push(message);
  conversation.lastMessageAt = new Date();
  
  return message;
}

export function getConversationsByDealer(dealerId: string): ChatConversation[] {
  const conversations: ChatConversation[] = [];
  
  for (const conversation of activeConversations.values()) {
    if (conversation.dealerId === dealerId) {
      conversations.push(conversation);
    }
  }
  
  return conversations.sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime());
}

export function closeConversation(conversationId: string): boolean {
  const conversation = activeConversations.get(conversationId);
  
  if (!conversation) return false;
  
  conversation.status = 'closed';
  return true;
}

export function setDealerOnline(dealerId: string, isOnline: boolean): void {
  dealerOnlineStatus.set(dealerId, isOnline);
}

export function isDealerOnline(dealerId: string): boolean {
  return dealerOnlineStatus.get(dealerId) || false;
}

export function getActiveConversationsCount(): number {
  let count = 0;
  for (const conversation of activeConversations.values()) {
    if (conversation.status === 'active') count++;
  }
  return count;
}
