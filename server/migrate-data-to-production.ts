/**
 * Data Migration Script: Development → Production
 * 
 * This script copies all data from your development database to production.
 * Run this AFTER you've published your app and production database is created.
 * 
 * Usage:
 *   PRODUCTION_DATABASE_URL="your-prod-url" tsx server/migrate-data-to-production.ts
 */

import pkg from 'pg';
const { Client } = pkg;

// Get database URLs
const DEV_DATABASE_URL = process.env.DATABASE_URL;
const PROD_DATABASE_URL = process.env.PRODUCTION_DATABASE_URL;

if (!DEV_DATABASE_URL) {
  console.error('❌ DATABASE_URL (development) not found!');
  process.exit(1);
}

if (!PROD_DATABASE_URL) {
  console.error('❌ PRODUCTION_DATABASE_URL not found!');
  console.error('');
  console.error('Usage:');
  console.error('  PRODUCTION_DATABASE_URL="postgresql://..." npm run migrate-to-prod');
  console.error('');
  console.error('Get your production database URL from:');
  console.error('  Database Tool → Production Database → Commands → Environment Variables');
  process.exit(1);
}

// Tables to migrate in order (respecting foreign key dependencies)
const TABLES_IN_ORDER = [
  // Core reference data first
  'dealers',
  'manufacturers',
  'attribute_definitions',
  'feed_configs',
  
  // RV reference data (in dependency order)
  'rv_types',
  'rv_makes',
  'rv_models',
  'rv_floorplans',
  
  // Aliases for RV data
  'rv_type_aliases',
  'rv_make_aliases',
  'rv_model_aliases',
  'rv_floorplan_aliases',
  
  // Boat reference data (MUST be before vehicles!)
  'boat_types',
  'boat_makes',
  'boat_models',
  
  // Boat aliases
  'boat_type_aliases',
  'boat_make_aliases',
  'boat_model_aliases',
  
  // Cycle reference data (MUST be before vehicles!)
  'cycle_types',
  'cycle_makes',
  'cycle_models',
  
  // Cycle aliases
  'cycle_type_aliases',
  'cycle_make_aliases',
  'cycle_model_aliases',
  
  // ATV reference data (MUST be before vehicles!)
  'atv_types',
  'atv_makes',
  'atv_models',
  
  // ATV aliases
  'atv_type_aliases',
  'atv_make_aliases',
  'atv_model_aliases',
  
  // Auto reference data (MUST be before vehicles!)
  'auto_types',
  'auto_makes',
  'auto_models',
  
  // Auto aliases
  'auto_type_aliases',
  'auto_make_aliases',
  'auto_model_aliases',
  
  // Snowmobile reference data (MUST be before vehicles!)
  'snowmobile_types',
  'snowmobile_makes',
  'snowmobile_models',
  
  // Snowmobile aliases
  'snowmobile_type_aliases',
  'snowmobile_make_aliases',
  'snowmobile_model_aliases',
  
  // Now we can safely migrate vehicles (depends on ALL vertical lookup tables and dealers)
  'vehicles',
  'vehicle_extended_attributes',
  
  // Users (depends on dealers for dealer_id FK)
  'users',
  
  // User-related data (depends on users and vehicles)
  'saved_searches',
  'saved_vehicles',
  'user_activity',
  'recent_searches',
  'user_vehicle_views',
  'user_search_history',
  'viewing_history',
  
  // Other features
  'vehiscore_results',
  'vehiscore_saved_results',
  'vehiscore_vehicles',
  'vehiscore_quiz_sessions',
  'vehiscore_saved_vehiscores',
  'vehiscore_vehicle_interactions',
  'articles',
  'private_listings',
  'private_listing_inquiries',
  'deal_submissions',
  'dealer_registrations',
  'dealer_registration_requests',
  'contact_submissions',
  'contact_unlocks',
  'leads',
  
  // Ad system
  'ad_zones',
  'line_items',
  'creatives',
  'ad_metrics_daily',
  
  // Import and mapping
  'import_jobs',
  'column_mappings',
  'mapping_dictionary',
  'unmatched_values',
  
  // Settings and misc
  'similarity_settings',
  'site_settings',
  'ip_zipcode_mapping',
  'user_sessions',
];

async function migrateData() {
  const devClient = new Client({ connectionString: DEV_DATABASE_URL });
  const prodClient = new Client({ connectionString: PROD_DATABASE_URL });

  try {
    console.log('🔌 Connecting to databases...');
    await devClient.connect();
    await prodClient.connect();
    console.log('✅ Connected to both databases\n');

    // Get list of actual tables in dev database
    const tablesResult = await devClient.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);
    
    const actualTables = tablesResult.rows.map(row => row.table_name);
    console.log(`📋 Found ${actualTables.length} tables in development database\n`);

    // Filter to only tables that exist
    const tablesToMigrate = TABLES_IN_ORDER.filter(table => actualTables.includes(table));
    const otherTables = actualTables.filter(table => !TABLES_IN_ORDER.includes(table));

    // Add other tables at the end
    const allTables = [...tablesToMigrate, ...otherTables];

    let totalRowsMigrated = 0;

    for (const tableName of allTables) {
      try {
        // Count rows in dev
        const countResult = await devClient.query(`SELECT COUNT(*) FROM "${tableName}"`);
        const rowCount = parseInt(countResult.rows[0].count);

        if (rowCount === 0) {
          console.log(`⏭️  ${tableName}: No data to migrate`);
          continue;
        }

        console.log(`📦 Migrating ${tableName} (${rowCount} rows)...`);

        // Get all data from dev
        const dataResult = await devClient.query(`SELECT * FROM "${tableName}"`);
        const rows = dataResult.rows;

        if (rows.length === 0) {
          console.log(`   ✅ Done (0 rows)\n`);
          continue;
        }

        // Get column names
        const columns = Object.keys(rows[0]);

        // Clear existing data in production (if any)
        await prodClient.query(`TRUNCATE TABLE "${tableName}" CASCADE`);

        // Insert data in batches
        const BATCH_SIZE = 100;
        let inserted = 0;

        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
          const batch = rows.slice(i, i + BATCH_SIZE);
          
          // Build values for batch insert
          const values: any[] = [];
          const placeholders: string[] = [];
          
          batch.forEach((row, rowIndex) => {
            const rowPlaceholders: string[] = [];
            columns.forEach((col, colIndex) => {
              const paramIndex = values.length + 1;
              rowPlaceholders.push(`$${paramIndex}`);
              values.push(row[col]);
            });
            placeholders.push(`(${rowPlaceholders.join(', ')})`);
          });

          const insertQuery = `
            INSERT INTO "${tableName}" (${columns.map(c => `"${c}"`).join(', ')})
            VALUES ${placeholders.join(', ')}
          `;

          await prodClient.query(insertQuery, values);
          inserted += batch.length;
          
          if (rows.length > BATCH_SIZE) {
            process.stdout.write(`\r   Inserted ${inserted}/${rows.length} rows...`);
          }
        }

        if (rows.length > BATCH_SIZE) {
          process.stdout.write('\n');
        }

        // Reset sequence for serial columns
        const sequenceResult = await devClient.query(`
          SELECT column_name, column_default
          FROM information_schema.columns
          WHERE table_name = $1
          AND column_default LIKE 'nextval%'
        `, [tableName]);

        for (const seq of sequenceResult.rows) {
          const maxResult = await prodClient.query(`SELECT MAX("${seq.column_name}") FROM "${tableName}"`);
          const maxValue = maxResult.rows[0].max || 0;
          
          // Extract sequence name from column_default
          const seqMatch = seq.column_default.match(/nextval\('([^']+)'/);
          if (seqMatch) {
            const sequenceName = seqMatch[1];
            await prodClient.query(`SELECT setval('${sequenceName}', $1)`, [maxValue]);
          }
        }

        console.log(`   ✅ Done (${inserted} rows migrated)\n`);
        totalRowsMigrated += inserted;

      } catch (error: any) {
        console.error(`   ❌ Error migrating ${tableName}:`, error.message);
        console.error(`   Skipping this table...\n`);
      }
    }

    console.log('\n🎉 Migration Complete!');
    console.log(`📊 Total rows migrated: ${totalRowsMigrated}`);
    console.log('\n⚠️  Important: Test your production app thoroughly before going live!');

  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    throw error;
  } finally {
    await devClient.end();
    await prodClient.end();
    console.log('\n🔌 Disconnected from databases');
  }
}

// Run migration
migrateData()
  .then(() => {
    console.log('\n✅ All done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
