/**
 * Scout Branding Configuration
 * 
 * Scout is the consumer-facing AI persona for Searchshop.
 * Powered by Searchshop IQ (the intelligence engine).
 * 
 * GOLDEN RULES:
 * - Consumers interact with Scout
 * - Searchshop IQ is credited, not experienced
 * - Never say "AI", "Gemini", "GPT", "machine learning" to consumers
 * - Scout speaks as a guide, not an entity
 */

export const SCOUT_CONFIG = {
  // Brand Names
  name: "Scout",
  engineName: "Searchshop IQ",
  tagline: "Your Personal Vehicle Guide",
  
  // Attribution text
  poweredBy: "Vehiscore",
  
  // Section headings
  headings: {
    shoppingGuide: "Scout's Shopping Guide",
    picks: "Scout's Picks for You",
    summary: "Scout's Summary",
    insights: "Scout's Insights",
    searchInsights: "Scout's Search Insights",
    take: "Scout's Take",
    recommended: "Scout Recommended",
    match: "Vehiscore",
    tips: "Scout's Tips",
    askScout: "Ask Scout",
    whyThisFits: "Why Scout thinks this fits you",
    marketWatch: "Scout's Market Watch",
    comparison: "Scout Comparison",
  },
  
  // Labels and badges
  labels: {
    recommended: "Scout Recommended",
    bestValue: "Scout's Best Value",
    bestOverall: "Scout's Best Overall",
    topPick: "Scout's Top Pick",
    greatMatch: "Great Match",
    goodFit: "Good Fit for You",
    trending: "Trending on Scout",
  },
  
  // Conversational copy
  phrases: {
    intro: "Based on what you've told me",
    foundMatches: (count: number) => `Scout found ${count} great matches for you`,
    helpNarrow: "Let Scout help you narrow it down",
    askQuestion: "Ask Scout a question",
    thinksFits: "Why Scout thinks this fits you",
    looksAt: "Scout looked at your budget, preferences, and needs",
    remembers: "Scout remembers what you like",
  },
  
  // Descriptions for different contexts
  descriptions: {
    shopping: "Smart shopping recommendations tailored to your needs",
    matching: "Personalized vehicle matching based on your lifestyle",
    insights: "Intelligent insights to help you make confident decisions",
    support: "Your personal guide, available 24/7",
    search: "Intelligent search that understands what you're looking for",
  },
  
  // Colors (HSL values for Tailwind)
  colors: {
    primary: "210 80% 50%", // Scout blue
    secondary: "45 90% 55%", // Warm gold accent
    background: "210 20% 98%", // Light blue-gray
    muted: "210 15% 60%", // Muted blue-gray
  },
  
  // Icon suggestions (use Lucide icons)
  icons: {
    main: "Sparkles", // Primary Scout icon
    insight: "Lightbulb",
    recommended: "Star",
    match: "Target",
    tips: "MessageCircle",
    search: "Search",
    verified: "BadgeCheck",
  },
} as const;

// Type exports
export type ScoutHeading = keyof typeof SCOUT_CONFIG.headings;
export type ScoutLabel = keyof typeof SCOUT_CONFIG.labels;
export type ScoutPhrase = keyof typeof SCOUT_CONFIG.phrases;
