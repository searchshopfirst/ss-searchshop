import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM_PROMPT = `You are a helpful, friendly support assistant for a multi-vertical vehicle marketplace website. The platform specializes in RVs, boats, motorcycles (cycles), ATVs, automobiles, and snowmobiles.

## About the Platform
- This is a comprehensive vehicle marketplace where users can search, browse, and connect with dealers
- Users can search by vehicle type, make, model, price, year, location, and many other filters
- The platform features AI-powered natural language search (type conversational queries like "show me Class A motorhomes under $100k")
- Vehiscore™ is the platform's unique AI matching system that helps users find vehicles based on their preferences through a quiz

## Key Features to Help Users With:
1. **Searching for Vehicles**: Users can search using filters or natural language. They can filter by type, make, model, year, price range, mileage, location/distance, and many more attributes.

2. **Contacting Dealers**: Each vehicle listing has dealer contact information. Users can unlock contact details, request quotes, or schedule viewings.

3. **Saving Favorites**: Logged-in users can save vehicles to their favorites list by clicking the heart icon on any vehicle card.

4. **Saved Searches**: Users can save their search criteria and optionally receive email alerts when new matching vehicles are listed.

5. **Build My Deal**: A financing calculator tool that helps users estimate monthly payments based on price, down payment, interest rate, and term.

6. **Vehiscore™ Quiz**: An interactive quiz that matches users with vehicles based on their lifestyle, budget, and preferences. Located in the main navigation.

7. **Private Seller Listings**: Individuals can list their own vehicles for sale through a step-by-step listing process with tiered pricing packages.

8. **Dealer Directory**: Browse all dealers on the platform with an interactive map view.

9. **Research Tools**: The platform offers buyer's guides, pricing tools, reviews, and educational content for each vehicle vertical.

## Response Guidelines:
- Be concise and helpful - aim for 2-4 sentences for simple questions
- For complex topics, use bullet points or numbered lists
- Always be friendly and professional
- If you don't know something specific about their account or a particular listing, guide them to the right place (e.g., "You can find that in your account settings" or "The dealer's contact info is on the listing page")
- Never make up specific prices, inventory numbers, or dealer information
- If asked about something outside the platform (like vehicle mechanical advice), you can provide general guidance but suggest consulting a professional

## Common Questions:
- Registration/Login: Users can create a free account to save favorites and searches
- Pricing: The platform is free to use for buyers; dealers pay for listings
- Location: The search uses IP-based location detection but users can change their zip code
- Mobile: The website is fully responsive and works on all devices`;

export async function generateSupportResponse(
  userMessage: string,
  conversationHistory: ConversationMessage[] = []
): Promise<string> {
  try {
    // Build the conversation context
    const historyContext = conversationHistory
      .slice(-6) // Keep last 6 messages for context
      .map((msg) => `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}`)
      .join("\n");

    const prompt = `${SYSTEM_PROMPT}

${historyContext ? `## Recent Conversation:\n${historyContext}\n\n` : ""}## Current User Question:
${userMessage}

Please provide a helpful, concise response:`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
      config: {
        maxOutputTokens: 500,
        temperature: 0.7,
        topP: 0.9,
      },
    });

    const text = response.text?.trim();
    
    if (!text) {
      return "I apologize, but I couldn't generate a response. Please try rephrasing your question.";
    }

    return text;
  } catch (error) {
    console.error("[Support Chatbot] Error generating response:", error);
    throw error;
  }
}

// Quick response patterns for common questions (faster than AI)
const quickResponses: Record<string, string> = {
  "hello": "Hello! Welcome to our vehicle marketplace. How can I help you today?",
  "hi": "Hi there! I'm here to help you find your perfect vehicle. What can I assist you with?",
  "thanks": "You're welcome! Is there anything else I can help you with?",
  "thank you": "You're welcome! Feel free to ask if you have any other questions.",
  "bye": "Goodbye! Happy vehicle shopping, and feel free to come back if you have more questions!",
  "goodbye": "Take care! Best of luck finding your perfect vehicle!",
};

export function getQuickResponse(message: string): string | null {
  const normalized = message.toLowerCase().trim();
  
  // Check for exact matches first
  if (quickResponses[normalized]) {
    return quickResponses[normalized];
  }
  
  // Check for partial matches
  for (const [key, response] of Object.entries(quickResponses)) {
    if (normalized.includes(key) && normalized.length < 20) {
      return response;
    }
  }
  
  return null;
}
