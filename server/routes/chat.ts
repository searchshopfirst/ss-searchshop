import type { Express, Request, Response } from "express";
import { WebSocketServer, WebSocket } from "ws";
import { db } from "../db";
import { chatConversations, chatMessages, dealerOnlineStatus, dealers, vehicles, users } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { z } from "zod";

let chatWss: WebSocketServer | null = null;
const chatClients: Map<string, Set<WebSocket>> = new Map();

export function setChatWebSocketServer(wss: WebSocketServer) {
  chatWss = wss;
}

function broadcastToConversation(conversationId: string, message: any) {
  const clients = chatClients.get(conversationId);
  if (clients) {
    const messageStr = JSON.stringify(message);
    clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(messageStr);
      }
    });
  }
}

function broadcastToDealer(dealerId: string, message: any) {
  const clients = chatClients.get(`dealer:${dealerId}`);
  if (clients) {
    const messageStr = JSON.stringify(message);
    clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(messageStr);
      }
    });
  }
}

const startConversationSchema = z.object({
  dealerId: z.string(),
  vehicleId: z.string().optional(),
  customerName: z.string().optional(),
  customerEmail: z.string().email().optional(),
  initialMessage: z.string().min(1),
});

const sendMessageSchema = z.object({
  content: z.string().min(1),
  senderType: z.enum(["customer", "dealer"]),
  senderName: z.string().optional(),
});

export function registerChatRoutes(app: Express) {
  app.post("/api/chat/conversations", async (req: Request, res: Response) => {
    try {
      const parsed = startConversationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid data", details: parsed.error.errors });
      }
      
      const data = parsed.data;
      const userId = req.session?.userId;
      const sessionId = req.session?.id || `anon-${Date.now()}`;
      
      const existing = await db
        .select()
        .from(chatConversations)
        .where(and(
          eq(chatConversations.dealerId, data.dealerId),
          userId 
            ? eq(chatConversations.userId, userId)
            : eq(chatConversations.sessionId, sessionId),
          eq(chatConversations.status, "active")
        ))
        .limit(1);
      
      let conversation;
      if (existing.length > 0) {
        conversation = existing[0];
      } else {
        const [newConversation] = await db
          .insert(chatConversations)
          .values({
            dealerId: data.dealerId,
            vehicleId: data.vehicleId,
            userId,
            customerName: data.customerName,
            customerEmail: data.customerEmail,
            sessionId: userId ? undefined : sessionId,
            status: "active",
            lastMessageAt: new Date(),
            dealerUnreadCount: 1,
          })
          .returning();
        conversation = newConversation;
      }
      
      const [message] = await db
        .insert(chatMessages)
        .values({
          conversationId: conversation.id,
          senderType: "customer",
          senderId: userId,
          senderName: data.customerName || "Customer",
          content: data.initialMessage,
        })
        .returning();
      
      await db
        .update(chatConversations)
        .set({
          lastMessageAt: new Date(),
          dealerUnreadCount: sql`${chatConversations.dealerUnreadCount} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(chatConversations.id, conversation.id));
      
      broadcastToDealer(data.dealerId, {
        type: "new_message",
        conversationId: conversation.id,
        message,
      });
      
      res.json({ conversation, message });
    } catch (error) {
      console.error("[Chat] Start conversation error:", error);
      res.status(500).json({ error: "Failed to start conversation" });
    }
  });

  app.get("/api/chat/conversations/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      const [conversation] = await db
        .select()
        .from(chatConversations)
        .where(eq(chatConversations.id, id));
      
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      const messages = await db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.conversationId, id))
        .orderBy(chatMessages.createdAt);
      
      res.json({ conversation, messages });
    } catch (error) {
      console.error("[Chat] Get conversation error:", error);
      res.status(500).json({ error: "Failed to get conversation" });
    }
  });

  app.post("/api/chat/conversations/:id/messages", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const parsed = sendMessageSchema.safeParse(req.body);
      
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid message data" });
      }
      
      const data = parsed.data;
      const userId = req.session?.userId;
      
      const [conversation] = await db
        .select()
        .from(chatConversations)
        .where(eq(chatConversations.id, id));
      
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      const [message] = await db
        .insert(chatMessages)
        .values({
          conversationId: id,
          senderType: data.senderType,
          senderId: userId,
          senderName: data.senderName,
          content: data.content,
        })
        .returning();
      
      const updateData: any = {
        lastMessageAt: new Date(),
        updatedAt: new Date(),
      };
      
      if (data.senderType === "customer") {
        updateData.dealerUnreadCount = sql`${chatConversations.dealerUnreadCount} + 1`;
      } else {
        updateData.customerUnreadCount = sql`${chatConversations.customerUnreadCount} + 1`;
      }
      
      await db
        .update(chatConversations)
        .set(updateData)
        .where(eq(chatConversations.id, id));
      
      broadcastToConversation(id, {
        type: "new_message",
        conversationId: id,
        message,
      });
      
      if (data.senderType === "customer") {
        broadcastToDealer(conversation.dealerId, {
          type: "new_message",
          conversationId: id,
          message,
        });
      }
      
      res.json({ message });
    } catch (error) {
      console.error("[Chat] Send message error:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  app.post("/api/chat/conversations/:id/read", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { readerType } = req.body;
      
      await db
        .update(chatMessages)
        .set({ isRead: true, readAt: new Date() })
        .where(and(
          eq(chatMessages.conversationId, id),
          eq(chatMessages.senderType, readerType === "dealer" ? "customer" : "dealer")
        ));
      
      const updateData = readerType === "dealer" 
        ? { dealerUnreadCount: 0 }
        : { customerUnreadCount: 0 };
      
      await db
        .update(chatConversations)
        .set({ ...updateData, updatedAt: new Date() })
        .where(eq(chatConversations.id, id));
      
      res.json({ success: true });
    } catch (error) {
      console.error("[Chat] Mark read error:", error);
      res.status(500).json({ error: "Failed to mark messages as read" });
    }
  });

  app.get("/api/dealers/:dealerId/conversations", async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      const { status = "active" } = req.query;
      
      const conversations = await db
        .select({
          conversation: chatConversations,
          vehicle: vehicles,
        })
        .from(chatConversations)
        .leftJoin(vehicles, eq(chatConversations.vehicleId, vehicles.id))
        .where(and(
          eq(chatConversations.dealerId, dealerId),
          eq(chatConversations.status, status as string)
        ))
        .orderBy(desc(chatConversations.lastMessageAt));
      
      const conversationsWithLastMessage = await Promise.all(
        conversations.map(async ({ conversation, vehicle }) => {
          const [lastMessage] = await db
            .select()
            .from(chatMessages)
            .where(eq(chatMessages.conversationId, conversation.id))
            .orderBy(desc(chatMessages.createdAt))
            .limit(1);
          
          return {
            ...conversation,
            vehicle: vehicle ? { id: vehicle.id, title: vehicle.title } : null,
            lastMessage,
          };
        })
      );
      
      res.json({ conversations: conversationsWithLastMessage });
    } catch (error) {
      console.error("[Chat] Get dealer conversations error:", error);
      res.status(500).json({ error: "Failed to get conversations" });
    }
  });

  app.get("/api/dealers/:dealerId/online-status", async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      
      const [status] = await db
        .select()
        .from(dealerOnlineStatus)
        .where(eq(dealerOnlineStatus.dealerId, dealerId));
      
      res.json({
        isOnline: status?.isOnline || false,
        acceptingChats: status?.acceptingChats ?? true,
        autoReplyMessage: status?.autoReplyMessage,
      });
    } catch (error) {
      console.error("[Chat] Get online status error:", error);
      res.status(500).json({ error: "Failed to get status" });
    }
  });

  app.post("/api/dealers/:dealerId/online-status", async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      const { isOnline, acceptingChats, autoReplyMessage } = req.body;
      
      const existing = await db
        .select()
        .from(dealerOnlineStatus)
        .where(eq(dealerOnlineStatus.dealerId, dealerId));
      
      if (existing.length > 0) {
        await db
          .update(dealerOnlineStatus)
          .set({
            isOnline,
            acceptingChats,
            autoReplyMessage,
            lastSeenAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(dealerOnlineStatus.dealerId, dealerId));
      } else {
        await db
          .insert(dealerOnlineStatus)
          .values({
            dealerId,
            isOnline,
            acceptingChats,
            autoReplyMessage,
            lastSeenAt: new Date(),
          });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("[Chat] Update online status error:", error);
      res.status(500).json({ error: "Failed to update status" });
    }
  });
}

export function handleChatWebSocket(ws: WebSocket, conversationId: string, isDealer: boolean = false) {
  const key = isDealer ? `dealer:${conversationId}` : conversationId;
  
  if (!chatClients.has(key)) {
    chatClients.set(key, new Set());
  }
  chatClients.get(key)!.add(ws);
  
  ws.on("close", () => {
    chatClients.get(key)?.delete(ws);
    if (chatClients.get(key)?.size === 0) {
      chatClients.delete(key);
    }
  });
  
  ws.on("message", (data) => {
    try {
      const message = JSON.parse(data.toString());
      if (message.type === "typing") {
        broadcastToConversation(conversationId, {
          type: "typing",
          conversationId,
          senderType: message.senderType,
        });
      }
    } catch (e) {
      console.error("[Chat WS] Message parse error:", e);
    }
  });
}
