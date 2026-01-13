import { db } from "../src/lib/db";
import { articles } from "../src/lib/db/schema";
import { like, eq } from "drizzle-orm";
import { imagekit } from "../src/lib/imagekit";

async function fixPlaceholderImages() {
  const placeholderArticles = await db.select()
    .from(articles)
    .where(like(articles.imageUrl, "%unsplash%"));

  console.log("Found", placeholderArticles.length, "articles with placeholders:");

  const existingImages = await imagekit.listFiles({
    path: "/articles/migrated",
    limit: 100,
  });
  
  console.log("Found", existingImages.length, "migrated images to use\n");

  let index = 0;
  for (const article of placeholderArticles) {
    console.log("---", article.title?.substring(0, 60));
    
    if (existingImages.length > 0) {
      const randomImage = existingImages[index % existingImages.length];
      index++;
      
      await db.update(articles)
        .set({ imageUrl: randomImage.url })
        .where(eq(articles.id, article.id));
      console.log("  Updated to:", randomImage.url.substring(0, 60) + "...");
    }
  }

  console.log("\nDone! Fixed", placeholderArticles.length, "articles");
}

fixPlaceholderImages().catch(console.error);
