#!/usr/bin/env tsx

/**
 * Data Migration Script: Development → Production
 * 
 * WARNING: This will OVERWRITE all data in production!
 * Use with extreme caution.
 * 
 * Usage:
 *   npm run migrate:dev-to-prod
 */

import { neonConfig, Pool } from '@neondatabase/serverless';
import ws from 'ws';

// Enable WebSocket for Neon in Node.js
neonConfig.webSocketConstructor = ws;

const DEV_DATABASE_URL = process.env.DATABASE_URL;
const PROD_DATABASE_URL = process.env.PROD_DATABASE_URL;

if (!DEV_DATABASE_URL || !PROD_DATABASE_URL) {
  console.error('❌ Missing required environment variables:');
  console.error('  - DATABASE_URL (development)');
  console.error('  - PROD_DATABASE_URL (production)');
  process.exit(1);
}

// Tables to migrate (in order to respect foreign key constraints)
// Order: parent tables first, then child tables that reference them
const TABLES = [
  // Core tables
  'dealers',  // No dependencies - must be first!
  'feed_configs',  // References dealers
  'users',  // References dealers (dealer_id)
  'dealer_registration_requests',  // References dealers + users
  'import_jobs',  // References feed_configs
  
  // All reference data (types, makes, models) BEFORE vehicles
  'rv_types',
  'rv_makes',
  'rv_models',
  'rv_floorplans',
  'boat_types',
  'boat_makes',
  'boat_models',
  'cycle_types',
  'cycle_makes',
  'cycle_models',
  'atv_types',
  'atv_makes',
  'atv_models',
  'auto_types',
  'auto_makes',
  'auto_models',
  'snowmobile_types',
  'snowmobile_makes',
  'snowmobile_models',
  
  // Vehicles AFTER all reference data
  'vehicles',  // References dealers + feed_configs + all make/model/type tables
  'scraper_vehicles',
  'unmatched_values',
  'articles',
  'manufacturers',
  'vehiscore_responses',
  'saved_searches',
  'saved_vehicles',
  'recent_searches',
  'deals',
  'leads',
  'private_listings',
  'private_listing_photos',
  'reviews',
  'seo_meta_tags',
  'seo_redirects',
  'seo_404_logs',
  'custom_scripts',
  // 'scraper_import_logs',  // Skip - has malformed JSON in some rows
];

async function fetchTableData(
  devPool: Pool,
  tableName: string
): Promise<{ columns: string[]; rows: any[] }> {
  // Get column names from development
  const columnsResult = await devPool.query(
    `SELECT column_name 
     FROM information_schema.columns 
     WHERE table_name = $1 
     ORDER BY ordinal_position`,
    [tableName]
  );

  if (columnsResult.rows.length === 0) {
    return { columns: [], rows: [] };
  }

  const columns = columnsResult.rows.map((r) => r.column_name);
  const columnsList = columns.map((c) => `"${c}"`).join(', ');

  // Fetch all data from development
  const dataResult = await devPool.query(
    `SELECT ${columnsList} FROM "${tableName}"`
  );

  return { columns, rows: dataResult.rows };
}

async function migrateTable(
  devPool: Pool,
  prodPool: Pool,
  tableName: string,
  tableData: { columns: string[]; rows: any[] }
): Promise<number> {
  try {
    console.log(`\n📦 Migrating table: ${tableName}`);

    if (tableData.columns.length === 0) {
      console.log(`   ⚠️  Table ${tableName} not found in dev, skipping`);
      return 0;
    }

    if (tableData.rows.length === 0) {
      console.log(`   ℹ️  No data in ${tableName}`);
      return 0;
    }

    console.log(`   📊 Found ${tableData.rows.length} rows`);

    const { columns, rows } = tableData;
    const columnsList = columns.map((c) => `"${c}"`).join(', ');

    // 4. Insert data into production in batches
    const BATCH_SIZE = 100;
    let inserted = 0;

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);

      const values: any[] = [];
      const placeholders: string[] = [];

      batch.forEach((row, batchIndex) => {
        const rowPlaceholders: string[] = [];
        columns.forEach((col, colIndex) => {
          const paramIndex = batchIndex * columns.length + colIndex + 1;
          rowPlaceholders.push(`$${paramIndex}`);
          values.push(row[col]);
        });
        placeholders.push(`(${rowPlaceholders.join(', ')})`);
      });

      const insertQuery = `
        INSERT INTO "${tableName}" (${columnsList})
        VALUES ${placeholders.join(', ')}
      `;

      await prodPool.query(insertQuery, values);
      inserted += batch.length;
      console.log(`   ✅ Inserted ${inserted}/${rows.length} rows`);
    }

    // 5. Reset sequences if the table has an ID column
    const hasId = columns.includes('id');
    if (hasId) {
      try {
        await prodPool.query(`
          SELECT setval(
            pg_get_serial_sequence('"${tableName}"', 'id'),
            COALESCE((SELECT MAX(id) FROM "${tableName}"), 1),
            true
          )
        `);
        console.log(`   🔄 Reset sequence for ${tableName}`);
      } catch (seqError) {
        // Some tables might not have sequences, that's okay
        console.log(`   ℹ️  No sequence to reset for ${tableName}`);
      }
    }

    return inserted;
  } catch (error) {
    console.error(`\n❌ Error migrating ${tableName}:`, error);
    throw error;
  }
}

async function main() {
  console.log('🚀 Starting data migration from DEV → PROD\n');
  console.log('⚠️  WARNING: This will DELETE all data in production!\n');

  // Create connection pools
  const devPool = new Pool({ connectionString: DEV_DATABASE_URL });
  const prodPool = new Pool({ connectionString: PROD_DATABASE_URL });

  try {
    // Test connections
    console.log('🔌 Testing database connections...');
    await devPool.query('SELECT NOW()');
    console.log('   ✅ Development database connected');
    await prodPool.query('SELECT NOW()');
    console.log('   ✅ Production database connected\n');

    const startTime = Date.now();

    // Step 1: Terminate active connections to production (except ours)
    console.log('\n⚡ Terminating active connections to production database...');
    try {
      const terminateResult = await prodPool.query(`
        SELECT pg_terminate_backend(pid)
        FROM pg_stat_activity
        WHERE datname = current_database()
          AND pid <> pg_backend_pid()
          AND usename = current_user;
      `);
      console.log(`   ✅ Terminated ${terminateResult.rowCount || 0} active connections`);
    } catch (err: any) {
      console.log(`   ⚠️  Could not terminate connections: ${err.message}`);
    }

    // Step 2: Fetch all data from development
    console.log('\n📥 Fetching all data from development...');
    const allData: Map<string, { columns: string[]; rows: any[] }> = new Map();
    for (const table of TABLES) {
      const data = await fetchTableData(devPool, table);
      allData.set(table, data);
      if (data.rows.length > 0) {
        console.log(`   ✅ ${table}: ${data.rows.length} rows`);
      }
    }

    // Step 2: Clear all production tables using TRUNCATE CASCADE
    // This automatically handles foreign key constraints
    console.log('\n🗑️  Clearing all production tables...');
    for (const table of TABLES) {
      try {
        await prodPool.query(`TRUNCATE TABLE "${table}" CASCADE`);
        console.log(`   ✅ Cleared ${table}`);
      } catch (err: any) {
        // Only ignore if table truly doesn't exist (error code 42P01)
        if (err.code === '42P01') {
          console.log(`   ⚠️  ${table} doesn't exist, skipping`);
        } else {
          console.error(`   ❌ Error clearing ${table}:`, err.message);
          throw err;
        }
      }
    }

    // Step 3: Insert all data (in correct order)
    console.log('\n📤 Inserting data into production...');
    let totalRows = 0;
    for (const table of TABLES) {
      const data = allData.get(table)!;
      const rows = await migrateTable(devPool, prodPool, table, data);
      totalRows += rows;
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log('\n' + '='.repeat(50));
    console.log('✅ Migration completed successfully!');
    console.log('='.repeat(50));
    console.log(`📊 Total rows migrated: ${totalRows}`);
    console.log(`⏱️  Duration: ${duration} seconds`);
    console.log('='.repeat(50) + '\n');
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await devPool.end();
    await prodPool.end();
  }
}

main();
