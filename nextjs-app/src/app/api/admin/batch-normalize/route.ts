import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { 
  vehicles,
  rvTypeAliases, rvMakeAliases, rvModelAliases, rvFloorplanAliases,
  boatTypeAliases, boatMakeAliases, boatModelAliases,
  cycleTypeAliases, cycleMakeAliases, cycleModelAliases,
  atvTypeAliases, atvMakeAliases, atvModelAliases,
  autoTypeAliases, autoMakeAliases, autoModelAliases,
  snowmobileTypeAliases, snowmobileMakeAliases, snowmobileModelAliases
} from "@/lib/db/schema";
import { eq, sql, and, isNull } from "drizzle-orm";

// Get alias table for a vertical and field type
function getAliasConfig(vertical: string, field: 'type' | 'make' | 'model' | 'floorplan') {
  const configs: Record<string, Record<string, { table: any; idColumn: string; vehicleColumn: string }>> = {
    rv: { 
      type: { table: rvTypeAliases, idColumn: 'rv_type_id', vehicleColumn: 'rvTypeId' },
      make: { table: rvMakeAliases, idColumn: 'rv_make_id', vehicleColumn: 'rvMakeId' },
      model: { table: rvModelAliases, idColumn: 'rv_model_id', vehicleColumn: 'rvModelId' },
      floorplan: { table: rvFloorplanAliases, idColumn: 'rv_floorplan_id', vehicleColumn: 'rvFloorplanId' },
    },
    boat: { 
      type: { table: boatTypeAliases, idColumn: 'boat_type_id', vehicleColumn: 'boatTypeId' },
      make: { table: boatMakeAliases, idColumn: 'boat_make_id', vehicleColumn: 'boatMakeId' },
      model: { table: boatModelAliases, idColumn: 'boat_model_id', vehicleColumn: 'boatModelId' },
    },
    cycle: { 
      type: { table: cycleTypeAliases, idColumn: 'cycle_type_id', vehicleColumn: 'cycleTypeId' },
      make: { table: cycleMakeAliases, idColumn: 'cycle_make_id', vehicleColumn: 'cycleMakeId' },
      model: { table: cycleModelAliases, idColumn: 'cycle_model_id', vehicleColumn: 'cycleModelId' },
    },
    atv: { 
      type: { table: atvTypeAliases, idColumn: 'atv_type_id', vehicleColumn: 'atvTypeId' },
      make: { table: atvMakeAliases, idColumn: 'atv_make_id', vehicleColumn: 'atvMakeId' },
      model: { table: atvModelAliases, idColumn: 'atv_model_id', vehicleColumn: 'atvModelId' },
    },
    auto: { 
      type: { table: autoTypeAliases, idColumn: 'auto_type_id', vehicleColumn: 'autoTypeId' },
      make: { table: autoMakeAliases, idColumn: 'auto_make_id', vehicleColumn: 'autoMakeId' },
      model: { table: autoModelAliases, idColumn: 'auto_model_id', vehicleColumn: 'autoModelId' },
    },
    snowmobile: { 
      type: { table: snowmobileTypeAliases, idColumn: 'snowmobile_type_id', vehicleColumn: 'snowmobileTypeId' },
      make: { table: snowmobileMakeAliases, idColumn: 'snowmobile_make_id', vehicleColumn: 'snowmobileMakeId' },
      model: { table: snowmobileModelAliases, idColumn: 'snowmobile_model_id', vehicleColumn: 'snowmobileModelId' },
    },
  };
  return configs[vertical.toLowerCase()]?.[field];
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical, field, limit = 1000 } = body;

    if (!vertical || !field) {
      return NextResponse.json({ error: "vertical and field are required" }, { status: 400 });
    }

    const config = getAliasConfig(vertical, field);
    if (!config) {
      return NextResponse.json({ error: `Invalid vertical or field: ${vertical}/${field}` }, { status: 400 });
    }

    // Load all aliases for this vertical/field into a map
    const aliasIdField = field === 'type' ? `${vertical.toLowerCase()}TypeId` :
                         field === 'make' ? `${vertical.toLowerCase()}MakeId` :
                         field === 'model' ? `${vertical.toLowerCase()}ModelId` :
                         `${vertical.toLowerCase()}FloorplanId`;
    
    const aliases = await db
      .select({
        aliasText: config.table.aliasText,
        normalizedId: config.table[aliasIdField]
      })
      .from(config.table);

    const aliasMap = new Map<string, string>();
    for (const alias of aliases) {
      if (alias.aliasText && alias.normalizedId) {
        aliasMap.set(alias.aliasText.toLowerCase().trim(), alias.normalizedId);
      }
    }

    if (aliasMap.size === 0) {
      return NextResponse.json({ 
        message: "No aliases found", 
        updated: 0,
        aliasCount: 0
      });
    }

    // Get vehicles that need normalization for this field
    const fieldColumn = field === 'type' ? vehicles.type :
                        field === 'make' ? vehicles.make :
                        field === 'model' ? vehicles.model :
                        field === 'floorplan' ? vehicles.floorplan :
                        null;
    
    const idColumn = config.vehicleColumn === 'rvTypeId' ? vehicles.rvTypeId :
                     config.vehicleColumn === 'rvMakeId' ? vehicles.rvMakeId :
                     config.vehicleColumn === 'rvModelId' ? vehicles.rvModelId :
                     config.vehicleColumn === 'rvFloorplanId' ? vehicles.rvFloorplanId :
                     config.vehicleColumn === 'boatTypeId' ? vehicles.boatTypeId :
                     config.vehicleColumn === 'boatMakeId' ? vehicles.boatMakeId :
                     config.vehicleColumn === 'boatModelId' ? vehicles.boatModelId :
                     config.vehicleColumn === 'cycleTypeId' ? vehicles.cycleTypeId :
                     config.vehicleColumn === 'cycleMakeId' ? vehicles.cycleMakeId :
                     config.vehicleColumn === 'cycleModelId' ? vehicles.cycleModelId :
                     config.vehicleColumn === 'atvTypeId' ? vehicles.atvTypeId :
                     config.vehicleColumn === 'atvMakeId' ? vehicles.atvMakeId :
                     config.vehicleColumn === 'atvModelId' ? vehicles.atvModelId :
                     config.vehicleColumn === 'autoTypeId' ? vehicles.autoTypeId :
                     config.vehicleColumn === 'autoMakeId' ? vehicles.autoMakeId :
                     config.vehicleColumn === 'autoModelId' ? vehicles.autoModelId :
                     config.vehicleColumn === 'snowmobileTypeId' ? vehicles.snowmobileTypeId :
                     config.vehicleColumn === 'snowmobileMakeId' ? vehicles.snowmobileMakeId :
                     config.vehicleColumn === 'snowmobileModelId' ? vehicles.snowmobileModelId :
                     null;

    if (!fieldColumn || !idColumn) {
      return NextResponse.json({ error: "Invalid field configuration" }, { status: 400 });
    }

    // Get unnormalized vehicles in batches
    const unnormalizedVehicles = await db
      .select({ id: vehicles.id, fieldValue: fieldColumn })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`${fieldColumn} IS NOT NULL`,
        sql`${fieldColumn} != ''`,
        isNull(idColumn)
      ))
      .limit(limit);

    const updatePromises = unnormalizedVehicles.map(async (vehicle) => {
      const fieldValue = vehicle.fieldValue as string;
      const normalizedId = aliasMap.get(fieldValue.toLowerCase().trim());
      
      if (normalizedId) {
        await db
          .update(vehicles)
          .set({ [config.vehicleColumn]: normalizedId })
          .where(eq(vehicles.id, vehicle.id));
        return { updated: true };
      }
      return { updated: false };
    });
    
    const results = await Promise.all(updatePromises);
    const updated = results.filter(r => r.updated).length;
    const notFound = results.filter(r => !r.updated).length;

    return NextResponse.json({
      message: `Batch normalization complete for ${vertical} ${field}`,
      aliasCount: aliasMap.size,
      processed: unnormalizedVehicles.length,
      updated,
      notFound,
      remaining: unnormalizedVehicles.length === limit ? "more available" : "done"
    });

  } catch (error) {
    console.error("Batch normalization error:", error);
    return NextResponse.json({ error: "Failed to run batch normalization" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Return status of what needs normalization
  try {
    const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
    
    const statusPromises = verticals.map(async (vertical) => {
      const typeIdCol = `${vertical}_type_id`;
      const makeIdCol = `${vertical}_make_id`;
      const modelIdCol = `${vertical}_model_id`;
      
      const result = await db.execute(sql`
        SELECT 
          COUNT(*) FILTER (WHERE type IS NOT NULL AND type != '' AND ${sql.raw(typeIdCol)} IS NULL) as unnormalized_types,
          COUNT(*) FILTER (WHERE make IS NOT NULL AND make != '' AND ${sql.raw(makeIdCol)} IS NULL) as unnormalized_makes,
          COUNT(*) FILTER (WHERE model IS NOT NULL AND model != '' AND ${sql.raw(modelIdCol)} IS NULL) as unnormalized_models
        FROM vehicles
        WHERE LOWER(vertical) = LOWER(${vertical})
      `);

      const row = (result.rows?.[0] || {}) as any;
      return {
        vertical,
        data: {
          unnormalizedTypes: Number(row.unnormalized_types) || 0,
          unnormalizedMakes: Number(row.unnormalized_makes) || 0,
          unnormalizedModels: Number(row.unnormalized_models) || 0,
        }
      };
    });
    
    const results = await Promise.all(statusPromises);
    const status = Object.fromEntries(results.map(r => [r.vertical, r.data]));

    return NextResponse.json(status);
  } catch (error) {
    console.error("Batch normalization status error:", error);
    return NextResponse.json({ error: "Failed to get normalization status" }, { status: 500 });
  }
}
