import { Request, Response, Router } from "express";
import { storage } from "../storage";
import { insertCollectionBoxSchema } from "@shared/schema";
import { db } from "../db";
import { vehicles } from "@shared/schema";
import { and, eq, gte, lte, sql, inArray } from "drizzle-orm";
import { sortVehicleImagesSync } from "../image-ordering";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const { zone, active } = req.query;
    
    if (zone) {
      const boxes = active === "true" 
        ? await storage.getActiveCollectionBoxesByZone(zone as string)
        : (await storage.getAllCollectionBoxes()).filter(b => b.displayZone === zone);
      return res.json(boxes);
    }
    
    const boxes = await storage.getAllCollectionBoxes();
    res.json(boxes);
  } catch (error) {
    console.error("Error fetching collection boxes:", error);
    res.status(500).json({ error: "Failed to fetch collection boxes" });
  }
});

router.get("/zone/:zone", async (req: Request, res: Response) => {
  try {
    const { zone } = req.params;
    const boxes = await storage.getActiveCollectionBoxesByZone(zone);
    res.json(boxes);
  } catch (error) {
    console.error("Error fetching collection boxes by zone:", error);
    res.status(500).json({ error: "Failed to fetch collection boxes" });
  }
});

router.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const box = await storage.getCollectionBox(id);
    if (!box) {
      return res.status(404).json({ error: "Collection box not found" });
    }
    res.json(box);
  } catch (error) {
    console.error("Error fetching collection box:", error);
    res.status(500).json({ error: "Failed to fetch collection box" });
  }
});

router.get("/:id/vehicles", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { limit = "8" } = req.query;
    
    const box = await storage.getCollectionBox(id);
    if (!box) {
      return res.status(404).json({ error: "Collection box not found" });
    }
    
    const conditions: any[] = [
      eq(vehicles.status, "In Stock"),
      eq(vehicles.isActive, true),
      sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`,
      sql`NOT EXISTS (
        SELECT 1 FROM unnest(${vehicles.imageUrls}) as url
        WHERE url ILIKE '%placeholder%' OR url ILIKE '%coming-soon%' OR url ILIKE '%no-image%' OR url ILIKE '%via.placeholder.com%'
      )`,
    ];
    
    if (box.vertical) {
      conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${box.vertical})`);
    }
    
    const filterCriteria = box.filterCriteria as any;
    if (filterCriteria) {
      if (filterCriteria.minPrice) {
        conditions.push(gte(vehicles.advertisedPrice, filterCriteria.minPrice));
      }
      if (filterCriteria.maxPrice) {
        conditions.push(lte(vehicles.advertisedPrice, filterCriteria.maxPrice));
      }
      if (filterCriteria.types?.length) {
        conditions.push(inArray(vehicles.type, filterCriteria.types));
      }
      if (filterCriteria.makes?.length) {
        conditions.push(inArray(vehicles.make, filterCriteria.makes));
      }
      if (filterCriteria.conditions?.length) {
        conditions.push(inArray(vehicles.condition, filterCriteria.conditions));
      }
    }
    
    const results = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        mileage: vehicles.mileage,
        length: vehicles.length,
        floorplan: vehicles.floorplan,
        description: vehicles.description,
        location: vehicles.location,
        dealerId: vehicles.dealerId,
        imageUrls: vehicles.imageUrls,
        vertical: vehicles.vertical,
        type: vehicles.type,
        condition: vehicles.condition,
        status: vehicles.status,
        featured: vehicles.featured,
      })
      .from(vehicles)
      .where(and(...conditions))
      .orderBy(sql`RANDOM()`)
      .limit(parseInt(limit as string));
    
    // Sort images to prioritize front exterior shots, then format
    const formattedResults = results.map(v => {
      const sortedImages = sortVehicleImagesSync(v.imageUrls);
      return {
        ...v,
        imageUrls: sortedImages,
        imageUrl: sortedImages?.[0] || "",
        dealer: "",
        dealerPhone: "",
        city: v.location?.split(",")[0]?.trim() || "",
        state: v.location?.split(",")[1]?.trim() || "",
      };
    });
    
    res.json(formattedResults);
  } catch (error) {
    console.error("Error fetching collection box vehicles:", error);
    res.status(500).json({ error: "Failed to fetch vehicles" });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const parsed = insertCollectionBoxSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request body", details: parsed.error.errors });
    }
    const box = await storage.createCollectionBox(parsed.data);
    res.status(201).json(box);
  } catch (error) {
    console.error("Error creating collection box:", error);
    res.status(500).json({ error: "Failed to create collection box" });
  }
});

router.patch("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await storage.getCollectionBox(id);
    if (!existing) {
      return res.status(404).json({ error: "Collection box not found" });
    }
    const box = await storage.updateCollectionBox(id, req.body);
    res.json(box);
  } catch (error) {
    console.error("Error updating collection box:", error);
    res.status(500).json({ error: "Failed to update collection box" });
  }
});

router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await storage.getCollectionBox(id);
    if (!existing) {
      return res.status(404).json({ error: "Collection box not found" });
    }
    await storage.deleteCollectionBox(id);
    res.status(204).send();
  } catch (error) {
    console.error("Error deleting collection box:", error);
    res.status(500).json({ error: "Failed to delete collection box" });
  }
});

export default router;
