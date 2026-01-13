import { Router, Request, Response } from "express";
import { db } from "../db";
import { users, userVehicleViews, userSearchHistory, vehicles, dealers } from "../../shared/schema";
import { eq, desc, and, gte, sql, inArray } from "drizzle-orm";
import { hasValidImages } from "../routes";
import { sortVehicleImagesSync } from "../image-ordering";

const router = Router();

// ============================================================================
// CRITICAL: IMAGE VALIDATION REQUIREMENT
// ============================================================================
// ALL queries that return vehicles to display in the UI MUST include:
//   hasValidImages()
// 
// This filter ensures:
//   - Vehicles have at least 2 images
//   - Images are not placeholders (placeholder, coming-soon, no-image, etc.)
// 
// NEVER return vehicles without this filter. Placeholder images damage UX.
// See: server/routes.ts for the hasValidImages() implementation.
// ============================================================================

// ===== RECENTLY VIEWED VEHICLES =====

// Track a vehicle view (for logged-in users)
router.post("/api/user-activity/track-view", async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const { vehicleId } = req.body;

    // Check if vehicle exists
    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, vehicleId))
      .limit(1);

    if (!vehicle) {
      return res.status(404).json({ error: "Vehicle not found" });
    }

    // Check if view already exists (to update timestamp)
    const existingView = await db
      .select()
      .from(userVehicleViews)
      .where(
        and(
          eq(userVehicleViews.userId, req.session.userId),
          eq(userVehicleViews.vehicleId, vehicleId)
        )
      )
      .limit(1);

    if (existingView.length > 0) {
      // Update existing view timestamp
      await db
        .update(userVehicleViews)
        .set({ viewedAt: new Date() })
        .where(
          and(
            eq(userVehicleViews.userId, req.session.userId),
            eq(userVehicleViews.vehicleId, vehicleId)
          )
        );
    } else {
      // Insert new view
      await db.insert(userVehicleViews).values({
        userId: req.session.userId,
        vehicleId,
      });
    }

    // Clean up old views (keep last 50)
    const allViews = await db
      .select()
      .from(userVehicleViews)
      .where(eq(userVehicleViews.userId, req.session.userId))
      .orderBy(desc(userVehicleViews.viewedAt));

    if (allViews.length > 50) {
      const viewsToDelete = allViews.slice(50);
      for (const view of viewsToDelete) {
        await db
          .delete(userVehicleViews)
          .where(eq(userVehicleViews.id, view.id));
      }
    }

    // Clean up views older than 90 days
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    
    await db
      .delete(userVehicleViews)
      .where(
        and(
          eq(userVehicleViews.userId, req.session.userId),
          sql`${userVehicleViews.viewedAt} < ${ninetyDaysAgo}`
        )
      );

    res.json({ success: true });
  } catch (error) {
    console.error("Error tracking vehicle view:", error);
    res.status(500).json({ error: "Failed to track vehicle view" });
  }
});

// Get recently viewed vehicles (for logged-in users)
router.get("/api/user-activity/recently-viewed", async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const limit = parseInt(req.query.limit as string) || 20;

    // Get recent views with vehicle and dealer data (only vehicles with valid images)
    const recentViews = await db
      .select({
        id: userVehicleViews.id,
        vehicleId: userVehicleViews.vehicleId,
        viewedAt: userVehicleViews.viewedAt,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        price: vehicles.advertisedPrice,
        mileage: vehicles.mileage,
        imageUrls: vehicles.imageUrls,
        status: vehicles.status,
        condition: vehicles.condition,
        vertical: vehicles.vertical,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        city: dealers.city,
        state: dealers.state,
        dealerLat: dealers.latitude,
        dealerLon: dealers.longitude,
        type: vehicles.type,
        length: vehicles.length,
        sleeps: vehicles.sleeps,
        floorplan: vehicles.floorplan,
      })
      .from(userVehicleViews)
      .innerJoin(vehicles, eq(userVehicleViews.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(
        and(
          eq(userVehicleViews.userId, req.session.userId),
          hasValidImages() // CRITICAL: Only show vehicles with valid images
        )
      )
      .orderBy(desc(userVehicleViews.viewedAt))
      .limit(limit);

    // Format response with sorted images (front exterior first)
    const formattedViews = recentViews.map(view => {
      const sortedImages = sortVehicleImagesSync(view.imageUrls);
      return {
        id: view.vehicleId,
        year: view.year,
        make: view.make,
        model: view.model,
        price: view.price ? Number(view.price) : 0,
        mileage: view.mileage,
        imageUrls: sortedImages,
        imageUrl: sortedImages?.[0] || '',
        city: view.city,
        state: view.state,
        condition: view.condition,
        vertical: view.vertical,
        dealerId: view.dealerId,
        dealerName: view.dealerName,
        dealerLat: view.dealerLat,
        dealerLon: view.dealerLon,
        type: view.type,
        length: view.length,
        sleeps: view.sleeps,
        floorplan: view.floorplan,
        viewedAt: view.viewedAt?.toISOString(),
        status: view.status,
      };
    });

    res.json(formattedViews);
  } catch (error) {
    console.error("Error getting recent views:", error);
    res.status(500).json({ error: "Failed to get recent views" });
  }
});

// Get recently viewed vehicles (for anonymous users via localStorage IDs)
router.get("/api/user-activity/recently-viewed-anonymous/:vehicleIds", async (req: Request, res: Response) => {
  try {
    const { vehicleIds } = req.params;
    
    if (!vehicleIds || vehicleIds === 'NaN') {
      return res.json([]);
    }

    // Split comma-separated IDs and filter out NaN values
    const ids = vehicleIds.split(',')
      .filter(id => id && id !== 'NaN' && !isNaN(Number(id)))
      .map(id => id.trim());

    if (ids.length === 0) {
      return res.json([]);
    }

    // Fetch vehicles by IDs
    const vehiclesData = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        vertical: vehicles.vertical,
        model: vehicles.model,
        price: vehicles.advertisedPrice,
        mileage: vehicles.mileage,
        imageUrls: vehicles.imageUrls,
        city: dealers.city,
        state: dealers.state,
        condition: vehicles.condition,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        dealerLat: dealers.latitude,
        dealerLon: dealers.longitude,
        type: vehicles.type,
        length: vehicles.length,
        sleeps: vehicles.sleeps,
        floorplan: vehicles.floorplan,
      })
      .from(vehicles)
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(
        and(
          inArray(vehicles.id, ids),
          hasValidImages() // CRITICAL: Only show vehicles with valid images
        )
      );

    // Format response with sorted images (front exterior first)
    const formattedVehicles = vehiclesData.map(vehicle => {
      const sortedImages = sortVehicleImagesSync(vehicle.imageUrls);
      return {
        id: vehicle.id,
        year: vehicle.year,
        make: vehicle.make,
        model: vehicle.model,
        price: vehicle.price ? Number(vehicle.price) : 0,
        mileage: vehicle.mileage,
        imageUrls: sortedImages,
        imageUrl: sortedImages?.[0] || '',
        city: vehicle.city,
        state: vehicle.state,
        condition: vehicle.condition,
        vertical: vehicle.vertical,
        dealerId: vehicle.dealerId,
        dealerName: vehicle.dealerName,
        dealerLat: vehicle.dealerLat,
        dealerLon: vehicle.dealerLon,
        type: vehicle.type,
        length: vehicle.length,
        sleeps: vehicle.sleeps,
        floorplan: vehicle.floorplan,
      };
    });

    res.json(formattedVehicles);
  } catch (error) {
    console.error("Error getting anonymous recently viewed:", error);
    res.status(500).json({ error: "Failed to get recently viewed vehicles" });
  }
});

// ===== RECENT SEARCHES =====

// Track a search (for logged-in users)
router.post("/api/user-activity/track-search", async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const { searchCriteria, resultCount } = req.body;

    if (!searchCriteria) {
      return res.status(400).json({ error: "Search criteria required" });
    }

    // Convert to JSON string
    const criteriaString = typeof searchCriteria === 'string'
      ? searchCriteria
      : JSON.stringify(searchCriteria);

    // Insert new search
    await db.insert(userSearchHistory).values({
      userId: req.session.userId,
      searchCriteria: criteriaString,
      resultCount: resultCount || 0,
    });

    // Clean up old searches (keep last 30)
    const allSearches = await db
      .select()
      .from(userSearchHistory)
      .where(eq(userSearchHistory.userId, req.session.userId))
      .orderBy(desc(userSearchHistory.searchedAt));

    if (allSearches.length > 30) {
      const searchesToDelete = allSearches.slice(30);
      for (const search of searchesToDelete) {
        await db
          .delete(userSearchHistory)
          .where(eq(userSearchHistory.id, search.id));
      }
    }

    // Clean up searches older than 90 days
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    
    await db
      .delete(userSearchHistory)
      .where(
        and(
          eq(userSearchHistory.userId, req.session.userId),
          sql`${userSearchHistory.searchedAt} < ${ninetyDaysAgo}`
        )
      );

    res.json({ success: true });
  } catch (error) {
    console.error("Error tracking search:", error);
    res.status(500).json({ error: "Failed to track search" });
  }
});

// Get recent searches (for logged-in users)
router.get("/api/user-activity/recent-searches", async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const limit = parseInt(req.query.limit as string) || 10;

    const recentSearches = await db
      .select()
      .from(userSearchHistory)
      .where(eq(userSearchHistory.userId, req.session.userId))
      .orderBy(desc(userSearchHistory.searchedAt))
      .limit(limit);

    // Parse JSON search criteria
    const formattedSearches = recentSearches.map(search => ({
      id: search.id,
      searchCriteria: JSON.parse(search.searchCriteria),
      resultCount: search.resultCount,
      searchedAt: search.searchedAt?.toISOString(),
    }));

    res.json(formattedSearches);
  } catch (error) {
    console.error("Error getting recent searches:", error);
    res.status(500).json({ error: "Failed to get recent searches" });
  }
});

// ===== WELCOME BACK / LAST LOGIN =====

// Update last login timestamp
router.post("/api/user/update-last-login", async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, req.session.userId));

    res.json({ success: true });
  } catch (error) {
    console.error("Error updating last login:", error);
    res.status(500).json({ error: "Failed to update last login" });
  }
});

// Get user activity summary (welcome back data)
router.get("/api/user-activity/welcome-back", async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    // Get user info with last login
    const [user] = await db
      .select({
        username: users.username,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, req.session.userId))
      .limit(1);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Count recent views
    const viewCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(userVehicleViews)
      .where(eq(userVehicleViews.userId, req.session.userId));

    // Count recent searches
    const searchCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(userSearchHistory)
      .where(eq(userSearchHistory.userId, req.session.userId));

    res.json({
      username: user.username,
      lastLoginAt: user.lastLoginAt?.toISOString(),
      createdAt: user.createdAt?.toISOString(),
      recentViewsCount: Number(viewCount[0]?.count || 0),
      recentSearchesCount: Number(searchCount[0]?.count || 0),
    });
  } catch (error) {
    console.error("Error getting activity summary:", error);
    res.status(500).json({ error: "Failed to get activity summary" });
  }
});

// Clear all user activity data
router.delete("/api/user/clear-activity", async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    // Delete all views
    await db
      .delete(userVehicleViews)
      .where(eq(userVehicleViews.userId, req.session.userId));

    // Delete all searches
    await db
      .delete(userSearchHistory)
      .where(eq(userSearchHistory.userId, req.session.userId));

    res.json({ success: true });
  } catch (error) {
    console.error("Error clearing activity:", error);
    res.status(500).json({ error: "Failed to clear activity" });
  }
});

export default router;
