import { db } from "../src/lib/db";
import { articles } from "../src/lib/db/schema";
import { eq, like, and, isNotNull, sql } from "drizzle-orm";
import { imagekit } from "../src/lib/imagekit";

const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;

interface UnsplashPhoto {
  urls: {
    regular: string;
    small: string;
  };
  alt_description: string;
}

async function searchUnsplashImage(query: string, vertical: string): Promise<string | null> {
  if (!UNSPLASH_ACCESS_KEY) {
    console.log("No Unsplash API key, using default placeholders");
    return getVerticalPlaceholder(vertical);
  }
  
  try {
    const searchQuery = encodeURIComponent(`${query} ${vertical}`);
    const response = await fetch(
      `https://api.unsplash.com/search/photos?query=${searchQuery}&per_page=1&orientation=landscape`,
      {
        headers: {
          Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`,
        },
      }
    );
    
    if (!response.ok) {
      console.error("Unsplash API error:", response.status);
      return null;
    }
    
    const data = await response.json();
    if (data.results && data.results.length > 0) {
      return data.results[0].urls.regular;
    }
    return null;
  } catch (error) {
    console.error("Error fetching from Unsplash:", error);
    return null;
  }
}

function getVerticalPlaceholder(vertical: string): string {
  const placeholders: Record<string, string[]> = {
    rv: [
      "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1527786356703-4b100091cd2c?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1533632359083-0185df1be85d?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1503220317375-aaad61436b1b?w=800&h=600&fit=crop",
    ],
    boat: [
      "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1540946485063-a40da27545f8?w=800&h=600&fit=crop",
    ],
    auto: [
      "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=800&h=600&fit=crop",
    ],
    cycle: [
      "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800&h=600&fit=crop",
    ],
    atv: [
      "https://images.unsplash.com/photo-1558981285-6f0c94958bb6?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1609180670699-11bf4f4c4c9c?w=800&h=600&fit=crop",
    ],
    snowmobile: [
      "https://images.unsplash.com/photo-1551524559-8af4e6624178?w=800&h=600&fit=crop",
      "https://images.unsplash.com/photo-1548700839-e1e08cef32af?w=800&h=600&fit=crop",
    ],
  };
  
  const verticalImages = placeholders[vertical] || placeholders.rv;
  return verticalImages[Math.floor(Math.random() * verticalImages.length)];
}

async function downloadAndUploadImage(url: string, fileName: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    
    const buffer = Buffer.from(await response.arrayBuffer());
    
    const result = await imagekit.upload({
      file: buffer,
      fileName,
      folder: "/articles/generated",
      useUniqueFileName: true,
    });
    
    return result.url;
  } catch (error) {
    console.error("Error uploading to ImageKit:", error);
    return null;
  }
}

async function main() {
  console.log("Starting article image generation...\n");
  
  const args = process.argv.slice(2);
  const limitArg = args.find(a => a.startsWith("--limit="));
  const limit = limitArg ? parseInt(limitArg.split("=")[1]) : 50;
  const dryRun = args.includes("--dry-run");
  
  // Get articles with old inaccessible URLs
  const toProcess = await db
    .select({
      id: articles.id,
      title: articles.title,
      vertical: articles.vertical,
      imageUrl: articles.imageUrl,
      category: articles.category,
    })
    .from(articles)
    .where(
      and(
        like(articles.imageUrl, "https://assets.searchshop.com/articles/%"),
        isNotNull(articles.vertical)
      )
    )
    .limit(limit);
  
  console.log(`Found ${toProcess.length} articles to process\n`);
  
  let processed = 0;
  let failed = 0;
  
  for (const article of toProcess) {
    const vertical = article.vertical || "rv";
    console.log(`Processing: ${article.title.substring(0, 50)}... [${vertical}]`);
    
    if (dryRun) {
      console.log(`  -> [DRY RUN] Would assign placeholder for ${vertical}`);
      processed++;
      continue;
    }
    
    // Get a random placeholder for the vertical
    const placeholderUrl = getVerticalPlaceholder(vertical);
    
    // Download and upload to ImageKit
    const sanitizedTitle = article.title.replace(/[^a-zA-Z0-9]/g, "_").substring(0, 50);
    const fileName = `${sanitizedTitle}_${article.id.substring(0, 8)}.jpg`;
    
    const newImageUrl = await downloadAndUploadImage(placeholderUrl, fileName);
    
    if (newImageUrl) {
      await db
        .update(articles)
        .set({ imageUrl: newImageUrl })
        .where(eq(articles.id, article.id));
      
      console.log(`  -> Uploaded: ${newImageUrl.substring(0, 60)}...`);
      processed++;
    } else {
      // Fallback to direct Unsplash URL
      await db
        .update(articles)
        .set({ imageUrl: placeholderUrl })
        .where(eq(articles.id, article.id));
      
      console.log(`  -> Set placeholder: ${placeholderUrl.substring(0, 60)}...`);
      processed++;
    }
    
    // Rate limiting
    await new Promise(r => setTimeout(r, 100));
  }
  
  console.log("\n=== COMPLETE ===");
  console.log(`Processed: ${processed}`);
  console.log(`Failed: ${failed}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Generation failed:", err);
    process.exit(1);
  });
