import { db } from "../src/lib/db";
import { articles } from "../src/lib/db/schema";
import { eq, like } from "drizzle-orm";
import { imagekit } from "../src/lib/imagekit";

function extractRealImageUrl(url: string): string {
  if (!url) return "";
  if (url.startsWith("https://assets.searchshop.com/https://")) {
    return url.replace("https://assets.searchshop.com/", "");
  }
  if (url.startsWith("https://assets.searchshop.com/http://")) {
    return url.replace("https://assets.searchshop.com/", "");
  }
  return url;
}

async function downloadImage(url: string): Promise<Buffer | null> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SearchShop/1.0)" },
    });
    if (!response.ok) {
      console.error("Failed to download:", url, response.status);
      return null;
    }
    return Buffer.from(await response.arrayBuffer());
  } catch (error: any) {
    console.error("Error downloading:", url, error.message);
    return null;
  }
}

async function main() {
  console.log("Starting article image migration...\n");
  
  // Get articles with extractable double-URLs
  const toMigrate = await db
    .select({ id: articles.id, title: articles.title, imageUrl: articles.imageUrl })
    .from(articles)
    .where(like(articles.imageUrl, "https://assets.searchshop.com/https://%"))
    .limit(100);
  
  console.log(`Found ${toMigrate.length} articles to migrate\n`);
  
  let migrated = 0;
  let failed = 0;
  
  for (const article of toMigrate) {
    if (!article.imageUrl) continue;
    
    const realUrl = extractRealImageUrl(article.imageUrl);
    console.log(`Processing: ${article.title.substring(0, 50)}...`);
    
    const imageBuffer = await downloadImage(realUrl);
    if (!imageBuffer) {
      failed++;
      continue;
    }
    
    const urlParts = realUrl.split("/");
    const fileName = urlParts[urlParts.length - 1] || `article-${article.id}.jpg`;
    const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
    
    try {
      const result = await imagekit.upload({
        file: imageBuffer,
        fileName: sanitizedFileName,
        folder: "/articles",
        useUniqueFileName: true,
      });
      
      await db
        .update(articles)
        .set({ imageUrl: result.url })
        .where(eq(articles.id, article.id));
      
      migrated++;
      console.log(`  -> Migrated to: ${result.url.substring(0, 60)}...`);
    } catch (err: any) {
      console.error(`  -> Upload failed:`, err.message);
      failed++;
    }
  }
  
  console.log("\n=== COMPLETE ===");
  console.log(`Migrated: ${migrated}`);
  console.log(`Failed: ${failed}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
