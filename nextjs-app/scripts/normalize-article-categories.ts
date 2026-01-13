import { db } from "../src/lib/db";
import { articles } from "../src/lib/db/schema";
import { eq, isNull, or, sql } from "drizzle-orm";
import * as XLSX from "xlsx";

const VERTICALS = ["RV", "Boat", "Auto", "Cycle", "ATV", "Snowmobile", "PWC"];

const CATEGORY_TEMPLATES = [
  "Buying a Used",
  "Buying a New",
  "Shopping for",
  "Selling Your",
  "Owning & Maintaining",
];

function normalizeCategory(category: string | null, vertical: string): string | null {
  if (!category || category === "NULL") return null;
  
  const lowerCat = category.toLowerCase();
  const verticalDisplay = getVerticalDisplay(vertical);
  
  if (lowerCat.includes("buying a used")) {
    return `Buying a Used ${verticalDisplay}`;
  } else if (lowerCat.includes("buying a new")) {
    return `Buying a New ${verticalDisplay}`;
  } else if (lowerCat.includes("shopping for")) {
    return `Shopping for a ${verticalDisplay}`;
  } else if (lowerCat.includes("selling")) {
    return `Selling Your ${verticalDisplay}`;
  } else if (lowerCat.includes("owning") || lowerCat.includes("maintaining")) {
    return `Owning & Maintaining a ${verticalDisplay}`;
  }
  
  return null;
}

function getVerticalDisplay(vertical: string): string {
  const map: Record<string, string> = {
    rv: "RV",
    boat: "Boat",
    auto: "Auto",
    cycle: "Cycle",
    atv: "ATV",
    snowmobile: "Snowmobile",
    pwc: "PWC",
  };
  return map[vertical?.toLowerCase()] || vertical || "RV";
}

function inferCategoryFromTitle(title: string, vertical: string): string {
  const lowerTitle = title.toLowerCase();
  const verticalDisplay = getVerticalDisplay(vertical);
  
  if (lowerTitle.includes("sell") || lowerTitle.includes("selling")) {
    return `Selling Your ${verticalDisplay}`;
  }
  if (lowerTitle.includes("buy used") || lowerTitle.includes("used") && lowerTitle.includes("buy")) {
    return `Buying a Used ${verticalDisplay}`;
  }
  if (lowerTitle.includes("buy new") || lowerTitle.includes("new") && lowerTitle.includes("buy")) {
    return `Buying a New ${verticalDisplay}`;
  }
  if (lowerTitle.includes("maintain") || lowerTitle.includes("repair") || lowerTitle.includes("fix") || 
      lowerTitle.includes("clean") || lowerTitle.includes("winterize") || lowerTitle.includes("tips") ||
      lowerTitle.includes("how to") || lowerTitle.includes("guide")) {
    return `Owning & Maintaining a ${verticalDisplay}`;
  }
  if (lowerTitle.includes("shop") || lowerTitle.includes("find") || lowerTitle.includes("best") || 
      lowerTitle.includes("compare") || lowerTitle.includes("review") || lowerTitle.includes("features") ||
      lowerTitle.includes("top") || lowerTitle.includes("deal")) {
    return `Shopping for a ${verticalDisplay}`;
  }
  if (lowerTitle.includes("finance") || lowerTitle.includes("loan") || lowerTitle.includes("price") ||
      lowerTitle.includes("value") || lowerTitle.includes("worth") || lowerTitle.includes("cost")) {
    return `Shopping for a ${verticalDisplay}`;
  }
  
  return `Shopping for a ${verticalDisplay}`;
}

async function normalizeCategories() {
  console.log("Loading Excel data for category mapping...\n");
  
  const workbook = XLSX.readFile("../attached_assets/articles_1767378617550.xlsx");
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const excelData = XLSX.utils.sheet_to_json(sheet) as any[];
  
  const slugToCategory = new Map<string, string>();
  const titleToCategory = new Map<string, string>();
  
  for (const row of excelData) {
    if (row.category && row.category !== "NULL") {
      if (row.slug) slugToCategory.set(row.slug.toLowerCase(), row.category);
      if (row.title) titleToCategory.set(row.title.toLowerCase().trim(), row.category);
    }
  }
  
  console.log(`Mapped ${slugToCategory.size} categories from Excel\n`);
  
  const allArticles = await db.select().from(articles);
  console.log(`Processing ${allArticles.length} articles...\n`);
  
  let updated = 0;
  let inferred = 0;
  
  for (const article of allArticles) {
    const vertical = article.vertical || "rv";
    let newCategory: string | null = null;
    
    const excelCategory = slugToCategory.get(article.slug?.toLowerCase() || "") ||
                          titleToCategory.get(article.title?.toLowerCase().trim() || "");
    
    if (excelCategory) {
      newCategory = normalizeCategory(excelCategory, vertical);
    }
    
    if (!newCategory && article.title) {
      newCategory = inferCategoryFromTitle(article.title, vertical);
      inferred++;
    }
    
    if (newCategory && newCategory !== article.category) {
      await db.update(articles)
        .set({ category: newCategory })
        .where(eq(articles.id, article.id));
      updated++;
    }
  }
  
  console.log("\n=== Category Normalization Complete ===");
  console.log(`Updated: ${updated}`);
  console.log(`Inferred from title: ${inferred}`);
  
  const categoryCounts = await db
    .select({ category: articles.category, count: sql<number>`count(*)` })
    .from(articles)
    .groupBy(articles.category)
    .orderBy(sql`count(*) desc`);
  
  console.log("\nFinal category distribution:");
  for (const { category, count } of categoryCounts) {
    console.log(`  ${count} - ${category}`);
  }
}

normalizeCategories().catch(console.error);
