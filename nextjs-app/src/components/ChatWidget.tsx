import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { MessageCircle, X, Send, User, Loader2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { useUser } from "@/hooks/use-user";

interface ChatWidgetProps {
  dealerId: string;
  dealerName: string;
  vehicleId?: string;
  vehicleTitle?: string;
}

interface Message {
  id: string;
  content: string;
  senderType: "customer" | "dealer";
  senderName?: string;
  createdAt: string;
  isRead: boolean;
}

const MAX_MESSAGES = 100;

interface Conversation {
  id: string;
  dealerId: string;
  status: string;
  lastMessageAt: string;
}

export function ChatWidget({
  dealerId,
  dealerName,
  vehicleId,
  vehicleTitle,
}: ChatWidgetProps) {
  const { toast } = useToast();
  const { user } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [customerInfo, setCustomerInfo] = useState({
    name: String(user?.displayName || user?.firstName || ""),
    email: String(user?.email || ""),
  });
  const [showInfoForm, setShowInfoForm] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const { data: onlineStatus } = useQuery<{ isOnline: boolean; acceptingChats: boolean }>({
    queryKey: ["/api/dealers", dealerId, "online-status"],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/${dealerId}/online-status`);
      if (!res.ok) throw new Error("Failed to fetch status");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const { data: conversationData, refetch: refetchConversation } = useQuery<{
    conversation: Conversation;
    messages: Message[];
  }>({
    queryKey: ["/api/chat/conversations", conversationId],
    queryFn: async () => {
      const res = await fetch(`/api/chat/conversations/${conversationId}`);
      if (!res.ok) throw new Error("Failed to fetch conversation");
      return res.json();
    },
    enabled: !!conversationId,
  });

  useEffect(() => {
    if (conversationData?.messages) {
      setMessages(conversationData.messages.slice(-MAX_MESSAGES));
    }
  }, [conversationData]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!conversationId || !isOpen) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/chat/${conversationId}`;

    try {
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "new_message" && data.conversationId === conversationId) {
            setMessages((prev) => [...prev, data.message].slice(-MAX_MESSAGES));
          }
        } catch (e) {
          console.error("[ChatWidget] WebSocket parse error:", e);
        }
      };

      wsRef.current.onerror = () => {
        console.warn("[ChatWidget] WebSocket error");
      };
    } catch (error) {
      console.warn("[ChatWidget] WebSocket connection failed:", error);
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [conversationId, isOpen]);

  const startConversationMutation = useMutation({
    mutationFn: async (initialMessage: string) => {
      return apiRequest("POST", "/api/chat/conversations", {
        dealerId,
        vehicleId,
        customerName: customerInfo.name,
        customerEmail: customerInfo.email,
        initialMessage,
      });
    },
    onSuccess: (data: any) => {
      setConversationId(data.conversation.id);
      setMessages([data.message]);
      setNewMessage("");
      setShowInfoForm(false);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to start chat",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      return apiRequest("POST", `/api/chat/conversations/${conversationId}/messages`, {
        content,
        senderType: "customer",
        senderName: customerInfo.name,
      });
    },
    onSuccess: (data: any) => {
      setMessages((prev) => [...prev, data.message].slice(-MAX_MESSAGES));
      setNewMessage("");
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send message",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;

    if (!conversationId) {
      if (!customerInfo.name || !customerInfo.email) {
        setShowInfoForm(true);
        return;
      }
      startConversationMutation.mutate(newMessage);
    } else {
      sendMessageMutation.mutate(newMessage);
    }
  };

  const handleInfoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customerInfo.name && customerInfo.email && newMessage) {
      startConversationMutation.mutate(newMessage);
    }
  };

  const isOnline = onlineStatus?.isOnline && onlineStatus?.acceptingChats;

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        className="!fixed !bottom-24 lg:!bottom-6 !right-4 lg:!right-6 !left-auto h-14 w-14 rounded-full shadow-lg z-[9998]"
        size="icon"
        data-testid="button-open-chat"
      >
        <MessageCircle className="h-6 w-6" />
        {isOnline && (
          <span className="absolute top-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-white" />
        )}
      </Button>
    );
  }

  return (
    <Card 
      className="!fixed !bottom-24 lg:!bottom-6 !right-4 lg:!right-6 !left-auto w-80 sm:w-96 h-[450px] lg:h-[500px] flex flex-col shadow-xl z-[9998]"
    >
      <div className="flex items-center justify-between p-3 border-b bg-primary text-primary-foreground rounded-t-lg">
        <div className="flex items-center gap-2">
          <div className="relative">
            <User className="h-8 w-8 p-1 rounded-full bg-primary-foreground/20" />
            <Circle
              className={cn(
                "absolute -bottom-0.5 -right-0.5 h-3 w-3 fill-current",
                isOnline ? "text-green-400" : "text-gray-400"
              )}
            />
          </div>
          <div>
            <p className="font-medium text-sm">{dealerName}</p>
            <p className="text-xs opacity-80">
              {isOnline ? "Online" : "Offline"}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsOpen(false)}
          className="text-primary-foreground hover:bg-primary-foreground/20"
          data-testid="button-close-chat"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      {vehicleTitle && (
        <div className="px-3 py-2 bg-muted/50 text-xs text-muted-foreground border-b">
          Regarding: {vehicleTitle}
        </div>
      )}

      {showInfoForm && !conversationId ? (
        <form onSubmit={handleInfoSubmit} className="p-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            Please provide your info to start chatting:
          </p>
          <div>
            <Label htmlFor="chat-name">Name</Label>
            <Input
              id="chat-name"
              value={customerInfo.name}
              onChange={(e) => setCustomerInfo((d) => ({ ...d, name: e.target.value }))}
              placeholder="Your name"
              required
              data-testid="input-chat-name"
            />
          </div>
          <div>
            <Label htmlFor="chat-email">Email</Label>
            <Input
              id="chat-email"
              type="email"
              value={customerInfo.email}
              onChange={(e) => setCustomerInfo((d) => ({ ...d, email: e.target.value }))}
              placeholder="your@email.com"
              required
              data-testid="input-chat-email"
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={startConversationMutation.isPending}
            data-testid="button-start-chat"
          >
            {startConversationMutation.isPending ? "Starting..." : "Start Chat"}
          </Button>
        </form>
      ) : (
        <>
          <ScrollArea className="flex-1 p-3">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm py-8">
                <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Start a conversation with {dealerName}</p>
                {!isOnline && (
                  <p className="text-xs mt-2">
                    The dealer is currently offline but will respond soon.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      "max-w-[85%] rounded-lg p-2.5",
                      message.senderType === "customer"
                        ? "ml-auto bg-primary text-primary-foreground"
                        : "bg-muted"
                    )}
                  >
                    <p className="text-sm">{message.content}</p>
                    <p
                      className={cn(
                        "text-[10px] mt-1",
                        message.senderType === "customer"
                          ? "text-primary-foreground/70"
                          : "text-muted-foreground"
                      )}
                    >
                      {format(new Date(message.createdAt), "h:mm a")}
                    </p>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </ScrollArea>

          <div className="p-3 border-t">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex gap-2"
            >
              <Input
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1"
                disabled={sendMessageMutation.isPending || startConversationMutation.isPending}
                data-testid="input-chat-message"
              />
              <Button
                type="submit"
                size="icon"
                disabled={
                  !newMessage.trim() ||
                  sendMessageMutation.isPending ||
                  startConversationMutation.isPending
                }
                data-testid="button-send-message"
              >
                {sendMessageMutation.isPending || startConversationMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
          </div>
        </>
      )}
    </Card>
  );
}
