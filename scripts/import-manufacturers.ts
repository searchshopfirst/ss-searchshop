import * as XLSX from 'xlsx';
import { readFileSync } from 'fs';
import * as path from 'path';
import { db } from '../server/db';
import { manufacturers } from '../shared/schema';
import { eq } from 'drizzle-orm';

function createSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function importManufacturers() {
  const filePath = path.join(process.cwd(), 'attached_assets', 'manufacturers_details_enriched_full_1762301249276.xlsx');
  
  console.log('Reading Excel file:', filePath);
  
  const buffer = readFileSync(filePath);
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json(worksheet) as any[];
  
  console.log(`\nTotal manufacturers to import: ${data.length}`);
  
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;
  
  for (const row of data) {
    try {
      const name = row['manufacturer_name']?.trim();
      const shopType = row['Shop Type']?.trim();
      const phone = row['manufacturer_phone']?.trim();
      const address = row['manufacturer_address']?.trim();
      const description = row['Description']?.trim();
      const logoUrl = row['manufacturer_logo']?.trim();
      
      if (!name) {
        console.log(`Skipping row with no name`);
        skipped++;
        continue;
      }
      
      const slug = createSlug(name);
      
      // Check if manufacturer already exists
      const existing = await db
        .select()
        .from(manufacturers)
        .where(eq(manufacturers.name, name))
        .limit(1);
      
      if (existing.length > 0) {
        // Update existing manufacturer (preserve AI fields)
        await db
          .update(manufacturers)
          .set({
            description: description || existing[0].description,
            logoUrl: logoUrl || existing[0].logoUrl,
            phone: phone || existing[0].phone,
            address: address || existing[0].address,
            shopTypes: shopType ? [shopType] : existing[0].shopTypes,
            updatedAt: new Date(),
          })
          .where(eq(manufacturers.id, existing[0].id));
        
        console.log(`Updated: ${name} (${shopType})`);
        updated++;
      } else {
        // Create new manufacturer
        await db.insert(manufacturers).values({
          name,
          slug,
          description: description || null,
          logoUrl: logoUrl || null,
          phone: phone || null,
          address: address || null,
          shopTypes: shopType ? [shopType] : [],
          active: true,
          featured: false,
        });
        
        console.log(`Created: ${name} (${shopType})`);
        created++;
      }
    } catch (error: any) {
      console.error(`Error processing row:`, error.message);
      errors++;
    }
  }
  
  console.log('\n=== Import Summary ===');
  console.log(`Created: ${created}`);
  console.log(`Updated: ${updated}`);
  console.log(`Skipped: ${skipped}`);
  console.log(`Errors: ${errors}`);
  console.log(`Total: ${data.length}`);
}

importManufacturers()
  .then(() => {
    console.log('\nImport completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Import failed:', error);
    process.exit(1);
  });
