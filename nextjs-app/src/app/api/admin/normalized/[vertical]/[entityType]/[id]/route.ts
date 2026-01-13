import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { 
  rvTypes, rvTypeAliases,
  rvMakes, rvMakeAliases,
  rvModels, rvModelAliases,
  rvFloorplans, rvFloorplanAliases,
  boatTypes, boatTypeAliases,
  boatMakes, boatMakeAliases,
  boatModels, boatModelAliases,
  cycleTypes, cycleTypeAliases,
  cycleMakes, cycleMakeAliases,
  cycleModels, cycleModelAliases,
  atvTypes, atvTypeAliases,
  atvMakes, atvMakeAliases,
  atvModels, atvModelAliases,
  snowmobileTypes, snowmobileTypeAliases,
  snowmobileMakes, snowmobileMakeAliases,
  snowmobileModels, snowmobileModelAliases,
  autoTypes, autoTypeAliases,
  autoMakes, autoMakeAliases,
  autoModels, autoModelAliases
} from "@/lib/db/schema";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ vertical: string; entityType: string; id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { vertical, entityType, id } = await params;
    
    let deleted = false;
    let entityName = "";

    if (vertical === "rv") {
      if (entityType === "type") {
        const existing = await db.select().from(rvTypes).where(eq(rvTypes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(rvTypeAliases).where(eq(rvTypeAliases.rvTypeId, id));
          await db.delete(rvTypes).where(eq(rvTypes.id, id));
          deleted = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(rvMakes).where(eq(rvMakes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(rvMakeAliases).where(eq(rvMakeAliases.rvMakeId, id));
          await db.delete(rvMakes).where(eq(rvMakes.id, id));
          deleted = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(rvModels).where(eq(rvModels.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(rvModelAliases).where(eq(rvModelAliases.rvModelId, id));
          await db.delete(rvModels).where(eq(rvModels.id, id));
          deleted = true;
        }
      } else if (entityType === "floorplan") {
        const existing = await db.select().from(rvFloorplans).where(eq(rvFloorplans.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(rvFloorplanAliases).where(eq(rvFloorplanAliases.rvFloorplanId, id));
          await db.delete(rvFloorplans).where(eq(rvFloorplans.id, id));
          deleted = true;
        }
      }
    } else if (vertical === "boat") {
      if (entityType === "type") {
        const existing = await db.select().from(boatTypes).where(eq(boatTypes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(boatTypeAliases).where(eq(boatTypeAliases.boatTypeId, id));
          await db.delete(boatTypes).where(eq(boatTypes.id, id));
          deleted = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(boatMakes).where(eq(boatMakes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(boatMakeAliases).where(eq(boatMakeAliases.boatMakeId, id));
          await db.delete(boatMakes).where(eq(boatMakes.id, id));
          deleted = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(boatModels).where(eq(boatModels.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(boatModelAliases).where(eq(boatModelAliases.boatModelId, id));
          await db.delete(boatModels).where(eq(boatModels.id, id));
          deleted = true;
        }
      }
    } else if (vertical === "cycle") {
      if (entityType === "type") {
        const existing = await db.select().from(cycleTypes).where(eq(cycleTypes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(cycleTypeAliases).where(eq(cycleTypeAliases.cycleTypeId, id));
          await db.delete(cycleTypes).where(eq(cycleTypes.id, id));
          deleted = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(cycleMakes).where(eq(cycleMakes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(cycleMakeAliases).where(eq(cycleMakeAliases.cycleMakeId, id));
          await db.delete(cycleMakes).where(eq(cycleMakes.id, id));
          deleted = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(cycleModels).where(eq(cycleModels.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(cycleModelAliases).where(eq(cycleModelAliases.cycleModelId, id));
          await db.delete(cycleModels).where(eq(cycleModels.id, id));
          deleted = true;
        }
      }
    } else if (vertical === "atv") {
      if (entityType === "type") {
        const existing = await db.select().from(atvTypes).where(eq(atvTypes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(atvTypeAliases).where(eq(atvTypeAliases.atvTypeId, id));
          await db.delete(atvTypes).where(eq(atvTypes.id, id));
          deleted = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(atvMakes).where(eq(atvMakes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(atvMakeAliases).where(eq(atvMakeAliases.atvMakeId, id));
          await db.delete(atvMakes).where(eq(atvMakes.id, id));
          deleted = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(atvModels).where(eq(atvModels.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(atvModelAliases).where(eq(atvModelAliases.atvModelId, id));
          await db.delete(atvModels).where(eq(atvModels.id, id));
          deleted = true;
        }
      }
    } else if (vertical === "snowmobile") {
      if (entityType === "type") {
        const existing = await db.select().from(snowmobileTypes).where(eq(snowmobileTypes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(snowmobileTypeAliases).where(eq(snowmobileTypeAliases.snowmobileTypeId, id));
          await db.delete(snowmobileTypes).where(eq(snowmobileTypes.id, id));
          deleted = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(snowmobileMakes).where(eq(snowmobileMakes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(snowmobileMakeAliases).where(eq(snowmobileMakeAliases.snowmobileMakeId, id));
          await db.delete(snowmobileMakes).where(eq(snowmobileMakes.id, id));
          deleted = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(snowmobileModels).where(eq(snowmobileModels.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(snowmobileModelAliases).where(eq(snowmobileModelAliases.snowmobileModelId, id));
          await db.delete(snowmobileModels).where(eq(snowmobileModels.id, id));
          deleted = true;
        }
      }
    } else if (vertical === "auto") {
      if (entityType === "type") {
        const existing = await db.select().from(autoTypes).where(eq(autoTypes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(autoTypeAliases).where(eq(autoTypeAliases.autoTypeId, id));
          await db.delete(autoTypes).where(eq(autoTypes.id, id));
          deleted = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(autoMakes).where(eq(autoMakes.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(autoMakeAliases).where(eq(autoMakeAliases.autoMakeId, id));
          await db.delete(autoMakes).where(eq(autoMakes.id, id));
          deleted = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(autoModels).where(eq(autoModels.id, id)).limit(1);
        if (existing.length > 0) {
          entityName = existing[0].displayName;
          await db.delete(autoModelAliases).where(eq(autoModelAliases.autoModelId, id));
          await db.delete(autoModels).where(eq(autoModels.id, id));
          deleted = true;
        }
      }
    }

    if (deleted) {
      return NextResponse.json({ 
        success: true, 
        message: `Deleted "${entityName}" and all associated aliases` 
      });
    } else {
      return NextResponse.json({ 
        error: `${entityType} not found` 
      }, { status: 404 });
    }
  } catch (error) {
    console.error("Delete normalized entity error:", error);
    return NextResponse.json({ 
      error: "Failed to delete entity" 
    }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ vertical: string; entityType: string; id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { vertical, entityType, id } = await params;
    const body = await request.json();
    const { displayName } = body;

    if (!displayName) {
      return NextResponse.json({ error: "displayName is required" }, { status: 400 });
    }

    let updated = false;
    let oldName = "";

    if (vertical === "rv") {
      if (entityType === "type") {
        const existing = await db.select().from(rvTypes).where(eq(rvTypes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(rvTypes).set({ displayName }).where(eq(rvTypes.id, id));
          updated = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(rvMakes).where(eq(rvMakes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(rvMakes).set({ displayName }).where(eq(rvMakes.id, id));
          updated = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(rvModels).where(eq(rvModels.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(rvModels).set({ displayName }).where(eq(rvModels.id, id));
          updated = true;
        }
      } else if (entityType === "floorplan") {
        const existing = await db.select().from(rvFloorplans).where(eq(rvFloorplans.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(rvFloorplans).set({ displayName }).where(eq(rvFloorplans.id, id));
          updated = true;
        }
      }
    } else if (vertical === "boat") {
      if (entityType === "type") {
        const existing = await db.select().from(boatTypes).where(eq(boatTypes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(boatTypes).set({ displayName }).where(eq(boatTypes.id, id));
          updated = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(boatMakes).where(eq(boatMakes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(boatMakes).set({ displayName }).where(eq(boatMakes.id, id));
          updated = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(boatModels).where(eq(boatModels.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(boatModels).set({ displayName }).where(eq(boatModels.id, id));
          updated = true;
        }
      }
    } else if (vertical === "cycle") {
      if (entityType === "type") {
        const existing = await db.select().from(cycleTypes).where(eq(cycleTypes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(cycleTypes).set({ displayName }).where(eq(cycleTypes.id, id));
          updated = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(cycleMakes).where(eq(cycleMakes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(cycleMakes).set({ displayName }).where(eq(cycleMakes.id, id));
          updated = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(cycleModels).where(eq(cycleModels.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(cycleModels).set({ displayName }).where(eq(cycleModels.id, id));
          updated = true;
        }
      }
    } else if (vertical === "atv") {
      if (entityType === "type") {
        const existing = await db.select().from(atvTypes).where(eq(atvTypes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(atvTypes).set({ displayName }).where(eq(atvTypes.id, id));
          updated = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(atvMakes).where(eq(atvMakes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(atvMakes).set({ displayName }).where(eq(atvMakes.id, id));
          updated = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(atvModels).where(eq(atvModels.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(atvModels).set({ displayName }).where(eq(atvModels.id, id));
          updated = true;
        }
      }
    } else if (vertical === "snowmobile") {
      if (entityType === "type") {
        const existing = await db.select().from(snowmobileTypes).where(eq(snowmobileTypes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(snowmobileTypes).set({ displayName }).where(eq(snowmobileTypes.id, id));
          updated = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(snowmobileMakes).where(eq(snowmobileMakes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(snowmobileMakes).set({ displayName }).where(eq(snowmobileMakes.id, id));
          updated = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(snowmobileModels).where(eq(snowmobileModels.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(snowmobileModels).set({ displayName }).where(eq(snowmobileModels.id, id));
          updated = true;
        }
      }
    } else if (vertical === "auto") {
      if (entityType === "type") {
        const existing = await db.select().from(autoTypes).where(eq(autoTypes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(autoTypes).set({ displayName }).where(eq(autoTypes.id, id));
          updated = true;
        }
      } else if (entityType === "make") {
        const existing = await db.select().from(autoMakes).where(eq(autoMakes.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(autoMakes).set({ displayName }).where(eq(autoMakes.id, id));
          updated = true;
        }
      } else if (entityType === "model") {
        const existing = await db.select().from(autoModels).where(eq(autoModels.id, id)).limit(1);
        if (existing.length > 0) {
          oldName = existing[0].displayName;
          await db.update(autoModels).set({ displayName }).where(eq(autoModels.id, id));
          updated = true;
        }
      }
    }

    if (updated) {
      return NextResponse.json({ 
        success: true, 
        message: `Updated "${oldName}" to "${displayName}"` 
      });
    } else {
      return NextResponse.json({ 
        error: `${entityType} not found` 
      }, { status: 404 });
    }
  } catch (error) {
    console.error("Update normalized entity error:", error);
    return NextResponse.json({ 
      error: "Failed to update entity" 
    }, { status: 500 });
  }
}
