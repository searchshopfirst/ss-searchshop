import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { db } from "../src/lib/db";
import { articles } from "../src/lib/db/schema";
import { eq, or, like } from "drizzle-orm";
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
    console.error(`Failed to download ${key}:`, error.message);
    return null;
  }
}

async function uploadToImageKit(buffer: Buffer, fileName: string): Promise<string | null> {
  try {
    const result = await imagekit.upload({
      file: buffer,
      fileName: fileName.replace(/[^a-zA-Z0-9._-]/g, "_"),
      folder: "/articles/migrated",
      useUniqueFileName: true,
    });
    
    return result.url;
  } catch (error: any) {
    console.error(`Failed to upload ${fileName}:`, error.message);
    return null;
  }
}

async function migrateArticleImages() {
  console.log("Starting article image migration from S3 to ImageKit...\n");
  
  const workbook = XLSX.readFile("../attached_assets/articles_1767378617550.xlsx");
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data: ExcelRow[] = XLSX.utils.sheet_to_json(sheet);
  
  console.log(`Found ${data.length} articles in Excel file\n`);
  
  const articlesWithPlaceholders = await db.select()
    .from(articles)
    .where(or(
      like(articles.imageUrl, "%unsplash%"),
      like(articles.imageUrl, "%placeholder%")
    ));
  
  console.log(`Found ${articlesWithPlaceholders.length} articles with placeholder images\n`);
  
  const slugToS3Url = new Map<string, { url: string; alt?: string }>();
  const titleToS3Url = new Map<string, { url: string; alt?: string }>();
  
  for (const row of data) {
    if (row.featured_image && row.featured_image !== "NULL") {
      if (row.slug) {
        slugToS3Url.set(row.slug.toLowerCase(), { 
          url: row.featured_image, 
          alt: row.featured_image_alt 
        });
      }
      if (row.title) {
        titleToS3Url.set(row.title.toLowerCase().trim(), { 
          url: row.featured_image, 
          alt: row.featured_image_alt 
        });
      }
    }
  }
  
  let migrated = 0;
  let failed = 0;
  let notFound = 0;
  
  for (const article of articlesWithPlaceholders) {
    let s3Data = slugToS3Url.get(article.slug?.toLowerCase() || "") || 
                  titleToS3Url.get(article.title?.toLowerCase().trim() || "");
    
    if (!s3Data) {
      console.log(`No S3 URL found for: ${article.title?.substring(0, 50)}...`);
      notFound++;
      continue;
    }
    
    const s3Key = extractS3Key(s3Data.url);
    if (!s3Key) {
      console.log(`Could not extract S3 key from: ${s3Data.url}`);
      failed++;
      continue;
    }
    
    console.log(`Downloading: ${s3Key}`);
    const imageBuffer = await downloadFromS3(s3Key);
    
    if (!imageBuffer) {
      console.log(`  Failed to download from S3`);
      failed++;
      continue;
    }
    
    const fileName = s3Key.split("/").pop() || `article_${article.id}.jpg`;
    console.log(`Uploading to ImageKit: ${fileName}`);
    const imagekitUrl = await uploadToImageKit(imageBuffer, fileName);
    
    if (!imagekitUrl) {
      console.log(`  Failed to upload to ImageKit`);
      failed++;
      continue;
    }
    
    await db.update(articles)
      .set({ 
        imageUrl: imagekitUrl,
        imageAlt: s3Data.alt || article.imageAlt
      })
      .where(eq(articles.id, article.id));
    
    console.log(`  Migrated: ${imagekitUrl}`);
    migrated++;
  }
  
  console.log("\n=== Migration Complete ===");
  console.log(`Migrated: ${migrated}`);
  console.log(`Failed: ${failed}`);
  console.log(`Not found in Excel: ${notFound}`);
}

migrateArticleImages().catch(console.error);
