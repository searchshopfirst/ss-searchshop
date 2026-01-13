import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY || "",
  httpOptions: {
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

function isInternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();
    
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return true;
    }
    
    const dangerousHostnamePatterns = [
      /^localhost$/i,
      /^127\./,
      /^10\./,
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
      /^192\.168\./,
      /^0\./,
      /^169\.254\./,
      /^::1$/,
      /^fc00:/i,
      /^fe80:/i,
      /\[::1\]/,
      /\[0:0:0:0:0:0:0:1\]/,
    ];
    
    for (const pattern of dangerousHostnamePatterns) {
      if (pattern.test(hostname)) return true;
    }
    
    const bypassPatterns = [
      /\.localhost$/i,
      /\.local$/i,
      /\.internal$/i,
      /\.corp$/i,
      /\.lan$/i,
      /\.nip\.io$/i,
      /\.xip\.io$/i,
      /\.sslip\.io$/i,
      /\.localtest\.me$/i,
      /\.vcap\.me$/i,
      /\.lvh\.me$/i,
      /127\.0\.0\.1/i,
      /0\.0\.0\.0/i,
    ];
    
    for (const pattern of bypassPatterns) {
      if (pattern.test(hostname)) return true;
    }
    
    const blockedPorts = [22, 23, 25, 53, 110, 143, 445, 3306, 5432, 6379, 27017];
    if (parsed.port && blockedPorts.includes(parseInt(parsed.port))) {
      return true;
    }
    
    return false;
  } catch {
    return true;
  }
}

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { error: "URL is required" },
        { status: 400 }
      );
    }

    if (isInternalUrl(url)) {
      return NextResponse.json(
        { error: "Invalid URL - internal addresses not allowed" },
        { status: 400 }
      );
    }

    if (url.includes('amazon.com') || url.includes('amzn.to') || url.includes('amzn.com')) {
      return NextResponse.json(
        { error: "For Amazon products, please use the Amazon Import feature instead" },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    let pageContent = "";
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.5",
        },
      });
      clearTimeout(timeoutId);

      if (response.url && isInternalUrl(response.url)) {
        return NextResponse.json(
          { error: "Invalid URL - redirects to internal address not allowed" },
          { status: 400 }
        );
      }

      if (!response.ok) {
        return NextResponse.json(
          { error: `Failed to fetch URL: ${response.status} ${response.statusText}` },
          { status: 400 }
        );
      }

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
        return NextResponse.json(
          { error: "URL must be an HTML page" },
          { status: 400 }
        );
      }

      const html = await response.text();
      pageContent = html.slice(0, 50000);
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      if (fetchError.name === "AbortError") {
        return NextResponse.json(
          { error: "Request timed out - the page took too long to load" },
          { status: 408 }
        );
      }
      return NextResponse.json(
        { error: `Failed to fetch URL: ${fetchError.message}` },
        { status: 400 }
      );
    }

    const prompt = `You are a product data extraction specialist. Analyze the following HTML content from a product page and extract the product information.

Extract the following fields (use null if not found):
- name: The product name/title
- description: A detailed product description (clean text, no HTML)
- brand: The brand or manufacturer name
- price: The regular price as a number (remove currency symbols)
- salePrice: The sale/discount price if applicable, as a number
- images: Array of product image URLs (high quality, full size if possible)

Important guidelines:
1. For images, look for og:image meta tags, product gallery images, or main product images
2. Clean up the description - remove HTML tags, excessive whitespace, and make it readable
3. If there are multiple prices, use the regular price for "price" and any discounted price for "salePrice"
4. Only include valid, absolute image URLs (not data URIs or relative paths)

Respond ONLY with valid JSON in this exact format:
{
  "name": "Product Name",
  "description": "Product description...",
  "brand": "Brand Name",
  "price": 99.99,
  "salePrice": 79.99,
  "images": ["https://example.com/image1.jpg", "https://example.com/image2.jpg"]
}

HTML Content:
${pageContent}`;

    const result = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { temperature: 0.3, maxOutputTokens: 4096 }
    });

    const responseText = result.text || "";
    
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(
        { error: "Failed to parse product data from page" },
        { status: 500 }
      );
    }

    let extractedData;
    try {
      extractedData = JSON.parse(jsonMatch[0]);
    } catch {
      return NextResponse.json(
        { error: "Failed to parse extracted product data" },
        { status: 500 }
      );
    }

    const images = (extractedData.images || [])
      .filter((img: string) => {
        if (!img || typeof img !== "string") return false;
        try {
          const imgUrl = new URL(img);
          return imgUrl.protocol === "http:" || imgUrl.protocol === "https:";
        } catch {
          return false;
        }
      })
      .slice(0, 10);

    return NextResponse.json({
      success: true,
      data: {
        name: extractedData.name || "",
        description: extractedData.description || "",
        brand: extractedData.brand || "",
        price: typeof extractedData.price === "number" ? extractedData.price : null,
        salePrice: typeof extractedData.salePrice === "number" ? extractedData.salePrice : null,
        images,
        sourceUrl: url,
      },
    });
  } catch (error: any) {
    console.error("[ProductExtract] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to extract product data" },
      { status: 500 }
    );
  }
}
