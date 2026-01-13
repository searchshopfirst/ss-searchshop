import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { eq, isNotNull, like, sql } from "drizzle-orm";
import { imagekit } from "@/lib/imagekit";

function extractRealImageUrl(url: string): string {
  if (!url) return "";
  
  // Handle double-URL pattern: https://assets.searchshop.com/https://...
  if (url.startsWith("https://assets.searchshop.com/https://")) {
    return url.replace("https://assets.searchshop.com/", "");
  }
  
  // Handle double-URL pattern: https://assets.searchshop.com/http://...
  if (url.startsWith("https://assets.searchshop.com/http://")) {
    return url.replace("https://assets.searchshop.com/", "");
  }
  
  // Return as-is for normal URLs
  return url;
}

async function downloadImage(url: string): Promise<Buffer | null> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; SearchShop/1.0)",
      },
    });
    
    if (!response.ok) {
      console.error(`Failed to download image: ${url} - ${response.status}`);
      return null;
    }
    
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error(`Error downloading image ${url}:`, error);
    return null;
  }
}

async function uploadToImageKit(
  imageBuffer: Buffer,
  fileName: string,
  folder: string = "/articles"
): Promise<string | null> {
  try {
    const result = await imagekit.upload({
      file: imageBuffer,
      fileName,
      folder,
      useUniqueFileName: true,
    });
    
    return result.url;
  } catch (error) {
    console.error(`Error uploading to ImageKit:`, error);
    return null;
  }
}

export async function migrateArticleImages(options: {
  limit?: number;
  dryRun?: boolean;
} = {}): Promise<{
  total: number;
  migrated: number;
  failed: number;
  skipped: number;
  errors: string[];
}> {
  const { limit, dryRun = false } = options;
  
  // Get articles with old image URLs that need migration
  const articlesToMigrate = await db
    .select({
      id: articles.id,
      title: articles.title,
      imageUrl: articles.imageUrl,
    })
    .from(articles)
    .where(
      sql`${articles.imageUrl} IS NOT NULL 
        AND ${articles.imageUrl} != '' 
        AND ${articles.imageUrl} NOT LIKE 'https://ik.imagekit.io/%'
        AND ${articles.imageUrl} NOT LIKE 'https://images.unsplash.com/%'`
    )
    .limit(limit || 1000);
  
  console.log(`Found ${articlesToMigrate.length} articles to migrate`);
  
  const result = {
    total: articlesToMigrate.length,
    migrated: 0,
    failed: 0,
    skipped: 0,
    errors: [] as string[],
  };
  
  for (let i = 0; i < articlesToMigrate.length; i++) {
    const article = articlesToMigrate[i];
    
    if (i > 0 && i % 10 === 0) {
      console.log(`Progress: ${i}/${result.total} (${result.migrated} migrated, ${result.failed} failed)`);
    }
    
    if (!article.imageUrl) {
      result.skipped++;
      continue;
    }
    
    // Extract the real URL
    const realUrl = extractRealImageUrl(article.imageUrl);
    
    if (!realUrl || realUrl === article.imageUrl?.replace("https://assets.searchshop.com/articles/", "")) {
      // This is an assets.searchshop.com URL that's not a double-URL - likely inaccessible
      if (article.imageUrl.includes("assets.searchshop.com/articles/")) {
        result.skipped++;
        continue;
      }
    }
    
    if (dryRun) {
      console.log(`[DRY RUN] Would migrate: ${article.title}`);
      console.log(`  Original: ${article.imageUrl}`);
      console.log(`  Real URL: ${realUrl}`);
      result.migrated++;
      continue;
    }
    
    // Download the image
    const imageBuffer = await downloadImage(realUrl);
    if (!imageBuffer) {
      result.failed++;
      result.errors.push(`Failed to download: ${article.title} - ${realUrl}`);
      continue;
    }
    
    // Generate filename from URL
    const urlParts = realUrl.split("/");
    const originalFileName = urlParts[urlParts.length - 1] || `article-${article.id}.jpg`;
    const sanitizedFileName = originalFileName.replace(/[^a-zA-Z0-9.-]/g, "_");
    
    // Upload to ImageKit
    const newImageUrl = await uploadToImageKit(imageBuffer, sanitizedFileName);
    if (!newImageUrl) {
      result.failed++;
      result.errors.push(`Failed to upload: ${article.title}`);
      continue;
    }
    
    // Update the database
    await db
      .update(articles)
      .set({ imageUrl: newImageUrl })
      .where(eq(articles.id, article.id));
    
    result.migrated++;
  }
  
  console.log(`\nMigration complete: ${result.migrated} migrated, ${result.failed} failed, ${result.skipped} skipped`);
  
  return result;
}

// CLI runner
if (require.main === module) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const limitArg = args.find(a => a.startsWith("--limit="));
  const limit = limitArg ? parseInt(limitArg.split("=")[1]) : undefined;
  
  migrateArticleImages({ limit, dryRun })
    .then(result => {
      console.log("\n=== MIGRATION RESULT ===");
      console.log(JSON.stringify(result, null, 2));
      process.exit(0);
    })
    .catch(err => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
