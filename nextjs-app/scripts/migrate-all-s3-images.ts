import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { db } from "../src/lib/db";
import { articles } from "../src/lib/db/schema";
import { eq } from "drizzle-orm";
import { imagekit } from "../src/lib/imagekit";
import * as XLSX from "xlsx";
import { Readable } from "stream";

const s3Client = new S3Client({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

interface ExcelRow {
  title: string;
  slug?: string;
  featured_image?: string;
  featured_image_alt?: string;
}

function extractS3Key(url: string): string | null {
  if (!url || url === "NULL") return null;
  
  const patterns = [
    /assets\.searchshop\.com\/(.+)/,
    /ssassets\.s3\.amazonaws\.com\/(.+)/,
    /s3\.amazonaws\.com\/ssassets\/(.+)/,
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  
  return null;
}

async function downloadFromS3(key: string): Promise<Buffer | null> {
  try {
    const command = new GetObjectCommand({
      Bucket: "ssassets",
      Key: key,
    });
    
    const response = await s3Client.send(command);
    
    if (response.Body) {
      const stream = response.Body as Readable;
      const chunks: Buffer[] = [];
      
      for await (const chunk of stream) {
        chunks.push(Buffer.from(chunk));
      }
      
      return Buffer.concat(chunks);
    }
    
    return null;
  } catch (error: any) {
    return null;
  }
}

async function uploadToImageKit(buffer: Buffer, fileName: string): Promise<string | null> {
  try {
    const result = await imagekit.upload({
      file: buffer,
      fileName: fileName.replace(/[^a-zA-Z0-9._-]/g, "_"),
      folder: "/articles/original",
      useUniqueFileName: true,
    });
    
    return result.url;
  } catch (error: any) {
    console.error(`Failed to upload ${fileName}:`, error.message);
    return null;
  }
}

async function migrateAllImages() {
  console.log("Starting FULL article image migration from S3...\n");
  
  const workbook = XLSX.readFile("../attached_assets/articles_1767378617550.xlsx");
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const excelData: ExcelRow[] = XLSX.utils.sheet_to_json(sheet);
  
  console.log(`Found ${excelData.length} articles in Excel\n`);
  
  const slugToS3 = new Map<string, { url: string; alt?: string }>();
  const titleToS3 = new Map<string, { url: string; alt?: string }>();
  
  for (const row of excelData) {
    if (row.featured_image && row.featured_image !== "NULL") {
      if (row.slug) {
        slugToS3.set(row.slug.toLowerCase(), { url: row.featured_image, alt: row.featured_image_alt });
      }
      if (row.title) {
        titleToS3.set(row.title.toLowerCase().trim(), { url: row.featured_image, alt: row.featured_image_alt });
      }
    }
  }
  
  console.log(`Mapped ${slugToS3.size} articles by slug\n`);
  
  const allArticles = await db.select().from(articles);
  console.log(`Found ${allArticles.length} articles in database\n`);
  
  let migrated = 0;
  let failed = 0;
  let noS3Image = 0;
  let alreadyMigrated = 0;
  
  for (const article of allArticles) {
    if (article.imageUrl?.includes("/articles/original/")) {
      alreadyMigrated++;
      continue;
    }
    
    const s3Data = slugToS3.get(article.slug?.toLowerCase() || "") || 
                   titleToS3.get(article.title?.toLowerCase().trim() || "");
    
    if (!s3Data) {
      noS3Image++;
      continue;
    }
    
    const s3Key = extractS3Key(s3Data.url);
    if (!s3Key) {
      failed++;
      continue;
    }
    
    console.log(`[${migrated + failed + 1}] ${article.title?.substring(0, 50)}...`);
    
    const imageBuffer = await downloadFromS3(s3Key);
    if (!imageBuffer) {
      console.log(`  SKIP: Not in S3 bucket`);
      failed++;
      continue;
    }
    
    const fileName = s3Key.split("/").pop() || `article_${article.id}.jpg`;
    const imagekitUrl = await uploadToImageKit(imageBuffer, fileName);
    
    if (!imagekitUrl) {
      failed++;
      continue;
    }
    
    await db.update(articles)
      .set({ 
        imageUrl: imagekitUrl,
        imageAlt: s3Data.alt || article.imageAlt
      })
      .where(eq(articles.id, article.id));
    
    console.log(`  OK: ${imagekitUrl.substring(0, 60)}...`);
    migrated++;
  }
  
  console.log("\n=== Migration Complete ===");
  console.log(`Migrated: ${migrated}`);
  console.log(`Already done: ${alreadyMigrated}`);
  console.log(`No S3 image: ${noS3Image}`);
  console.log(`Failed: ${failed}`);
}

migrateAllImages().catch(console.error);
