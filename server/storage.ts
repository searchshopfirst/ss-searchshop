import { 
  users, 
  dealers,
  vehicles,
  leads,
  feedConfigs,
  columnMappings,
  mappingDictionary,
  importJobs,
  articles,
  adZones,
  lineItems,
  creatives,
  adMetricsDaily,
  contactUnlocks,
  attributeDefinitions,
  vehicleExtendedAttributes,
  savedVehicles,
  savedSearches,
  viewingHistory,
  ipZipcodeMapping,
  rvFloorplans,
  rvTypes,
  rvMakes,
  rvModels,
  rvTypeAliases,
  rvMakeAliases,
  boatTypes,
  boatMakes,
  boatModels,
  autoTypes,
  autoMakes,
  autoModels,
  cycleTypes,
  cycleMakes,
  cycleModels,
  atvTypes,
  atvMakes,
  atvModels,
  snowmobileTypes,
  snowmobileMakes,
  snowmobileModels,
  manufacturers,
  type User, 
  type InsertUser,
  type SelectUser,
  type Dealer,
  type InsertDealer,
  type Vehicle,
  type InsertVehicle,
  type Lead,
  type InsertLead,
  type FeedConfig,
  type InsertFeedConfig,
  type ColumnMapping,
  type InsertColumnMapping,
  type MappingDictionary,
  type InsertMappingDictionary,
  type ImportJob,
  type InsertImportJob,
  type Article,
  type InsertArticle,
  type AdZone,
  type InsertAdZone,
  type LineItem,
  type InsertLineItem,
  type Creative,
  type InsertCreative,
  type AdMetricsDaily,
  type InsertAdMetricsDaily,
  type ContactUnlock,
  type InsertContactUnlock,
  type AttributeDefinition,
  type InsertAttributeDefinition,
  type VehicleExtendedAttribute,
  type InsertVehicleExtendedAttribute,
  type SavedVehicle,
  type InsertSavedVehicle,
  type SavedSearch,
  type InsertSavedSearch,
  type ViewingHistory,
  type InsertViewingHistory,
  type Manufacturer,
  type InsertManufacturer,
  type VehiclePriceHistory,
  type InsertVehiclePriceHistory,
  vehiclePriceHistory,
  adGenerations,
  bannerTemplates,
  type AdGeneration,
  type InsertAdGeneration,
  type BannerTemplate,
  type InsertBannerTemplate,
  userBoards,
  boardItems,
  boardLikes,
  userFollowers,
  type UserBoard,
  type InsertUserBoard,
  type UpdateUserBoard,
  type BoardItem,
  type InsertBoardItem,
  type BoardLike,
  type UserFollower,
  searchQueries,
  type SearchQuery,
  type InsertSearchQuery,
  popularSearches,
  type PopularSearch,
  type InsertPopularSearch,
  aiPopularSearchSuggestions,
  type AiPopularSearchSuggestion,
  type InsertAiPopularSearchSuggestion,
  collectionBoxes,
  type CollectionBox,
  type InsertCollectionBox
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, getTableColumns, SQL } from "drizzle-orm";
import { hasValidImages } from "./routes";
import { queueVehicleForImageAnalysis } from "./imageAnalysisQueue";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  
  // Dealer operations
  getDealer(id: string): Promise<Dealer | undefined>;
  getDealers(statusFilter?: string, limit?: number, offset?: number, searchQuery?: string, withInventory?: boolean, shopType?: string): Promise<{ dealers: Dealer[]; total: number }>;
  getDealersWithInventoryCounts(statusFilter?: string, searchQuery?: string, withInventory?: boolean, shopType?: string): Promise<Array<Dealer & { inventoryCount: number }>>;
  createDealer(dealer: InsertDealer): Promise<Dealer>;
  updateDealer(id: string, dealer: Partial<InsertDealer>): Promise<Dealer | undefined>;
  deleteDealer(id: string): Promise<void>;
  getDealerByWebsite(website: string): Promise<Dealer | undefined>;
  
  // Vehicle operations
  getVehicle(id: string): Promise<Vehicle | undefined>;
  getVehicles(limit?: number, offset?: number): Promise<Vehicle[]>;
  getTotalVehicleCount(): Promise<number>;
  getVehiclesByDealer(dealerId: string): Promise<Vehicle[]>;
  getFeaturedVehicles(limit?: number): Promise<Vehicle[]>;
  getVehiclesForAIAnalysis(filters: any, vertical: string, limit?: number): Promise<any[]>;
  createVehicle(vehicle: InsertVehicle): Promise<Vehicle>;
  updateVehicle(id: string, vehicle: Partial<InsertVehicle>): Promise<Vehicle>;
  findVehicleByDealerAndIdentifier(dealerId: string, stockNumber: string | null, vin: string | null): Promise<Vehicle | undefined>;
  upsertVehicle(dealerId: string, vehicle: InsertVehicle): Promise<Vehicle>;
  updateVehicleViews(id: string): Promise<void>;
  deleteVehiclesByDealer(dealerId: string): Promise<number>;
  replaceVehiclesForDealer(
    dealerId: string, 
    vehiclesToImport: Array<{ vehicle: InsertVehicle; extendedAttributes: Array<{ attributeName: string; value: any }> }>,
    attributeDefinitionsMap: Map<string, any>
  ): Promise<{ successCount: number; failCount: number }>;
  
  // Lead operations
  getLead(id: string): Promise<Lead | undefined>;
  getLeadsByDealer(dealerId: string): Promise<Lead[]>;
  getLeadsByVehicle(vehicleId: string): Promise<Lead[]>;
  createLead(lead: InsertLead): Promise<Lead>;
  getAllLeads(): Promise<Lead[]>;
  
  // Contact unlock operations
  createContactUnlock(unlock: InsertContactUnlock): Promise<ContactUnlock>;
  getContactUnlocksByDealer(dealerId: string): Promise<ContactUnlock[]>;
  getContactUnlocksByDealerAndUser(dealerId: string, userId: string | null, sessionId: string | null): Promise<ContactUnlock[]>;
  getAllContactUnlocks(): Promise<ContactUnlock[]>;
  
  // Feed config operations
  getFeedConfig(id: string): Promise<FeedConfig | undefined>;
  getFeedConfigsByDealer(dealerId: string): Promise<FeedConfig[]>;
  getAllFeedConfigs(): Promise<FeedConfig[]>;
  createFeedConfig(feedConfig: InsertFeedConfig): Promise<FeedConfig>;
  updateFeedConfig(id: string, feedConfig: Partial<InsertFeedConfig>): Promise<FeedConfig | undefined>;
  deleteFeedConfig(id: string): Promise<void>;
  
  // Column mapping operations
  getColumnMappingsByFeedConfig(feedConfigId: string): Promise<ColumnMapping[]>;
  createColumnMapping(columnMapping: InsertColumnMapping): Promise<ColumnMapping>;
  upsertColumnMapping(columnMapping: InsertColumnMapping): Promise<ColumnMapping>;
  updateColumnMapping(id: string, columnMapping: Partial<InsertColumnMapping>): Promise<ColumnMapping | undefined>;
  deleteColumnMapping(id: string): Promise<void>;
  deleteColumnMappingsByFeedConfig(feedConfigId: string): Promise<void>;
  
  // Import job operations
  getImportJob(id: string): Promise<ImportJob | undefined>;
  getImportJobsByFeedConfig(feedConfigId: string, limit?: number): Promise<ImportJob[]>;
  getAllImportJobs(limit?: number): Promise<ImportJob[]>;
  createImportJob(importJob: InsertImportJob): Promise<ImportJob>;
  updateImportJob(id: string, importJob: Partial<InsertImportJob>): Promise<ImportJob | undefined>;
  deleteImportJob(id: string): Promise<void>;
  deleteImportJobsByFeedConfig(feedConfigId: string): Promise<void>;
  
  // Article operations
  getArticle(id: string): Promise<Article | undefined>;
  getArticleBySlug(slug: string): Promise<Article | undefined>;
  getAllArticles(): Promise<Article[]>;
  getPublishedArticles(limit?: number): Promise<Article[]>;
  createArticle(article: InsertArticle): Promise<Article>;
  updateArticle(id: string, article: Partial<InsertArticle>): Promise<Article | undefined>;
  deleteArticle(id: string): Promise<void>;
  
  // Ad Zone operations
  getAdZone(id: string): Promise<AdZone | undefined>;
  getAdZoneByKey(key: string): Promise<AdZone | undefined>;
  getAllAdZones(): Promise<AdZone[]>;
  createAdZone(adZone: InsertAdZone): Promise<AdZone>;
  updateAdZone(id: string, adZone: Partial<InsertAdZone>): Promise<AdZone | undefined>;
  deleteAdZone(id: string): Promise<void>;
  
  // Line Item operations
  getLineItem(id: string): Promise<LineItem | undefined>;
  getAllLineItems(): Promise<LineItem[]>;
  getActiveLineItems(): Promise<LineItem[]>;
  createLineItem(lineItem: InsertLineItem): Promise<LineItem>;
  updateLineItem(id: string, lineItem: Partial<InsertLineItem>): Promise<LineItem | undefined>;
  deleteLineItem(id: string): Promise<void>;
  
  // Popular Search operations
  getPopularSearch(id: string): Promise<PopularSearch | undefined>;
  getAllPopularSearches(): Promise<PopularSearch[]>;
  getPopularSearchesByZone(zone: string): Promise<PopularSearch[]>;
  createPopularSearch(search: InsertPopularSearch): Promise<PopularSearch>;
  updatePopularSearch(id: string, search: Partial<InsertPopularSearch>): Promise<PopularSearch | undefined>;
  deletePopularSearch(id: string): Promise<void>;
  seedPopularSearches(): Promise<{ created: number; skipped: number }>;
  
  // AI Popular Search Suggestion operations
  getAiSuggestion(id: string): Promise<AiPopularSearchSuggestion | undefined>;
  getAllAiSuggestions(): Promise<AiPopularSearchSuggestion[]>;
  getAiSuggestionsByVertical(vertical: string): Promise<AiPopularSearchSuggestion[]>;
  getAiSuggestionsByStatus(status: string): Promise<AiPopularSearchSuggestion[]>;
  createAiSuggestion(suggestion: InsertAiPopularSearchSuggestion): Promise<AiPopularSearchSuggestion>;
  updateAiSuggestion(id: string, suggestion: Partial<InsertAiPopularSearchSuggestion>): Promise<AiPopularSearchSuggestion | undefined>;
  deleteAiSuggestion(id: string): Promise<void>;
  clearAiSuggestionsByVertical(vertical: string): Promise<void>;
  
  // Collection Box operations (Amazon-style curated displays)
  getCollectionBox(id: string): Promise<CollectionBox | undefined>;
  getAllCollectionBoxes(): Promise<CollectionBox[]>;
  getCollectionBoxesByZone(zone: string): Promise<CollectionBox[]>;
  getActiveCollectionBoxesByZone(zone: string): Promise<CollectionBox[]>;
  createCollectionBox(box: InsertCollectionBox): Promise<CollectionBox>;
  updateCollectionBox(id: string, box: Partial<InsertCollectionBox>): Promise<CollectionBox | undefined>;
  deleteCollectionBox(id: string): Promise<void>;
  
  // Creative operations
  getCreative(id: string): Promise<Creative | undefined>;
  getCreativesByLineItem(lineItemId: string): Promise<Creative[]>;
  createCreative(creative: InsertCreative): Promise<Creative>;
  updateCreative(id: string, creative: Partial<InsertCreative>): Promise<Creative | undefined>;
  deleteCreative(id: string): Promise<void>;
  
  // Ad Metrics operations
  recordImpression(zoneId: string, lineItemId: string, creativeId: string): Promise<void>;
  recordViewableImpression(zoneId: string, lineItemId: string, creativeId: string): Promise<void>;
  recordClick(zoneId: string, lineItemId: string, creativeId: string): Promise<void>;
  getMetricsByZone(zoneId: string, startDate: Date, endDate: Date): Promise<AdMetricsDaily[]>;
  
  // Ad Generation operations
  getAdGeneration(id: string): Promise<AdGeneration | undefined>;
  getAllAdGenerations(): Promise<AdGeneration[]>;
  createAdGeneration(adGeneration: InsertAdGeneration): Promise<AdGeneration>;
  updateAdGeneration(id: string, adGeneration: Partial<InsertAdGeneration>): Promise<AdGeneration | undefined>;
  deleteAdGeneration(id: string): Promise<void>;
  
  // Banner Template operations
  getBannerTemplate(id: string): Promise<BannerTemplate | undefined>;
  getAllBannerTemplates(): Promise<BannerTemplate[]>;
  getBannerTemplatesBySize(width: number, height: number): Promise<BannerTemplate[]>;
  getBannerTemplatesByCategory(category: string): Promise<BannerTemplate[]>;
  createBannerTemplate(template: InsertBannerTemplate): Promise<BannerTemplate>;
  updateBannerTemplate(id: string, template: Partial<InsertBannerTemplate>): Promise<BannerTemplate | undefined>;
  deleteBannerTemplate(id: string): Promise<void>;
  seedBannerTemplates(): Promise<void>;
  
  // Attribute Definition operations
  getAttributeDefinition(id: string): Promise<AttributeDefinition | undefined>;
  getAttributeDefinitionByName(name: string): Promise<AttributeDefinition | undefined>;
  getAllAttributeDefinitions(): Promise<AttributeDefinition[]>;
  createAttributeDefinition(attributeDefinition: InsertAttributeDefinition): Promise<AttributeDefinition>;
  updateAttributeDefinition(id: string, attributeDefinition: Partial<InsertAttributeDefinition>): Promise<AttributeDefinition | undefined>;
  deleteAttributeDefinition(id: string): Promise<void>;
  
  // Vehicle Extended Attribute operations
  getVehicleExtendedAttributes(vehicleId: string): Promise<any[]>; // Returns attributes with definitions joined
  getVehicleExtendedAttributesByVehicle(vehicleId: string): Promise<VehicleExtendedAttribute[]>;
  getVehicleExtendedAttribute(vehicleId: string, attributeId: string): Promise<VehicleExtendedAttribute | undefined>;
  upsertVehicleExtendedAttribute(vehicleExtendedAttribute: InsertVehicleExtendedAttribute): Promise<VehicleExtendedAttribute>;
  deleteVehicleExtendedAttributesByVehicle(vehicleId: string): Promise<void>;
  
  // Mapping Dictionary operations
  getMappingDictionaryBySourceField(sourceFieldName: string, feedType?: string): Promise<MappingDictionary[]>;
  getMappingDictionaryByTargetField(targetField: string): Promise<MappingDictionary[]>;
  upsertMappingDictionary(sourceFieldName: string, targetField: string, feedType?: string): Promise<MappingDictionary>;
  getAllMappingDictionary(): Promise<MappingDictionary[]>;
  getAllColumnMappingsWithFeedType(): Promise<Array<{ sourceColumn: string; targetField: string; feedType: string }>>;
  
  // User account operations
  updateUser(id: string, user: Partial<InsertUser>): Promise<User>;
  getLeadsByUserId(userId: string): Promise<Lead[]>;
  
  // Saved Vehicle operations
  getSavedVehicle(id: string): Promise<SavedVehicle | undefined>;
  getSavedVehiclesByUserId(userId: string): Promise<Array<SavedVehicle & { vehicle: Vehicle }>>;
  getSavedVehicleByUserAndVehicle(userId: string, vehicleId: string): Promise<SavedVehicle | undefined>;
  createSavedVehicle(savedVehicle: InsertSavedVehicle): Promise<SavedVehicle>;
  deleteSavedVehicle(id: string): Promise<void>;
  incrementVehicleSaves(vehicleId: string): Promise<void>;
  decrementVehicleSaves(vehicleId: string): Promise<void>;
  incrementVehicleViews(vehicleId: string): Promise<void>;
  
  // Saved Search operations
  getSavedSearch(id: string): Promise<SavedSearch | undefined>;
  getSavedSearchesByUserId(userId: string): Promise<SavedSearch[]>;
  createSavedSearch(savedSearch: InsertSavedSearch): Promise<SavedSearch>;
  updateSavedSearch(id: string, savedSearch: Partial<InsertSavedSearch>): Promise<SavedSearch>;
  deleteSavedSearch(id: string): Promise<void>;
  
  // Buildboard - User Board operations
  getUserBoard(id: string): Promise<UserBoard | undefined>;
  getUserBoardBySlug(userId: string, slug: string): Promise<UserBoard | undefined>;
  getUserBoardsByUserId(userId: string): Promise<UserBoard[]>;
  getPublicBoardsByUserId(userId: string): Promise<UserBoard[]>;
  getOrCreateDefaultBoard(userId: string): Promise<UserBoard>;
  createUserBoard(board: InsertUserBoard): Promise<UserBoard>;
  updateUserBoard(id: string, board: UpdateUserBoard): Promise<UserBoard | undefined>;
  deleteUserBoard(id: string): Promise<void>;
  incrementBoardViewCount(id: string): Promise<void>;
  
  // Buildboard - Board Item operations
  getBoardItem(id: string): Promise<BoardItem | undefined>;
  getBoardItemsByBoardId(boardId: string): Promise<Array<BoardItem & { vehicle: Vehicle }>>;
  getBoardItemByBoardAndVehicle(boardId: string, vehicleId: string): Promise<BoardItem | undefined>;
  createBoardItem(item: InsertBoardItem): Promise<BoardItem>;
  updateBoardItemPosition(id: string, position: number): Promise<void>;
  updateBoardItemNotes(id: string, notes: string): Promise<void>;
  deleteBoardItem(id: string): Promise<void>;
  moveBoardItemToBoard(itemId: string, newBoardId: string): Promise<void>;
  reorderBoardItems(boardId: string, itemIds: string[]): Promise<void>;
  
  // Buildboard - Board Likes operations
  getBoardLike(boardId: string, userId: string): Promise<BoardLike | undefined>;
  createBoardLike(boardId: string, userId: string): Promise<void>;
  deleteBoardLike(boardId: string, userId: string): Promise<void>;
  
  // Buildboard - User Followers operations
  getUserFollower(followerId: string, followingId: string): Promise<UserFollower | undefined>;
  getFollowersByUserId(userId: string): Promise<Array<{ user: User; createdAt: Date }>>;
  getFollowingByUserId(userId: string): Promise<Array<{ user: User; createdAt: Date }>>;
  createUserFollow(followerId: string, followingId: string): Promise<void>;
  deleteUserFollow(followerId: string, followingId: string): Promise<void>;
  
  // Buildboard - Public Profile operations
  getUserByProfileSlug(slug: string): Promise<User | undefined>;
  updateUserProfile(userId: string, profile: { displayName?: string; bio?: string; profileSlug?: string; isPublicProfile?: boolean; websiteUrl?: string; instagramHandle?: string; youtubeHandle?: string; tiktokHandle?: string }): Promise<User>;
  getPublicProfiles(limit?: number): Promise<User[]>;
  getDiscoverBoards(limit?: number): Promise<Array<UserBoard & { user: User; itemCount: number }>>;
  
  // Viewing History operations
  getViewingHistoryByUserId(userId: string, limit?: number): Promise<Array<ViewingHistory & { vehicle: Vehicle }>>;
  getRecentViewingHistory(userId: string, vehicleId: string, minutesAgo: number): Promise<ViewingHistory | undefined>;
  createViewingHistory(viewingHistory: InsertViewingHistory): Promise<ViewingHistory>;
  
  // Zipcode Management operations
  updateUserZipcode(userId: string, zipcode: string): Promise<void>;
  getIpZipcode(ipAddress: string): Promise<{ zipcode: string } | undefined>;
  saveIpZipcode(ipAddress: string, zipcode: string): Promise<void>;
  
  // Manufacturer operations
  getManufacturer(id: string): Promise<Manufacturer | undefined>;
  getManufacturerBySlug(slug: string): Promise<Manufacturer | undefined>;
  getAllManufacturers(activeOnly?: boolean): Promise<Manufacturer[]>;
  getFeaturedManufacturers(): Promise<Manufacturer[]>;
  createManufacturer(manufacturer: InsertManufacturer): Promise<Manufacturer>;
  updateManufacturer(id: string, manufacturer: Partial<InsertManufacturer>): Promise<Manufacturer | undefined>;
  deleteManufacturer(id: string): Promise<void>;
  
  // Price History operations
  getVehiclePriceHistory(vehicleId: string): Promise<VehiclePriceHistory[]>;
  recordPriceChange(vehicleId: string, newPrice: string, previousPrice: string | null, retailPrice: string | null, source: string): Promise<VehiclePriceHistory>;
  
  // Search Query Logging operations
  createSearchQuery(searchQuery: InsertSearchQuery): Promise<SearchQuery>;
  getSearchQueries(options?: { 
    limit?: number; 
    offset?: number; 
    vertical?: string; 
    startDate?: Date; 
    endDate?: Date;
    hasQuery?: boolean;
    zeroResults?: boolean;
  }): Promise<{ queries: SearchQuery[]; total: number }>;
  updateSearchQueryClick(id: string, vehicleId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  // Dealer operations
  async getDealer(id: string): Promise<Dealer | undefined> {
    const [dealer] = await db.select().from(dealers).where(eq(dealers.id, id));
    return dealer || undefined;
  }

  async getDealers(statusFilter?: string, limit?: number, offset?: number, searchQuery?: string, withInventory?: boolean, shopType?: string): Promise<{ dealers: Dealer[]; total: number }> {
    // If withInventory is true, get only dealers with active vehicles
    if (withInventory) {
      // Build WHERE clause for dealers with inventory
      const whereClauses = [eq(vehicles.status, 'In Stock')];
      
      if (statusFilter === 'active' || statusFilter === 'inactive') {
        whereClauses.push(eq(dealers.status, statusFilter));
      }
      
      if (searchQuery) {
        whereClauses.push(sql`${dealers.name} ILIKE ${'%' + searchQuery + '%'}`);
      }
      
      if (shopType) {
        whereClauses.push(sql`${shopType} = ANY(${dealers.shopTypes})`);
      }
      
      const dealersWithInventory = await db
        .selectDistinct({ dealer: dealers })
        .from(dealers)
        .innerJoin(vehicles, eq(vehicles.dealerId, dealers.id))
        .where(sql`${sql.join(whereClauses, sql` AND `)}`)
        .orderBy(dealers.name);
      
      const dealersList = dealersWithInventory.map(d => d.dealer);
      return { dealers: dealersList, total: dealersList.length };
    }
    
    // Build the WHERE clause
    const whereClauses = [];
    
    if (statusFilter === 'active' || statusFilter === 'inactive') {
      whereClauses.push(eq(dealers.status, statusFilter));
    }
    
    if (searchQuery) {
      whereClauses.push(sql`${dealers.name} ILIKE ${'%' + searchQuery + '%'}`);
    }
    
    if (shopType) {
      whereClauses.push(sql`${shopType} = ANY(${dealers.shopTypes})`);
    }
    
    const whereClause = whereClauses.length > 0 
      ? sql`${sql.join(whereClauses, sql` AND `)}`
      : sql`true`;
    
    // Get total count
    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(dealers)
      .where(whereClause);
    const total = Number(countResult[0]?.count || 0);
    
    // Build query for dealers
    let query = db.select().from(dealers);
    
    // Apply status filter if provided
    if (whereClause) {
      query = query.where(whereClause) as any;
    }
    
    // Order by rating
    query = (query as any).orderBy(desc(dealers.rating));
    
    // Apply pagination
    if (limit !== undefined) {
      query = (query as any).limit(limit);
    }
    if (offset !== undefined) {
      query = (query as any).offset(offset);
    }
    
    const dealersList = await query;
    return { dealers: dealersList, total };
  }

  async getDealersWithInventoryCounts(statusFilter?: string, searchQuery?: string, withInventory?: boolean, shopType?: string): Promise<Array<Dealer & { inventoryCount: number }>> {
    // Build the WHERE clause for dealers
    const whereClauses = [];
    
    if (statusFilter === 'active' || statusFilter === 'inactive') {
      whereClauses.push(eq(dealers.status, statusFilter));
    }
    
    if (searchQuery) {
      whereClauses.push(sql`${dealers.name} ILIKE ${'%' + searchQuery + '%'}`);
    }
    
    if (shopType) {
      whereClauses.push(sql`${shopType} = ANY(${dealers.shopTypes})`);
    }
    
    // More efficient approach: Use subquery for inventory counts
    // This avoids the expensive GROUP BY on all dealer columns
    const inventorySubquery = db
      .select({
        dealerId: vehicles.dealerId,
        count: sql<number>`COUNT(*)::int`.as('count')
      })
      .from(vehicles)
      .where(eq(vehicles.status, 'In Stock'))
      .groupBy(vehicles.dealerId)
      .as('inventory_counts');
    
    // Get dealers with inventory counts via LEFT JOIN with subquery
    const dealerColumns = getTableColumns(dealers);
    let query = db
      .select({
        ...dealerColumns,
        inventoryCount: sql<number>`COALESCE(${inventorySubquery.count}, 0)::int`
      })
      .from(dealers)
      .leftJoin(inventorySubquery, eq(inventorySubquery.dealerId, dealers.id));
    
    // Apply filters
    if (whereClauses.length > 0) {
      query = query.where(sql`${sql.join(whereClauses, sql` AND `)}`) as any;
    }
    
    const results = await query;
    
    // Filter to only dealers with inventory if requested
    if (withInventory) {
      return results.filter(d => (d.inventoryCount as number) > 0) as any;
    }
    
    return results as any;
  }

  async createDealer(insertDealer: InsertDealer): Promise<Dealer> {
    const [dealer] = await db
      .insert(dealers)
      .values(insertDealer)
      .returning();
    return dealer;
  }

  async updateDealer(id: string, updateData: Partial<InsertDealer>): Promise<Dealer | undefined> {
    const [dealer] = await db
      .update(dealers)
      .set(updateData)
      .where(eq(dealers.id, id))
      .returning();
    return dealer || undefined;
  }

  async deleteDealer(id: string): Promise<void> {
    // CASCADE deletes will automatically handle:
    // - vehicles (ON DELETE CASCADE)
    // - leads (ON DELETE CASCADE)
    // - feedConfigs (ON DELETE CASCADE)
    // - importJobs (via feedConfigs CASCADE)
    await db
      .delete(dealers)
      .where(eq(dealers.id, id));
  }

  async getDealerByWebsite(website: string): Promise<Dealer | undefined> {
    if (!website) return undefined;
    
    // Normalize the website URL for comparison
    const normalizedWebsite = website
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/+$/, '');
    
    const result = await db
      .select()
      .from(dealers)
      .where(
        sql`LOWER(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(${dealers.website}, '^https?://', ''), '^www\\.', ''), '/+$', '')) = ${normalizedWebsite}`
      )
      .limit(1);
    
    return result[0];
  }

  // Vehicle operations
  async getVehicle(id: string): Promise<any> {
    const [result] = await db
      .select({
        ...getTableColumns(vehicles),
        // RV normalized names
        floorplan: rvFloorplans.standardName,
        rvTypeName: rvTypes.standardName,
        rvMakeName: rvMakes.standardName,
        rvModelName: rvModels.standardName,
        // Boat normalized names
        boatTypeName: boatTypes.standardName,
        boatMakeName: boatMakes.standardName,
        boatModelName: boatModels.standardName,
        // Auto normalized names
        autoTypeName: autoTypes.standardName,
        autoMakeName: autoMakes.standardName,
        autoModelName: autoModels.standardName,
        // Cycle normalized names
        cycleTypeName: cycleTypes.standardName,
        cycleMakeName: cycleMakes.standardName,
        cycleModelName: cycleModels.standardName,
        // ATV normalized names
        atvTypeName: atvTypes.standardName,
        atvMakeName: atvMakes.standardName,
        atvModelName: atvModels.standardName,
        // Snowmobile normalized names
        snowmobileTypeName: snowmobileTypes.standardName,
        snowmobileMakeName: snowmobileMakes.standardName,
        snowmobileModelName: snowmobileModels.standardName,
      })
      .from(vehicles)
      // RV joins
      .leftJoin(rvFloorplans, eq(vehicles.rvFloorplanId, rvFloorplans.id))
      .leftJoin(rvTypes, eq(vehicles.rvTypeId, rvTypes.id))
      .leftJoin(rvMakes, eq(vehicles.rvMakeId, rvMakes.id))
      .leftJoin(rvModels, eq(vehicles.rvModelId, rvModels.id))
      // Boat joins
      .leftJoin(boatTypes, eq(vehicles.boatTypeId, boatTypes.id))
      .leftJoin(boatMakes, eq(vehicles.boatMakeId, boatMakes.id))
      .leftJoin(boatModels, eq(vehicles.boatModelId, boatModels.id))
      // Auto joins
      .leftJoin(autoTypes, eq(vehicles.autoTypeId, autoTypes.id))
      .leftJoin(autoMakes, eq(vehicles.autoMakeId, autoMakes.id))
      .leftJoin(autoModels, eq(vehicles.autoModelId, autoModels.id))
      // Cycle joins
      .leftJoin(cycleTypes, eq(vehicles.cycleTypeId, cycleTypes.id))
      .leftJoin(cycleMakes, eq(vehicles.cycleMakeId, cycleMakes.id))
      .leftJoin(cycleModels, eq(vehicles.cycleModelId, cycleModels.id))
      // ATV joins
      .leftJoin(atvTypes, eq(vehicles.atvTypeId, atvTypes.id))
      .leftJoin(atvMakes, eq(vehicles.atvMakeId, atvMakes.id))
      .leftJoin(atvModels, eq(vehicles.atvModelId, atvModels.id))
      // Snowmobile joins
      .leftJoin(snowmobileTypes, eq(vehicles.snowmobileTypeId, snowmobileTypes.id))
      .leftJoin(snowmobileMakes, eq(vehicles.snowmobileMakeId, snowmobileMakes.id))
      .leftJoin(snowmobileModels, eq(vehicles.snowmobileModelId, snowmobileModels.id))
      .where(
        and(
          eq(vehicles.id, id),
          eq(vehicles.isActive, true) // CRITICAL: Only show active vehicles
        )
      );
    
    // Debug log to verify normalized names are present
    if (result && result.autoTypeName) {
      console.log('[VEHICLE] Normalized auto type:', result.autoTypeName);
    }
    
    return result || undefined;
  }

  async getVehicles(limit: number = 50, offset: number = 0): Promise<Vehicle[]> {
    return await db
      .select()
      .from(vehicles)
      .orderBy(desc(vehicles.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getTotalVehicleCount(): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles);
    return result[0]?.count || 0;
  }

  async getVehiclesByDealer(dealerId: string): Promise<Vehicle[]> {
    return await db
      .select()
      .from(vehicles)
      .where(
        and(
          eq(vehicles.dealerId, dealerId),
          eq(vehicles.isActive, true) // CRITICAL: Only show active vehicles
        )
      )
      .orderBy(desc(vehicles.createdAt));
  }

  async getFeaturedVehicles(limit: number = 10): Promise<Vehicle[]> {
    return await db
      .select()
      .from(vehicles)
      .where(
        and(
          eq(vehicles.featured, true),
          hasValidImages(), // CRITICAL: Only show vehicles with valid images
          eq(vehicles.isActive, true) // CRITICAL: Only show active vehicles
        )
      )
      .orderBy(desc(vehicles.createdAt))
      .limit(limit);
  }

  async getVehiclesForAIAnalysis(filters: any, vertical: string, limit: number = 200): Promise<any[]> {
    const { ilike, gte, lte, or, inArray } = await import("drizzle-orm");
    
    const conditions: any[] = [
      eq(vehicles.isActive, true),
      hasValidImages()
    ];

    // Apply vertical filter
    if (vertical && vertical !== 'all') {
      conditions.push(eq(vehicles.vertical, vertical));
    }

    // Apply filters - use the normalized ID columns based on vertical
    if (filters.vehicleTypes?.length) {
      // Use vertical-specific type column
      switch (vertical) {
        case 'boat':
          conditions.push(inArray(vehicles.boatTypeId, filters.vehicleTypes));
          break;
        case 'cycle':
          conditions.push(inArray(vehicles.cycleTypeId, filters.vehicleTypes));
          break;
        case 'auto':
          conditions.push(inArray(vehicles.autoTypeId, filters.vehicleTypes));
          break;
        case 'atv':
          conditions.push(inArray(vehicles.atvTypeId, filters.vehicleTypes));
          break;
        case 'snowmobile':
          conditions.push(inArray(vehicles.snowmobileTypeId, filters.vehicleTypes));
          break;
        default:
          conditions.push(inArray(vehicles.rvTypeId, filters.vehicleTypes));
      }
    }

    if (filters.makes?.length) {
      // Use vertical-specific make column
      switch (vertical) {
        case 'boat':
          conditions.push(inArray(vehicles.boatMakeId, filters.makes));
          break;
        case 'cycle':
          conditions.push(inArray(vehicles.cycleMakeId, filters.makes));
          break;
        case 'auto':
          conditions.push(inArray(vehicles.autoMakeId, filters.makes));
          break;
        case 'atv':
          conditions.push(inArray(vehicles.atvMakeId, filters.makes));
          break;
        case 'snowmobile':
          conditions.push(inArray(vehicles.snowmobileMakeId, filters.makes));
          break;
        default:
          conditions.push(inArray(vehicles.rvMakeId, filters.makes));
      }
    }

    if (filters.models?.length) {
      // Use vertical-specific model column
      switch (vertical) {
        case 'boat':
          conditions.push(inArray(vehicles.boatModelId, filters.models));
          break;
        case 'cycle':
          conditions.push(inArray(vehicles.cycleModelId, filters.models));
          break;
        case 'auto':
          conditions.push(inArray(vehicles.autoModelId, filters.models));
          break;
        case 'atv':
          conditions.push(inArray(vehicles.atvModelId, filters.models));
          break;
        case 'snowmobile':
          conditions.push(inArray(vehicles.snowmobileModelId, filters.models));
          break;
        default:
          conditions.push(inArray(vehicles.rvModelId, filters.models));
      }
    }

    if (filters.condition?.length) {
      conditions.push(inArray(vehicles.condition, filters.condition));
    }

    if (filters.priceRange) {
      const [minPrice, maxPrice] = filters.priceRange;
      if (minPrice > 0) {
        conditions.push(gte(vehicles.advertisedPrice, minPrice.toString()));
      }
      if (maxPrice < 500000) {
        conditions.push(lte(vehicles.advertisedPrice, maxPrice.toString()));
      }
    }

    if (filters.yearRange) {
      const [minYear, maxYear] = filters.yearRange;
      if (minYear > 2015) {
        conditions.push(gte(vehicles.year, minYear));
      }
      if (maxYear < new Date().getFullYear() + 1) {
        conditions.push(lte(vehicles.year, maxYear));
      }
    }

    // Keyword search
    if (filters.q) {
      const searchTerm = `%${filters.q}%`;
      conditions.push(
        or(
          ilike(vehicles.make, searchTerm),
          ilike(vehicles.model, searchTerm),
          ilike(vehicles.description, searchTerm),
          ilike(vehicles.floorplan, searchTerm)
        )
      );
    }

    // Feature-based search (critical for AI search relevance)
    // Search for features in description, title, and floorplan (text columns)
    // Note: features/standardFeatures/optionalFeatures are text arrays - use array_to_string for searching
    if (filters.features?.length) {
      const { sql } = await import("drizzle-orm");
      const featureConditions = filters.features.map((feature: string) => {
        // Normalize feature term: remove hyphens, handle common variations
        const normalizedFeature = feature.toLowerCase()
          .replace(/-/g, '') // "slide-out" -> "slideout"
          .replace(/\s+/g, ''); // "slide out" -> "slideout"
        
        // Create multiple search variants for flexibility
        const searchTerm = `%${normalizedFeature}%`;
        const searchTermWithSpace = `%${feature.toLowerCase().replace(/-/g, ' ')}%`; // "slide out"
        
        // Search in text columns and convert array columns to searchable text
        return or(
          ilike(vehicles.description, searchTerm),
          ilike(vehicles.description, searchTermWithSpace),
          ilike(vehicles.title, searchTerm),
          ilike(vehicles.title, searchTermWithSpace),
          ilike(vehicles.floorplan, searchTerm),
          // Cast array columns to text for searching
          sql`LOWER(array_to_string(${vehicles.features}, ' ')) LIKE ${searchTerm}`,
          sql`LOWER(array_to_string(${vehicles.standardFeatures}, ' ')) LIKE ${searchTerm}`,
          sql`LOWER(array_to_string(${vehicles.optionalFeatures}, ' ')) LIKE ${searchTerm}`,
          sql`LOWER(array_to_string(${vehicles.features}, ' ')) LIKE ${searchTermWithSpace}`,
          sql`LOWER(array_to_string(${vehicles.standardFeatures}, ' ')) LIKE ${searchTermWithSpace}`
        );
      });
      // Require ALL requested features to match (use AND)
      featureConditions.forEach((fc: any) => conditions.push(fc));
    }

    // Sleeping capacity filter (for RVs)
    if (filters.minSleeps && filters.minSleeps > 0) {
      conditions.push(gte(vehicles.sleeps, filters.minSleeps));
    }
    if (filters.maxSleeps && filters.maxSleeps < 20) {
      conditions.push(lte(vehicles.sleeps, filters.maxSleeps));
    }

    // Length filter
    if (filters.minLength && filters.minLength > 0) {
      conditions.push(gte(vehicles.length, filters.minLength.toString()));
    }
    if (filters.maxLength && filters.maxLength < 100) {
      conditions.push(lte(vehicles.length, filters.maxLength.toString()));
    }

    // UseCase/lifestyle search (search in description and title only - features columns are arrays)
    if (filters.useCase) {
      const { sql } = await import("drizzle-orm");
      const useCaseTerm = `%${filters.useCase.toLowerCase()}%`;
      conditions.push(
        or(
          ilike(vehicles.description, useCaseTerm),
          ilike(vehicles.title, useCaseTerm),
          // Search in array columns by converting to text
          sql`LOWER(array_to_string(${vehicles.features}, ' ')) LIKE ${useCaseTerm}`,
          sql`LOWER(array_to_string(${vehicles.standardFeatures}, ' ')) LIKE ${useCaseTerm}`
        )
      );
    }

    // Fetch vehicles with dealer info for AI analysis
    // Use a simpler query that doesn't need vertical-specific type joins
    const result = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        title: vehicles.title,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        length: vehicles.length,
        mileage: vehicles.mileage,
        floorplan: vehicles.floorplan,
        condition: vehicles.condition,
        vehicleType: vehicles.type, // Use the text field directly
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        city: dealers.city,
        state: dealers.state,
        imageUrls: vehicles.imageUrls,
        features: vehicles.features,
        standardFeatures: vehicles.standardFeatures,
        optionalFeatures: vehicles.optionalFeatures,
        dealTier: vehicles.dealTier,
        percentBelowMarket: vehicles.percentBelowMarket,
        createdAt: vehicles.createdAt,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...conditions))
      .limit(limit);

    return result;
  }

  async createVehicle(insertVehicle: InsertVehicle, source: string = "manual_edit"): Promise<Vehicle> {
    const [vehicle] = await db
      .insert(vehicles)
      .values(insertVehicle)
      .returning();
    
    // Record initial price
    if (insertVehicle.advertisedPrice) {
      await this.recordPriceChange(
        vehicle.id,
        insertVehicle.advertisedPrice.toString(),
        null,
        insertVehicle.retailPrice?.toString() || null,
        source === "manual_edit" ? "initial" : source
      );
    }
    
    // Queue images for AI analysis (runs in background)
    if (insertVehicle.imageUrls && insertVehicle.imageUrls.length > 0) {
      queueVehicleForImageAnalysis(vehicle.id, insertVehicle.imageUrls);
    }
    
    return vehicle;
  }

  async updateVehicle(id: string, vehicleUpdate: Partial<InsertVehicle>, source: string = "manual_edit"): Promise<Vehicle> {
    // Get current vehicle to check for price changes
    const [existingVehicle] = await db.select().from(vehicles).where(eq(vehicles.id, id));
    
    const [vehicle] = await db
      .update(vehicles)
      .set({
        ...vehicleUpdate,
        updatedAt: new Date(),
      })
      .where(eq(vehicles.id, id))
      .returning();
    
    // Track price change if advertisedPrice changed
    if (vehicleUpdate.advertisedPrice && existingVehicle) {
      const newPrice = vehicleUpdate.advertisedPrice.toString();
      const oldPrice = existingVehicle.advertisedPrice?.toString() || null;
      
      // Only record if price actually changed
      if (newPrice !== oldPrice) {
        await this.recordPriceChange(
          id,
          newPrice,
          oldPrice,
          vehicleUpdate.retailPrice?.toString() || existingVehicle.retailPrice?.toString() || null,
          source
        );
      }
    }
    
    // Queue images for AI analysis if images changed (runs in background)
    if (vehicleUpdate.imageUrls && vehicleUpdate.imageUrls.length > 0) {
      const existingUrls = existingVehicle?.imageUrls || [];
      const newFirstImage = vehicleUpdate.imageUrls[0];
      const oldFirstImage = existingUrls[0];
      // Only queue if first image changed (primary display image)
      if (newFirstImage !== oldFirstImage) {
        queueVehicleForImageAnalysis(id, vehicleUpdate.imageUrls);
      }
    }
    
    return vehicle;
  }

  async findVehicleByDealerAndIdentifier(dealerId: string, stockNumber: string | null, vin: string | null): Promise<Vehicle | undefined> {
    // Try to find by dealerId + stockNumber first
    if (stockNumber) {
      const vehicle = await db.query.vehicles.findFirst({
        where: and(
          eq(vehicles.dealerId, dealerId),
          eq(vehicles.stockNumber, stockNumber)
        ),
      });
      if (vehicle) return vehicle;
    }
    
    // Fallback to dealerId + VIN if stockNumber not provided or not found
    if (vin) {
      const vehicle = await db.query.vehicles.findFirst({
        where: and(
          eq(vehicles.dealerId, dealerId),
          eq(vehicles.vin, vin)
        ),
      });
      if (vehicle) return vehicle;
    }
    
    return undefined;
  }

  async upsertVehicle(dealerId: string, insertVehicle: InsertVehicle): Promise<Vehicle> {
    // Check if vehicle exists by stockNumber or VIN
    const existingVehicle = await this.findVehicleByDealerAndIdentifier(
      dealerId,
      insertVehicle.stockNumber || null,
      insertVehicle.vin || null
    );
    
    if (existingVehicle) {
      // Update existing vehicle
      return await this.updateVehicle(existingVehicle.id, insertVehicle);
    } else {
      // Create new vehicle
      return await this.createVehicle(insertVehicle);
    }
  }

  async updateVehicleViews(id: string): Promise<void> {
    await db
      .update(vehicles)
      .set({ views: sql`${vehicles.views} + 1` })
      .where(eq(vehicles.id, id));
  }

  async deleteVehiclesByDealer(dealerId: string): Promise<number> {
    const result = await db
      .delete(vehicles)
      .where(eq(vehicles.dealerId, dealerId));
    return result.rowCount || 0;
  }

  async replaceVehiclesForDealer(
    dealerId: string, 
    vehiclesToImport: Array<{ vehicle: InsertVehicle; extendedAttributes: Array<{ attributeName: string; value: any }> }>,
    attributeDefinitionsMap: Map<string, any>
  ): Promise<{ successCount: number; failCount: number }> {
    // Use transaction for atomic snapshot import
    return await db.transaction(async (tx) => {
      // Step 1: Get all existing "In Stock" vehicles for this dealer
      const existingVehicles = await tx
        .select()
        .from(vehicles)
        .where(and(
          eq(vehicles.dealerId, dealerId),
          eq(vehicles.status, "In Stock")
        ));
      
      // Step 2: Build lookup map of incoming vehicles by identifier
      const incomingVehicleMap = new Map<string, { vehicle: InsertVehicle; extendedAttributes: Array<{ attributeName: string; value: any }> }>();
      
      for (const vehicleData of vehiclesToImport) {
        // Use stock number as primary identifier, VIN as fallback
        const key = vehicleData.vehicle.stockNumber || vehicleData.vehicle.vin || `temp-${Math.random()}`;
        incomingVehicleMap.set(key, vehicleData);
      }
      
      // Step 3: Mark vehicles not in feed as "Sold"
      const incomingKeys = new Set(incomingVehicleMap.keys());
      for (const existing of existingVehicles) {
        const existingKey = existing.stockNumber || existing.vin || '';
        if (existingKey && !incomingKeys.has(existingKey)) {
          // Vehicle no longer in feed - mark as sold
          await tx
            .update(vehicles)
            .set({ 
              status: "Sold", 
              soldDate: new Date() 
            })
            .where(eq(vehicles.id, existing.id));
        }
      }
      
      // Step 4: Build map of existing vehicles by identifier for upsert logic
      const existingVehicleMap = new Map<string, Vehicle>();
      for (const existing of existingVehicles) {
        const key = existing.stockNumber || existing.vin || '';
        if (key) {
          existingVehicleMap.set(key, existing);
        }
      }
      
      // Step 5: Batch upsert vehicles (update if exists, insert if new)
      let successCount = 0;
      let failCount = 0;
      const vehicleIdMap = new Map<number, string>(); // index -> vehicleId
      const allExtendedAttributes: Array<{ vehicleId: string; attributeId: string; value: string }> = [];
      
      // Upsert all vehicles in batches
      const BATCH_SIZE = 100;
      let firstError: Error | null = null;
      
      for (let i = 0; i < vehiclesToImport.length; i += BATCH_SIZE) {
        const batch = vehiclesToImport.slice(i, i + BATCH_SIZE);
        
        for (let j = 0; j < batch.length; j++) {
          const { vehicle, extendedAttributes } = batch[j];
          const globalIndex = i + j;
          
          try {
            const key = vehicle.stockNumber || vehicle.vin || `temp-${Math.random()}`;
            const existing = existingVehicleMap.get(key);
            
            let vehicleId: string;
            
            if (existing) {
              // Update existing vehicle
              const [updated] = await tx
                .update(vehicles)
                .set({ 
                  ...vehicle,
                  status: "In Stock",
                  soldDate: null
                })
                .where(eq(vehicles.id, existing.id))
                .returning();
              vehicleId = updated.id;
              
              // Track price change if price changed
              if (vehicle.advertisedPrice) {
                const newPrice = vehicle.advertisedPrice.toString();
                const oldPrice = existing.advertisedPrice?.toString() || null;
                if (newPrice !== oldPrice) {
                  await tx.insert(vehiclePriceHistory).values({
                    vehicleId,
                    advertisedPrice: newPrice,
                    retailPrice: vehicle.retailPrice?.toString() || null,
                    previousAdvertisedPrice: oldPrice,
                    priceChange: oldPrice ? (parseFloat(newPrice) - parseFloat(oldPrice)).toFixed(2) : null,
                    changePercent: oldPrice && parseFloat(oldPrice) > 0 
                      ? (((parseFloat(newPrice) - parseFloat(oldPrice)) / parseFloat(oldPrice)) * 100).toFixed(2) 
                      : null,
                    source: "feed_import"
                  });
                }
              }
            } else {
              // Insert new vehicle
              const [created] = await tx
                .insert(vehicles)
                .values({
                  ...vehicle,
                  status: "In Stock",
                  soldDate: null
                })
                .returning();
              vehicleId = created.id;
              
              // Record initial price for new vehicle
              if (vehicle.advertisedPrice) {
                await tx.insert(vehiclePriceHistory).values({
                  vehicleId,
                  advertisedPrice: vehicle.advertisedPrice.toString(),
                  retailPrice: vehicle.retailPrice?.toString() || null,
                  previousAdvertisedPrice: null,
                  priceChange: null,
                  changePercent: null,
                  source: "initial"
                });
              }
            }
            
            vehicleIdMap.set(globalIndex, vehicleId);
            
            // Auto-normalize vehicle after creation/update
            if (vehicle.vertical) {
              await this.normalizeVehicle(vehicleId, vehicle.vertical, tx);
            }
            
            // Collect extended attributes for batch insert later
            if (extendedAttributes.length > 0) {
              for (const extAttr of extendedAttributes) {
                const attributeDefinition = attributeDefinitionsMap.get(extAttr.attributeName);
                if (attributeDefinition) {
                  allExtendedAttributes.push({
                    vehicleId,
                    attributeId: attributeDefinition.id,
                    value: String(extAttr.value),
                  });
                }
              }
            }
            
            successCount++;
          } catch (error) {
            failCount++;
            const errorMsg = error instanceof Error ? error.message : String(error);
            console.error(`[Storage] Failed to upsert vehicle #${globalIndex} (${vehicle.stockNumber || vehicle.vin || 'unknown'}):`, errorMsg);
            
            // Capture the first error for better error reporting
            if (!firstError && error instanceof Error) {
              firstError = error;
            }
          }
        }
      }
      
      // If there were failures, throw the first error to roll back the transaction
      if (firstError) {
        throw new Error(`Vehicle import failed: ${firstError.message}`);
      }
      
      // Second pass: Batch upsert all extended attributes
      if (allExtendedAttributes.length > 0) {
        console.log(`[Storage] Batch inserting ${allExtendedAttributes.length} extended attributes...`);
        const ATTR_BATCH_SIZE = 500;
        for (let i = 0; i < allExtendedAttributes.length; i += ATTR_BATCH_SIZE) {
          const attrBatch = allExtendedAttributes.slice(i, i + ATTR_BATCH_SIZE);
          try {
            await tx.insert(vehicleExtendedAttributes)
              .values(attrBatch)
              .onConflictDoUpdate({
                target: [vehicleExtendedAttributes.vehicleId, vehicleExtendedAttributes.attributeId],
                set: { value: sql`EXCLUDED.value` }
              });
          } catch (error) {
            console.error('[Storage] Failed to batch insert extended attributes:', error);
          }
        }
      }
      
      return { successCount, failCount };
    });
  }

  /**
   * Auto-normalize a vehicle (type, make, model, floorplan)
   * Called after import to make vehicle marketplace-ready
   */
  private async normalizeVehicle(vehicleId: string, vertical: string, tx: any): Promise<void> {
    try {
      // Get the vehicle
      const [vehicle] = await tx
        .select()
        .from(vehicles)
        .where(eq(vehicles.id, vehicleId));
      
      if (!vehicle) return;

      const updates: any = {};
      
      // Only normalize RV for now (can expand to other verticals later)
      if (vertical.toLowerCase() === 'rv') {
        // Normalize Type
        if (vehicle.type && !vehicle.rvTypeId) {
          // Try direct match first
          const [typeMatch] = await tx
            .select({ id: rvTypes.id })
            .from(rvTypes)
            .where(sql`LOWER(${rvTypes.standardName}) = LOWER(${vehicle.type})`)
            .limit(1);
          
          if (typeMatch) {
            updates.rvTypeId = typeMatch.id;
          } else {
            // Try aliases
            const [aliasMatch] = await tx
              .select({ rvTypeId: rvTypeAliases.rvTypeId })
              .from(rvTypeAliases)
              .where(eq(rvTypeAliases.aliasText, vehicle.type))
              .limit(1);
            
            if (aliasMatch) {
              updates.rvTypeId = aliasMatch.rvTypeId;
            }
          }
        }

        // Normalize Make
        if (vehicle.make && !vehicle.rvMakeId) {
          // Try direct match first
          const [makeMatch] = await tx
            .select({ id: rvMakes.id })
            .from(rvMakes)
            .where(sql`LOWER(${rvMakes.standardName}) = LOWER(${vehicle.make})`)
            .limit(1);
          
          if (makeMatch) {
            updates.rvMakeId = makeMatch.id;
          } else {
            // Try aliases
            const [aliasMatch] = await tx
              .select({ rvMakeId: rvMakeAliases.rvMakeId })
              .from(rvMakeAliases)
              .where(eq(rvMakeAliases.aliasText, vehicle.make))
              .limit(1);
            
            if (aliasMatch) {
              updates.rvMakeId = aliasMatch.rvMakeId;
            }
          }
        }

        // Normalize Model (requires make first)
        const makeId = updates.rvMakeId || vehicle.rvMakeId;
        if (vehicle.model && makeId && !vehicle.rvModelId) {
          const [modelMatch] = await tx
            .select({ id: rvModels.id })
            .from(rvModels)
            .where(and(
              eq(rvModels.rvMakeId, makeId),
              sql`LOWER(${rvModels.standardName}) = LOWER(${vehicle.model})`
            ))
            .limit(1);
          
          if (modelMatch) {
            updates.rvModelId = modelMatch.id;
          }
        }

        // Normalize Floorplan (requires model first)
        const modelId = updates.rvModelId || vehicle.rvModelId;
        if (vehicle.floorplan && modelId && !vehicle.rvFloorplanId) {
          // First, try existing floorplan
          const [floorplanMatch] = await tx
            .select({ id: rvFloorplans.id })
            .from(rvFloorplans)
            .where(and(
              eq(rvFloorplans.rvModelId, modelId),
              eq(rvFloorplans.standardName, vehicle.floorplan)
            ))
            .limit(1);
          
          if (floorplanMatch) {
            updates.rvFloorplanId = floorplanMatch.id;
          } else {
            // Create new floorplan for this model
            const floorplanId = crypto.randomUUID();
            await tx
              .insert(rvFloorplans)
              .values({
                id: floorplanId,
                rvModelId: modelId,
                standardName: vehicle.floorplan,
                displayName: vehicle.floorplan,
                searchSlug: vehicle.floorplan.toLowerCase().replace(/\s+/g, '-'),
                description: 'Auto-generated from dealer feed import',
                sortOrder: 0
              });
            
            updates.rvFloorplanId = floorplanId;
            console.log(`[AUTO-NORMALIZE] Created new floorplan: ${vehicle.floorplan} for model ${modelId}`);
          }
        }
      }
      
      // Apply updates if any
      if (Object.keys(updates).length > 0) {
        await tx
          .update(vehicles)
          .set({ ...updates, updatedAt: new Date() })
          .where(eq(vehicles.id, vehicleId));
        
        console.log(`[AUTO-NORMALIZE] Normalized vehicle ${vehicleId}:`, Object.keys(updates).join(', '));
      }
    } catch (error) {
      console.error(`[AUTO-NORMALIZE] Error normalizing vehicle ${vehicleId}:`, error);
      // Don't throw - normalization failure shouldn't stop import
    }
  }

  // Lead operations
  async getLead(id: string): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    return lead || undefined;
  }

  async getLeadsByDealer(dealerId: string): Promise<Lead[]> {
    return await db
      .select()
      .from(leads)
      .where(eq(leads.dealerId, dealerId))
      .orderBy(desc(leads.createdAt));
  }

  async getLeadsByVehicle(vehicleId: string): Promise<Lead[]> {
    return await db
      .select()
      .from(leads)
      .where(eq(leads.vehicleId, vehicleId))
      .orderBy(desc(leads.createdAt));
  }

  async createLead(insertLead: InsertLead): Promise<Lead> {
    const [lead] = await db
      .insert(leads)
      .values(insertLead)
      .returning();
    return lead;
  }

  async getAllLeads(): Promise<Lead[]> {
    return await db.select().from(leads).orderBy(desc(leads.createdAt));
  }

  // Contact unlock operations
  async createContactUnlock(insertUnlock: InsertContactUnlock): Promise<ContactUnlock> {
    const [unlock] = await db
      .insert(contactUnlocks)
      .values(insertUnlock)
      .returning();
    return unlock;
  }

  async getContactUnlocksByDealer(dealerId: string): Promise<ContactUnlock[]> {
    return await db
      .select()
      .from(contactUnlocks)
      .where(eq(contactUnlocks.dealerId, dealerId))
      .orderBy(desc(contactUnlocks.createdAt));
  }

  async getContactUnlocksByDealerAndUser(dealerId: string, userId: string | null, sessionId: string | null): Promise<ContactUnlock[]> {
    // Query for unlocks matching dealer and either userId (if logged in) or sessionId (if anonymous)
    if (userId) {
      return await db
        .select()
        .from(contactUnlocks)
        .where(and(
          eq(contactUnlocks.dealerId, dealerId),
          eq(contactUnlocks.userId, userId)
        ))
        .orderBy(desc(contactUnlocks.createdAt));
    } else if (sessionId) {
      return await db
        .select()
        .from(contactUnlocks)
        .where(and(
          eq(contactUnlocks.dealerId, dealerId),
          eq(contactUnlocks.sessionId, sessionId)
        ))
        .orderBy(desc(contactUnlocks.createdAt));
    }
    return [];
  }

  async getAllContactUnlocks(): Promise<ContactUnlock[]> {
    return await db.select().from(contactUnlocks).orderBy(desc(contactUnlocks.createdAt));
  }

  // Feed config operations
  async getFeedConfig(id: string): Promise<FeedConfig | undefined> {
    const [feedConfig] = await db.select().from(feedConfigs).where(eq(feedConfigs.id, id));
    return feedConfig || undefined;
  }

  async getFeedConfigsByDealer(dealerId: string): Promise<FeedConfig[]> {
    return await db
      .select()
      .from(feedConfigs)
      .where(eq(feedConfigs.dealerId, dealerId))
      .orderBy(desc(feedConfigs.createdAt));
  }

  async getAllFeedConfigs(): Promise<Array<FeedConfig & { dealerName?: string }>> {
    const results = await db
      .select({
        ...getTableColumns(feedConfigs),
        dealerName: dealers.name,
      })
      .from(feedConfigs)
      .leftJoin(dealers, eq(feedConfigs.dealerId, dealers.id))
      .orderBy(desc(feedConfigs.createdAt));
    
    return results as any;
  }

  async createFeedConfig(insertFeedConfig: InsertFeedConfig): Promise<FeedConfig> {
    const [feedConfig] = await db
      .insert(feedConfigs)
      .values(insertFeedConfig)
      .returning();
    return feedConfig;
  }

  async updateFeedConfig(id: string, updateData: Partial<InsertFeedConfig>): Promise<FeedConfig | undefined> {
    const [feedConfig] = await db
      .update(feedConfigs)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(feedConfigs.id, id))
      .returning();
    return feedConfig || undefined;
  }

  async deleteFeedConfig(id: string): Promise<void> {
    // Delete related records first to avoid foreign key constraint violations
    // 1. Delete import jobs
    await this.deleteImportJobsByFeedConfig(id);
    // 2. Delete column mappings
    await this.deleteColumnMappingsByFeedConfig(id);
    // 3. Finally delete the feed config
    await db.delete(feedConfigs).where(eq(feedConfigs.id, id));
  }

  // Column mapping operations
  async getColumnMappingsByFeedConfig(feedConfigId: string): Promise<ColumnMapping[]> {
    return await db
      .select()
      .from(columnMappings)
      .where(eq(columnMappings.feedConfigId, feedConfigId))
      .orderBy(columnMappings.sourceColumn);
  }

  async createColumnMapping(insertColumnMapping: InsertColumnMapping): Promise<ColumnMapping> {
    const [columnMapping] = await db
      .insert(columnMappings)
      .values(insertColumnMapping)
      .returning();
    return columnMapping;
  }

  async upsertColumnMapping(insertColumnMapping: InsertColumnMapping): Promise<ColumnMapping> {
    // Check if mapping exists
    const existing = await db
      .select()
      .from(columnMappings)
      .where(and(
        eq(columnMappings.feedConfigId, insertColumnMapping.feedConfigId),
        eq(columnMappings.sourceColumn, insertColumnMapping.sourceColumn)
      ))
      .limit(1);

    if (existing.length > 0) {
      // Update existing mapping - PRESERVE sampleValues if not provided in update
      const [updated] = await db
        .update(columnMappings)
        .set({
          targetField: insertColumnMapping.targetField,
          transformationType: insertColumnMapping.transformationType,
          isAutoSuggested: insertColumnMapping.isAutoSuggested,
          // Preserve sample values if they exist in the incoming data, otherwise keep existing
          ...(insertColumnMapping.sampleValues !== undefined && { sampleValues: insertColumnMapping.sampleValues }),
        })
        .where(eq(columnMappings.id, existing[0].id))
        .returning();
      return updated;
    } else {
      // Insert new mapping
      const [created] = await db
        .insert(columnMappings)
        .values(insertColumnMapping)
        .returning();
      return created;
    }
  }

  async updateColumnMapping(id: string, updateData: Partial<InsertColumnMapping>): Promise<ColumnMapping | undefined> {
    const [columnMapping] = await db
      .update(columnMappings)
      .set(updateData)
      .where(eq(columnMappings.id, id))
      .returning();
    return columnMapping || undefined;
  }

  async deleteColumnMapping(id: string): Promise<void> {
    await db.delete(columnMappings).where(eq(columnMappings.id, id));
  }

  async deleteColumnMappingsByFeedConfig(feedConfigId: string): Promise<void> {
    await db.delete(columnMappings).where(eq(columnMappings.feedConfigId, feedConfigId));
  }

  // Import job operations
  async getImportJob(id: string): Promise<ImportJob | undefined> {
    const [importJob] = await db.select().from(importJobs).where(eq(importJobs.id, id));
    return importJob || undefined;
  }

  async getImportJobsByFeedConfig(feedConfigId: string, limit: number = 50): Promise<ImportJob[]> {
    return await db
      .select()
      .from(importJobs)
      .where(eq(importJobs.feedConfigId, feedConfigId))
      .orderBy(desc(importJobs.createdAt))
      .limit(limit);
  }

  async getAllImportJobs(limit: number = 100): Promise<ImportJob[]> {
    return await db
      .select()
      .from(importJobs)
      .orderBy(desc(importJobs.createdAt))
      .limit(limit);
  }

  async createImportJob(insertImportJob: InsertImportJob): Promise<ImportJob> {
    const [importJob] = await db
      .insert(importJobs)
      .values(insertImportJob)
      .returning();
    return importJob;
  }

  async updateImportJob(id: string, updateData: Partial<InsertImportJob>): Promise<ImportJob | undefined> {
    const [importJob] = await db
      .update(importJobs)
      .set(updateData)
      .where(eq(importJobs.id, id))
      .returning();
    return importJob || undefined;
  }

  async deleteImportJob(id: string): Promise<void> {
    await db.delete(importJobs).where(eq(importJobs.id, id));
  }

  async deleteImportJobsByFeedConfig(feedConfigId: string): Promise<void> {
    await db.delete(importJobs).where(eq(importJobs.feedConfigId, feedConfigId));
  }

  // Article operations
  async getArticle(id: string): Promise<Article | undefined> {
    const [article] = await db.select().from(articles).where(eq(articles.id, id));
    return article || undefined;
  }

  async getArticleBySlug(slug: string): Promise<Article | undefined> {
    const [article] = await db.select().from(articles).where(eq(articles.slug, slug));
    return article || undefined;
  }

  async getAllArticles(): Promise<Article[]> {
    return await db
      .select()
      .from(articles)
      .orderBy(desc(articles.createdAt));
  }

  async getPublishedArticles(limit: number = 6): Promise<Article[]> {
    return await db
      .select()
      .from(articles)
      .where(eq(articles.status, "published"))
      .orderBy(desc(articles.publishedAt))
      .limit(limit);
  }

  async createArticle(insertArticle: InsertArticle): Promise<Article> {
    const [article] = await db
      .insert(articles)
      .values(insertArticle)
      .returning();
    return article;
  }

  async updateArticle(id: string, updateData: Partial<InsertArticle>): Promise<Article | undefined> {
    const [article] = await db
      .update(articles)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(articles.id, id))
      .returning();
    return article || undefined;
  }

  async deleteArticle(id: string): Promise<void> {
    await db.delete(articles).where(eq(articles.id, id));
  }

  // Ad Zone operations
  async getAdZone(id: string): Promise<AdZone | undefined> {
    const [zone] = await db.select().from(adZones).where(eq(adZones.id, id));
    return zone || undefined;
  }

  async getAdZoneByKey(key: string): Promise<AdZone | undefined> {
    const [zone] = await db.select().from(adZones).where(eq(adZones.key, key));
    return zone || undefined;
  }

  async getAllAdZones(): Promise<AdZone[]> {
    return await db.select().from(adZones).orderBy(adZones.name);
  }

  async createAdZone(insertAdZone: InsertAdZone): Promise<AdZone> {
    const [zone] = await db.insert(adZones).values(insertAdZone).returning();
    return zone;
  }

  async updateAdZone(id: string, updateAdZone: Partial<InsertAdZone>): Promise<AdZone | undefined> {
    const [zone] = await db.update(adZones).set(updateAdZone).where(eq(adZones.id, id)).returning();
    return zone || undefined;
  }

  async deleteAdZone(id: string): Promise<void> {
    await db.delete(adZones).where(eq(adZones.id, id));
  }

  // Line Item operations
  async getLineItem(id: string): Promise<LineItem | undefined> {
    const [lineItem] = await db.select().from(lineItems).where(eq(lineItems.id, id));
    return lineItem || undefined;
  }

  async getAllLineItems(): Promise<LineItem[]> {
    return await db.select().from(lineItems).orderBy(desc(lineItems.createdAt));
  }

  async getActiveLineItems(): Promise<LineItem[]> {
    const now = new Date();
    return await db
      .select()
      .from(lineItems)
      .where(
        and(
          eq(lineItems.status, 'active'),
          sql`${lineItems.startAt} <= ${now}`,
          sql`(${lineItems.endAt} IS NULL OR ${lineItems.endAt} >= ${now})`
        )
      )
      .orderBy(lineItems.priority);
  }

  async createLineItem(insertLineItem: InsertLineItem): Promise<LineItem> {
    const [lineItem] = await db.insert(lineItems).values(insertLineItem).returning();
    return lineItem;
  }

  async updateLineItem(id: string, updateLineItem: Partial<InsertLineItem>): Promise<LineItem | undefined> {
    const [lineItem] = await db.update(lineItems).set(updateLineItem).where(eq(lineItems.id, id)).returning();
    return lineItem || undefined;
  }

  async deleteLineItem(id: string): Promise<void> {
    await db.delete(lineItems).where(eq(lineItems.id, id));
  }

  // Popular Search operations
  async getPopularSearch(id: string): Promise<PopularSearch | undefined> {
    const [search] = await db.select().from(popularSearches).where(eq(popularSearches.id, id));
    return search || undefined;
  }

  async getAllPopularSearches(): Promise<PopularSearch[]> {
    return await db.select().from(popularSearches).orderBy(popularSearches.zone, popularSearches.sortOrder);
  }

  async getPopularSearchesByZone(zone: string): Promise<PopularSearch[]> {
    return await db
      .select()
      .from(popularSearches)
      .where(and(eq(popularSearches.zone, zone), eq(popularSearches.isActive, true)))
      .orderBy(popularSearches.sortOrder);
  }

  async createPopularSearch(insertSearch: InsertPopularSearch): Promise<PopularSearch> {
    const [search] = await db.insert(popularSearches).values(insertSearch).returning();
    return search;
  }

  async updatePopularSearch(id: string, updateSearch: Partial<InsertPopularSearch>): Promise<PopularSearch | undefined> {
    const [search] = await db
      .update(popularSearches)
      .set({ ...updateSearch, updatedAt: new Date() })
      .where(eq(popularSearches.id, id))
      .returning();
    return search || undefined;
  }

  async deletePopularSearch(id: string): Promise<void> {
    await db.delete(popularSearches).where(eq(popularSearches.id, id));
  }

  async seedPopularSearches(): Promise<{ created: number; skipped: number }> {
    // Check if already seeded
    const existing = await db.select().from(popularSearches).limit(1);
    if (existing.length > 0) {
      return { created: 0, skipped: 0 };
    }

    // Seed data - from Home.tsx (root_home) and RVHome.tsx (rv_home, etc.)
    const seedData: InsertPopularSearch[] = [
      // Root Home - mixed verticals
      { name: "Grand Design RVs", url: "/rv/search?q=Grand+Design", zone: "root_home", vertical: "rv", sortOrder: 1 },
      { name: "Keystone RVs", url: "/rv/search?q=Keystone", zone: "root_home", vertical: "rv", sortOrder: 2 },
      { name: "Forest River RVs", url: "/rv/search?q=Forest+River", zone: "root_home", vertical: "rv", sortOrder: 3 },
      { name: "Fifth Wheels", url: "/rv/search?rvType=fifth-wheel", zone: "root_home", vertical: "rv", sortOrder: 4 },
      { name: "Class A Motorhomes", url: "/rv/search?rvType=class-a-motorhome", zone: "root_home", vertical: "rv", sortOrder: 5 },
      { name: "Class C Motorhomes", url: "/rv/search?rvType=class-c-motorhome", zone: "root_home", vertical: "rv", sortOrder: 6 },
      { name: "Travel Trailers", url: "/rv/search?rvType=travel-trailer", zone: "root_home", vertical: "rv", sortOrder: 7 },
      { name: "Winnebago RVs", url: "/rv/search?q=Winnebago", zone: "root_home", vertical: "rv", sortOrder: 8 },
      { name: "Center Console Boats", url: "/boat/search?boatType=center-console", zone: "root_home", vertical: "boat", sortOrder: 9 },
      { name: "Bowrider Boats", url: "/boat/search?boatType=bowrider", zone: "root_home", vertical: "boat", sortOrder: 10 },
      { name: "Chevrolet Vehicles", url: "/auto/search?q=Chevrolet", zone: "root_home", vertical: "auto", sortOrder: 11 },
      { name: "Ford Vehicles", url: "/auto/search?q=Ford", zone: "root_home", vertical: "auto", sortOrder: 12 },
      { name: "Toyota Vehicles", url: "/auto/search?q=Toyota", zone: "root_home", vertical: "auto", sortOrder: 13 },
      { name: "Jeep SUVs", url: "/auto/search?q=Jeep", zone: "root_home", vertical: "auto", sortOrder: 14 },
      { name: "Can-Am ATVs", url: "/atv/search?q=Can-Am", zone: "root_home", vertical: "atv", sortOrder: 15 },
      { name: "Polaris ATVs", url: "/atv/search?q=Polaris", zone: "root_home", vertical: "atv", sortOrder: 16 },
      { name: "Kawasaki Motorcycles", url: "/cycle/search?q=Kawasaki", zone: "root_home", vertical: "cycle", sortOrder: 17 },
      { name: "Yamaha Motorcycles", url: "/cycle/search?q=Yamaha", zone: "root_home", vertical: "cycle", sortOrder: 18 },

      // RV Home
      { name: "Forest River RVs", url: "/rv/search?q=Forest+River", zone: "rv_home", vertical: "rv", sortOrder: 1 },
      { name: "Keystone RVs", url: "/rv/search?q=Keystone", zone: "rv_home", vertical: "rv", sortOrder: 2 },
      { name: "Grand Design RVs", url: "/rv/search?q=Grand+Design", zone: "rv_home", vertical: "rv", sortOrder: 3 },
      { name: "Coachmen RVs", url: "/rv/search?q=Coachmen", zone: "rv_home", vertical: "rv", sortOrder: 4 },
      { name: "Jayco RVs", url: "/rv/search?q=Jayco", zone: "rv_home", vertical: "rv", sortOrder: 5 },
      { name: "Travel Trailers", url: "/rv/search?rvType=travel-trailer", zone: "rv_home", vertical: "rv", sortOrder: 6 },
      { name: "Fifth Wheels", url: "/rv/search?rvType=fifth-wheel", zone: "rv_home", vertical: "rv", sortOrder: 7 },
      { name: "Class A Motorhomes", url: "/rv/search?rvType=class-a-motorhome", zone: "rv_home", vertical: "rv", sortOrder: 8 },
      { name: "Class C Motorhomes", url: "/rv/search?rvType=class-c-motorhome", zone: "rv_home", vertical: "rv", sortOrder: 9 },
      { name: "Class B Motorhomes", url: "/rv/search?rvType=class-b-motorhome", zone: "rv_home", vertical: "rv", sortOrder: 10 },
      { name: "Winnebago RVs", url: "/rv/search?q=Winnebago", zone: "rv_home", vertical: "rv", sortOrder: 11 },
      { name: "Tiffin Motorhomes", url: "/rv/search?q=Tiffin", zone: "rv_home", vertical: "rv", sortOrder: 12 },
      { name: "Airstream Trailers", url: "/rv/search?q=Airstream", zone: "rv_home", vertical: "rv", sortOrder: 13 },
      { name: "Class A Under $150k", url: "/rv/search?rvType=class-a-motorhome&maxPrice=150000", zone: "rv_home", vertical: "rv", sortOrder: 14 },
      { name: "Fifth Wheels Under $75k", url: "/rv/search?rvType=fifth-wheel&maxPrice=75000", zone: "rv_home", vertical: "rv", sortOrder: 15 },

      // Boat Home
      { name: "Center Console Boats", url: "/boat/search?boatType=center-console", zone: "boat_home", vertical: "boat", sortOrder: 1 },
      { name: "Bowrider Boats", url: "/boat/search?boatType=bowrider", zone: "boat_home", vertical: "boat", sortOrder: 2 },
      { name: "PWC", url: "/boat/search?boatType=personal-watercraft", zone: "boat_home", vertical: "boat", sortOrder: 3 },
      { name: "Bay Boats", url: "/boat/search?boatType=bay-boat", zone: "boat_home", vertical: "boat", sortOrder: 4 },
      { name: "Deck Boats", url: "/boat/search?boatType=deck-boat", zone: "boat_home", vertical: "boat", sortOrder: 5 },
      { name: "Pontoon Boats", url: "/boat/search?boatType=pontoon", zone: "boat_home", vertical: "boat", sortOrder: 6 },
      { name: "Yamaha Boats", url: "/boat/search?q=Yamaha", zone: "boat_home", vertical: "boat", sortOrder: 7 },
      { name: "Key West Boats", url: "/boat/search?q=Key+West", zone: "boat_home", vertical: "boat", sortOrder: 8 },

      // Auto Home
      { name: "Chevrolet Vehicles", url: "/auto/search?q=Chevrolet", zone: "auto_home", vertical: "auto", sortOrder: 1 },
      { name: "Ford Vehicles", url: "/auto/search?q=Ford", zone: "auto_home", vertical: "auto", sortOrder: 2 },
      { name: "Toyota Vehicles", url: "/auto/search?q=Toyota", zone: "auto_home", vertical: "auto", sortOrder: 3 },
      { name: "Jeep SUVs", url: "/auto/search?q=Jeep", zone: "auto_home", vertical: "auto", sortOrder: 4 },
      { name: "RAM Trucks", url: "/auto/search?q=RAM", zone: "auto_home", vertical: "auto", sortOrder: 5 },
      { name: "Honda Vehicles", url: "/auto/search?q=Honda", zone: "auto_home", vertical: "auto", sortOrder: 6 },

      // Cycle Home
      { name: "Kawasaki Motorcycles", url: "/cycle/search?q=Kawasaki", zone: "cycle_home", vertical: "cycle", sortOrder: 1 },
      { name: "Yamaha Motorcycles", url: "/cycle/search?q=Yamaha", zone: "cycle_home", vertical: "cycle", sortOrder: 2 },
      { name: "Harley-Davidson", url: "/cycle/search?q=Harley-Davidson", zone: "cycle_home", vertical: "cycle", sortOrder: 3 },
      { name: "Honda Motorcycles", url: "/cycle/search?q=Honda", zone: "cycle_home", vertical: "cycle", sortOrder: 4 },
      { name: "Suzuki Motorcycles", url: "/cycle/search?q=Suzuki", zone: "cycle_home", vertical: "cycle", sortOrder: 5 },

      // ATV Home
      { name: "Can-Am ATVs", url: "/atv/search?q=Can-Am", zone: "atv_home", vertical: "atv", sortOrder: 1 },
      { name: "Polaris ATVs", url: "/atv/search?q=Polaris", zone: "atv_home", vertical: "atv", sortOrder: 2 },
      { name: "Yamaha ATVs", url: "/atv/search?q=Yamaha", zone: "atv_home", vertical: "atv", sortOrder: 3 },
      { name: "Honda ATVs", url: "/atv/search?q=Honda", zone: "atv_home", vertical: "atv", sortOrder: 4 },
      { name: "Kawasaki ATVs", url: "/atv/search?q=Kawasaki", zone: "atv_home", vertical: "atv", sortOrder: 5 },

      // Snowmobile Home
      { name: "Ski-Doo Snowmobiles", url: "/snowmobile/search?q=Ski-Doo", zone: "snowmobile_home", vertical: "snowmobile", sortOrder: 1 },
      { name: "Polaris Snowmobiles", url: "/snowmobile/search?q=Polaris", zone: "snowmobile_home", vertical: "snowmobile", sortOrder: 2 },
      { name: "Arctic Cat Snowmobiles", url: "/snowmobile/search?q=Arctic+Cat", zone: "snowmobile_home", vertical: "snowmobile", sortOrder: 3 },
      { name: "Yamaha Snowmobiles", url: "/snowmobile/search?q=Yamaha", zone: "snowmobile_home", vertical: "snowmobile", sortOrder: 4 },
    ];

    await db.insert(popularSearches).values(seedData);
    return { created: seedData.length, skipped: 0 };
  }

  // AI Popular Search Suggestion operations
  async getAiSuggestion(id: string): Promise<AiPopularSearchSuggestion | undefined> {
    const [suggestion] = await db.select().from(aiPopularSearchSuggestions).where(eq(aiPopularSearchSuggestions.id, id));
    return suggestion || undefined;
  }

  async getAllAiSuggestions(): Promise<AiPopularSearchSuggestion[]> {
    return await db.select().from(aiPopularSearchSuggestions).orderBy(desc(aiPopularSearchSuggestions.createdAt));
  }

  async getAiSuggestionsByVertical(vertical: string): Promise<AiPopularSearchSuggestion[]> {
    return await db.select().from(aiPopularSearchSuggestions)
      .where(eq(aiPopularSearchSuggestions.vertical, vertical))
      .orderBy(desc(aiPopularSearchSuggestions.trendScore));
  }

  async getAiSuggestionsByStatus(status: string): Promise<AiPopularSearchSuggestion[]> {
    return await db.select().from(aiPopularSearchSuggestions)
      .where(eq(aiPopularSearchSuggestions.status, status))
      .orderBy(desc(aiPopularSearchSuggestions.createdAt));
  }

  async createAiSuggestion(insertSuggestion: InsertAiPopularSearchSuggestion): Promise<AiPopularSearchSuggestion> {
    const [suggestion] = await db.insert(aiPopularSearchSuggestions).values(insertSuggestion).returning();
    return suggestion;
  }

  async updateAiSuggestion(id: string, updateSuggestion: Partial<InsertAiPopularSearchSuggestion>): Promise<AiPopularSearchSuggestion | undefined> {
    const [suggestion] = await db.update(aiPopularSearchSuggestions)
      .set(updateSuggestion)
      .where(eq(aiPopularSearchSuggestions.id, id))
      .returning();
    return suggestion || undefined;
  }

  async deleteAiSuggestion(id: string): Promise<void> {
    await db.delete(aiPopularSearchSuggestions).where(eq(aiPopularSearchSuggestions.id, id));
  }

  async clearAiSuggestionsByVertical(vertical: string): Promise<void> {
    await db.delete(aiPopularSearchSuggestions).where(eq(aiPopularSearchSuggestions.vertical, vertical));
  }

  // Collection Box operations (Amazon-style curated displays)
  async getCollectionBox(id: string): Promise<CollectionBox | undefined> {
    const [box] = await db.select().from(collectionBoxes).where(eq(collectionBoxes.id, id));
    return box || undefined;
  }

  async getAllCollectionBoxes(): Promise<CollectionBox[]> {
    return await db.select().from(collectionBoxes).orderBy(collectionBoxes.displayZone, collectionBoxes.sortOrder);
  }

  async getCollectionBoxesByZone(zone: string): Promise<CollectionBox[]> {
    return await db
      .select()
      .from(collectionBoxes)
      .where(eq(collectionBoxes.displayZone, zone))
      .orderBy(collectionBoxes.sortOrder);
  }

  async getActiveCollectionBoxesByZone(zone: string): Promise<CollectionBox[]> {
    return await db
      .select()
      .from(collectionBoxes)
      .where(and(eq(collectionBoxes.displayZone, zone), eq(collectionBoxes.isActive, true)))
      .orderBy(collectionBoxes.sortOrder);
  }

  async createCollectionBox(insertBox: InsertCollectionBox): Promise<CollectionBox> {
    const [box] = await db.insert(collectionBoxes).values(insertBox).returning();
    return box;
  }

  async updateCollectionBox(id: string, updates: Partial<InsertCollectionBox>): Promise<CollectionBox | undefined> {
    const [box] = await db
      .update(collectionBoxes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(collectionBoxes.id, id))
      .returning();
    return box || undefined;
  }

  async deleteCollectionBox(id: string): Promise<void> {
    await db.delete(collectionBoxes).where(eq(collectionBoxes.id, id));
  }

  // Creative operations
  async getCreative(id: string): Promise<Creative | undefined> {
    const [creative] = await db.select().from(creatives).where(eq(creatives.id, id));
    return creative || undefined;
  }

  async getCreativesByLineItem(lineItemId: string): Promise<Creative[]> {
    return await db.select().from(creatives).where(eq(creatives.lineItemId, lineItemId));
  }

  async createCreative(insertCreative: InsertCreative): Promise<Creative> {
    const [creative] = await db.insert(creatives).values(insertCreative).returning();
    return creative;
  }

  async updateCreative(id: string, updateCreative: Partial<InsertCreative>): Promise<Creative | undefined> {
    const [creative] = await db.update(creatives).set(updateCreative).where(eq(creatives.id, id)).returning();
    return creative || undefined;
  }

  async deleteCreative(id: string): Promise<void> {
    await db.delete(creatives).where(eq(creatives.id, id));
  }

  // Ad Metrics operations
  async recordImpression(zoneId: string, lineItemId: string, creativeId: string): Promise<void> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Try to update existing record, insert if not exists
    const existing = await db
      .select()
      .from(adMetricsDaily)
      .where(
        and(
          eq(adMetricsDaily.date, today),
          eq(adMetricsDaily.zoneId, zoneId),
          eq(adMetricsDaily.lineItemId, lineItemId),
          eq(adMetricsDaily.creativeId, creativeId)
        )
      );

    if (existing.length > 0) {
      await db
        .update(adMetricsDaily)
        .set({ impressions: sql`${adMetricsDaily.impressions} + 1` })
        .where(eq(adMetricsDaily.id, existing[0].id));
    } else {
      await db.insert(adMetricsDaily).values({
        date: today,
        zoneId,
        lineItemId,
        creativeId,
        impressions: 1,
      });
    }
  }

  async recordViewableImpression(zoneId: string, lineItemId: string, creativeId: string): Promise<void> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const existing = await db
      .select()
      .from(adMetricsDaily)
      .where(
        and(
          eq(adMetricsDaily.date, today),
          eq(adMetricsDaily.zoneId, zoneId),
          eq(adMetricsDaily.lineItemId, lineItemId),
          eq(adMetricsDaily.creativeId, creativeId)
        )
      );

    if (existing.length > 0) {
      await db
        .update(adMetricsDaily)
        .set({ viewableImpressions: sql`${adMetricsDaily.viewableImpressions} + 1` })
        .where(eq(adMetricsDaily.id, existing[0].id));
    } else {
      await db.insert(adMetricsDaily).values({
        date: today,
        zoneId,
        lineItemId,
        creativeId,
        viewableImpressions: 1,
      });
    }
  }

  async recordClick(zoneId: string, lineItemId: string, creativeId: string): Promise<void> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const existing = await db
      .select()
      .from(adMetricsDaily)
      .where(
        and(
          eq(adMetricsDaily.date, today),
          eq(adMetricsDaily.zoneId, zoneId),
          eq(adMetricsDaily.lineItemId, lineItemId),
          eq(adMetricsDaily.creativeId, creativeId)
        )
      );

    if (existing.length > 0) {
      await db
        .update(adMetricsDaily)
        .set({ clicks: sql`${adMetricsDaily.clicks} + 1` })
        .where(eq(adMetricsDaily.id, existing[0].id));
    } else {
      await db.insert(adMetricsDaily).values({
        date: today,
        zoneId,
        lineItemId,
        creativeId,
        clicks: 1,
      });
    }
  }

  async getMetricsByZone(zoneId: string, startDate: Date, endDate: Date): Promise<AdMetricsDaily[]> {
    return await db
      .select()
      .from(adMetricsDaily)
      .where(
        and(
          eq(adMetricsDaily.zoneId, zoneId),
          sql`${adMetricsDaily.date} >= ${startDate}`,
          sql`${adMetricsDaily.date} <= ${endDate}`
        )
      )
      .orderBy(desc(adMetricsDaily.date));
  }

  // Ad Generation operations
  async getAdGeneration(id: string): Promise<AdGeneration | undefined> {
    const [adGeneration] = await db
      .select()
      .from(adGenerations)
      .where(eq(adGenerations.id, id));
    return adGeneration || undefined;
  }

  async getAllAdGenerations(): Promise<AdGeneration[]> {
    return await db
      .select()
      .from(adGenerations)
      .orderBy(desc(adGenerations.createdAt));
  }

  async createAdGeneration(adGeneration: InsertAdGeneration): Promise<AdGeneration> {
    const [newAdGeneration] = await db
      .insert(adGenerations)
      .values(adGeneration)
      .returning();
    return newAdGeneration;
  }

  async updateAdGeneration(id: string, adGeneration: Partial<InsertAdGeneration>): Promise<AdGeneration | undefined> {
    const [updated] = await db
      .update(adGenerations)
      .set({ ...adGeneration, updatedAt: new Date() })
      .where(eq(adGenerations.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteAdGeneration(id: string): Promise<void> {
    await db.delete(adGenerations).where(eq(adGenerations.id, id));
  }

  // Banner Template operations
  async getBannerTemplate(id: string): Promise<BannerTemplate | undefined> {
    const [template] = await db
      .select()
      .from(bannerTemplates)
      .where(eq(bannerTemplates.id, id));
    return template || undefined;
  }

  async getAllBannerTemplates(): Promise<BannerTemplate[]> {
    return await db
      .select()
      .from(bannerTemplates)
      .where(eq(bannerTemplates.status, "active"))
      .orderBy(bannerTemplates.sortOrder, bannerTemplates.category);
  }

  async getBannerTemplatesBySize(width: number, height: number): Promise<BannerTemplate[]> {
    return await db
      .select()
      .from(bannerTemplates)
      .where(
        and(
          eq(bannerTemplates.width, width),
          eq(bannerTemplates.height, height),
          eq(bannerTemplates.status, "active")
        )
      )
      .orderBy(bannerTemplates.sortOrder);
  }

  async getBannerTemplatesByCategory(category: string): Promise<BannerTemplate[]> {
    return await db
      .select()
      .from(bannerTemplates)
      .where(
        and(
          eq(bannerTemplates.category, category),
          eq(bannerTemplates.status, "active")
        )
      )
      .orderBy(bannerTemplates.sortOrder);
  }

  async createBannerTemplate(template: InsertBannerTemplate): Promise<BannerTemplate> {
    const [newTemplate] = await db
      .insert(bannerTemplates)
      .values(template)
      .returning();
    return newTemplate;
  }

  async updateBannerTemplate(id: string, template: Partial<InsertBannerTemplate>): Promise<BannerTemplate | undefined> {
    const [updated] = await db
      .update(bannerTemplates)
      .set({ ...template, updatedAt: new Date() })
      .where(eq(bannerTemplates.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteBannerTemplate(id: string): Promise<void> {
    await db.delete(bannerTemplates).where(eq(bannerTemplates.id, id));
  }

  async seedBannerTemplates(): Promise<void> {
    const existingTemplates = await db.select().from(bannerTemplates);
    if (existingTemplates.length >= 12) {
      console.log("[Banner Templates] Templates already exist, skipping seed");
      return;
    }
    
    // Clear any partial templates and reseed
    if (existingTemplates.length > 0) {
      await db.delete(bannerTemplates);
      console.log("[Banner Templates] Cleared existing templates for reseed");
    }

    const defaultTemplates: InsertBannerTemplate[] = [
      // ============================================
      // SET 1: CLASSIC - Clean lines, accent bars
      // ============================================
      // 728x90 Leaderboard
      {
        name: "Classic Leaderboard",
        description: "Clean professional design with accent bar",
        width: 728,
        height: 90,
        category: "leaderboard",
        overlayColor: "#1e3a5f",
        overlayOpacity: "0.85",
        overlayPosition: "full",
        layoutConfig: { designSet: "classic", logoPosition: "left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 22, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 20, y: 15, maxWidth: 100, maxHeight: 60 },
        ctaStyle: { fontSize: 13, padding: "8px 16px", borderRadius: 0, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#1e3a5f",
        secondaryColor: "#ffffff",
        accentColor: "#ff6b00",
        defaultHeadline: "Find Your Dream RV Today",
        defaultTagline: "Explore 10,000+ quality vehicles",
        defaultCta: "Browse Now",
        isDefault: true,
        sortOrder: 1,
        status: "active"
      },
      // 300x250 Rectangle
      {
        name: "Classic Rectangle",
        description: "Professional vertical layout with accent bar",
        width: 300,
        height: 250,
        category: "medium_rectangle",
        overlayColor: "#1e3a5f",
        overlayOpacity: "0.80",
        overlayPosition: "bottom",
        layoutConfig: { designSet: "classic", logoPosition: "top-left", textAlign: "left", ctaPosition: "bottom" },
        textLayers: [{ type: "headline", fontSize: 18, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 10, y: 10, maxWidth: 80, maxHeight: 40 },
        ctaStyle: { fontSize: 13, padding: "8px 18px", borderRadius: 0, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#1e3a5f",
        secondaryColor: "#ffffff",
        accentColor: "#ff6b00",
        defaultHeadline: "Adventure Awaits",
        defaultTagline: "Premium motorcycles for every rider",
        defaultCta: "Explore",
        isDefault: true,
        sortOrder: 2,
        status: "active"
      },
      // 320x50 Mobile Leaderboard
      {
        name: "Classic Mobile",
        description: "Compact professional mobile banner",
        width: 320,
        height: 50,
        category: "mobile_leaderboard",
        overlayColor: "#1e3a5f",
        overlayOpacity: "0.90",
        overlayPosition: "full",
        layoutConfig: { designSet: "classic", logoPosition: "left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 13, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 8, y: 7, maxWidth: 40, maxHeight: 35 },
        ctaStyle: { fontSize: 10, padding: "5px 10px", borderRadius: 0, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#1e3a5f",
        secondaryColor: "#ffffff",
        accentColor: "#ff6b00",
        defaultHeadline: "Best Deals on ATVs",
        defaultTagline: "",
        defaultCta: "Shop",
        isDefault: true,
        sortOrder: 3,
        status: "active"
      },
      // 320x100 Large Mobile
      {
        name: "Classic Large Mobile",
        description: "Clean mobile banner with accent",
        width: 320,
        height: 100,
        category: "mobile_banner",
        overlayColor: "#1e3a5f",
        overlayOpacity: "0.85",
        overlayPosition: "bottom",
        layoutConfig: { designSet: "classic", logoPosition: "top-left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 14, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 10, y: 8, maxWidth: 50, maxHeight: 30 },
        ctaStyle: { fontSize: 11, padding: "6px 12px", borderRadius: 0, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#1e3a5f",
        secondaryColor: "#ffffff",
        accentColor: "#ff6b00",
        defaultHeadline: "Winter Snowmobile Sale",
        defaultTagline: "Limited time offers",
        defaultCta: "Details",
        sortOrder: 4,
        status: "active"
      },

      // ============================================
      // SET 2: BOLD - Diagonal gradients, high contrast
      // ============================================
      // 728x90 Leaderboard
      {
        name: "Bold Leaderboard",
        description: "High-impact diagonal gradient design",
        width: 728,
        height: 90,
        category: "leaderboard",
        overlayColor: "#0d1b2a",
        overlayOpacity: "0.80",
        overlayPosition: "diagonal",
        layoutConfig: { designSet: "bold", logoPosition: "left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 24, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 15, y: 17, maxWidth: 90, maxHeight: 55 },
        ctaStyle: { fontSize: 14, padding: "10px 20px", borderRadius: 0, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#0d1b2a",
        secondaryColor: "#ffffff",
        accentColor: "#00e5a0",
        defaultHeadline: "Summer Boat Sale Event",
        defaultTagline: "Save up to 30% on select models",
        defaultCta: "Shop Sale",
        sortOrder: 5,
        status: "active"
      },
      // 300x250 Rectangle
      {
        name: "Bold Rectangle",
        description: "Dramatic diagonal overlay with strong contrast",
        width: 300,
        height: 250,
        category: "medium_rectangle",
        overlayColor: "#0d1b2a",
        overlayOpacity: "0.75",
        overlayPosition: "diagonal",
        layoutConfig: { designSet: "bold", logoPosition: "top-left", textAlign: "left", ctaPosition: "bottom" },
        textLayers: [{ type: "headline", fontSize: 20, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 12, y: 12, maxWidth: 70, maxHeight: 35 },
        ctaStyle: { fontSize: 12, padding: "8px 16px", borderRadius: 0, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#0d1b2a",
        secondaryColor: "#ffffff",
        accentColor: "#ff4757",
        defaultHeadline: "New Arrivals",
        defaultTagline: "2024 models now in stock",
        defaultCta: "View All",
        sortOrder: 6,
        status: "active"
      },
      // 320x50 Mobile Leaderboard
      {
        name: "Bold Mobile",
        description: "High-contrast mobile banner",
        width: 320,
        height: 50,
        category: "mobile_leaderboard",
        overlayColor: "#0d1b2a",
        overlayOpacity: "0.85",
        overlayPosition: "diagonal",
        layoutConfig: { designSet: "bold", logoPosition: "left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 13, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 8, y: 7, maxWidth: 40, maxHeight: 35 },
        ctaStyle: { fontSize: 10, padding: "5px 10px", borderRadius: 0, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#0d1b2a",
        secondaryColor: "#ffffff",
        accentColor: "#00e5a0",
        defaultHeadline: "Massive Savings Event",
        defaultTagline: "",
        defaultCta: "Save",
        sortOrder: 7,
        status: "active"
      },
      // 320x100 Large Mobile
      {
        name: "Bold Large Mobile",
        description: "Dramatic mobile banner with diagonal accent",
        width: 320,
        height: 100,
        category: "mobile_banner",
        overlayColor: "#0d1b2a",
        overlayOpacity: "0.80",
        overlayPosition: "diagonal",
        layoutConfig: { designSet: "bold", logoPosition: "top-left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 15, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 10, y: 8, maxWidth: 50, maxHeight: 30 },
        ctaStyle: { fontSize: 11, padding: "6px 14px", borderRadius: 0, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#0d1b2a",
        secondaryColor: "#ffffff",
        accentColor: "#ff4757",
        defaultHeadline: "Limited Time Offer",
        defaultTagline: "Don't miss out",
        defaultCta: "Act Now",
        sortOrder: 8,
        status: "active"
      },

      // ============================================
      // SET 3: CURVED - Rounded elements, wave accents
      // ============================================
      // 728x90 Leaderboard
      {
        name: "Curved Leaderboard",
        description: "Modern design with curved wave accent",
        width: 728,
        height: 90,
        category: "leaderboard",
        overlayColor: "#2d3436",
        overlayOpacity: "0.75",
        overlayPosition: "wave",
        layoutConfig: { designSet: "curved", logoPosition: "left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 22, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 20, y: 15, maxWidth: 100, maxHeight: 60 },
        ctaStyle: { fontSize: 13, padding: "8px 18px", borderRadius: 20, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#2d3436",
        secondaryColor: "#ffffff",
        accentColor: "#6c5ce7",
        defaultHeadline: "Luxury Auto Collection",
        defaultTagline: "Premium vehicles, premium service",
        defaultCta: "Discover",
        sortOrder: 9,
        status: "active"
      },
      // 300x250 Rectangle
      {
        name: "Curved Rectangle",
        description: "Elegant curved overlay with smooth transitions",
        width: 300,
        height: 250,
        category: "medium_rectangle",
        overlayColor: "#2d3436",
        overlayOpacity: "0.70",
        overlayPosition: "wave",
        layoutConfig: { designSet: "curved", logoPosition: "top-left", textAlign: "left", ctaPosition: "bottom" },
        textLayers: [{ type: "headline", fontSize: 18, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 12, y: 12, maxWidth: 75, maxHeight: 38 },
        ctaStyle: { fontSize: 12, padding: "8px 20px", borderRadius: 20, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#2d3436",
        secondaryColor: "#ffffff",
        accentColor: "#00cec9",
        defaultHeadline: "Ride in Style",
        defaultTagline: "Explore our premium selection",
        defaultCta: "View Now",
        sortOrder: 10,
        status: "active"
      },
      // 320x50 Mobile Leaderboard
      {
        name: "Curved Mobile",
        description: "Smooth curved mobile banner",
        width: 320,
        height: 50,
        category: "mobile_leaderboard",
        overlayColor: "#2d3436",
        overlayOpacity: "0.80",
        overlayPosition: "wave",
        layoutConfig: { designSet: "curved", logoPosition: "left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 12, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 8, y: 7, maxWidth: 40, maxHeight: 35 },
        ctaStyle: { fontSize: 9, padding: "5px 12px", borderRadius: 12, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#2d3436",
        secondaryColor: "#ffffff",
        accentColor: "#6c5ce7",
        defaultHeadline: "Elegant Rides Await",
        defaultTagline: "",
        defaultCta: "See More",
        sortOrder: 11,
        status: "active"
      },
      // 320x100 Large Mobile
      {
        name: "Curved Large Mobile",
        description: "Flowing curved design for mobile",
        width: 320,
        height: 100,
        category: "mobile_banner",
        overlayColor: "#2d3436",
        overlayOpacity: "0.75",
        overlayPosition: "wave",
        layoutConfig: { designSet: "curved", logoPosition: "top-left", textAlign: "left", ctaPosition: "right" },
        textLayers: [{ type: "headline", fontSize: 14, fontWeight: "bold", color: "#ffffff" }],
        logoPlacement: { x: 10, y: 8, maxWidth: 50, maxHeight: 30 },
        ctaStyle: { fontSize: 10, padding: "6px 14px", borderRadius: 16, fontWeight: "bold" },
        fontFamily: "Inter",
        primaryColor: "#2d3436",
        secondaryColor: "#ffffff",
        accentColor: "#00cec9",
        defaultHeadline: "Premium Experience",
        defaultTagline: "Quality you can trust",
        defaultCta: "Learn More",
        sortOrder: 12,
        status: "active"
      }
    ];

    for (const template of defaultTemplates) {
      await db.insert(bannerTemplates).values(template);
    }
    console.log(`[Banner Templates] Seeded ${defaultTemplates.length} default templates`);
  }

  // Attribute Definition operations
  async getAttributeDefinition(id: string): Promise<AttributeDefinition | undefined> {
    const [attributeDefinition] = await db
      .select()
      .from(attributeDefinitions)
      .where(eq(attributeDefinitions.id, id));
    return attributeDefinition || undefined;
  }

  async getAttributeDefinitionByName(name: string): Promise<AttributeDefinition | undefined> {
    const [attributeDefinition] = await db
      .select()
      .from(attributeDefinitions)
      .where(eq(attributeDefinitions.name, name));
    return attributeDefinition || undefined;
  }

  async getAllAttributeDefinitions(): Promise<AttributeDefinition[]> {
    return await db
      .select()
      .from(attributeDefinitions)
      .orderBy(desc(attributeDefinitions.createdAt));
  }

  async createAttributeDefinition(insertAttributeDefinition: InsertAttributeDefinition): Promise<AttributeDefinition> {
    const [attributeDefinition] = await db
      .insert(attributeDefinitions)
      .values(insertAttributeDefinition)
      .returning();
    return attributeDefinition;
  }

  async updateAttributeDefinition(id: string, updateData: Partial<InsertAttributeDefinition>): Promise<AttributeDefinition | undefined> {
    const [updated] = await db
      .update(attributeDefinitions)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(attributeDefinitions.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteAttributeDefinition(id: string): Promise<void> {
    await db.delete(attributeDefinitions).where(eq(attributeDefinitions.id, id));
  }

  // Vehicle Extended Attribute operations
  async getVehicleExtendedAttributes(vehicleId: string): Promise<any[]> {
    const results = await db
      .select({
        id: vehicleExtendedAttributes.id,
        vehicleId: vehicleExtendedAttributes.vehicleId,
        attributeId: vehicleExtendedAttributes.attributeId,
        value: vehicleExtendedAttributes.value,
        definition: {
          id: attributeDefinitions.id,
          name: attributeDefinitions.name,
          label: attributeDefinitions.label,
          dataType: attributeDefinitions.dataType,
          description: attributeDefinitions.description,
        }
      })
      .from(vehicleExtendedAttributes)
      .leftJoin(attributeDefinitions, eq(vehicleExtendedAttributes.attributeId, attributeDefinitions.id))
      .where(eq(vehicleExtendedAttributes.vehicleId, vehicleId));
    
    return results;
  }

  async getVehicleExtendedAttributesByVehicle(vehicleId: string): Promise<VehicleExtendedAttribute[]> {
    return await db
      .select()
      .from(vehicleExtendedAttributes)
      .where(eq(vehicleExtendedAttributes.vehicleId, vehicleId));
  }

  async getVehicleExtendedAttribute(vehicleId: string, attributeId: string): Promise<VehicleExtendedAttribute | undefined> {
    const [attribute] = await db
      .select()
      .from(vehicleExtendedAttributes)
      .where(
        and(
          eq(vehicleExtendedAttributes.vehicleId, vehicleId),
          eq(vehicleExtendedAttributes.attributeId, attributeId)
        )
      );
    return attribute || undefined;
  }

  async upsertVehicleExtendedAttribute(insertVehicleExtendedAttribute: InsertVehicleExtendedAttribute): Promise<VehicleExtendedAttribute> {
    // Check if already exists
    const existing = await this.getVehicleExtendedAttribute(
      insertVehicleExtendedAttribute.vehicleId,
      insertVehicleExtendedAttribute.attributeId
    );

    if (existing) {
      // Update existing
      const [updated] = await db
        .update(vehicleExtendedAttributes)
        .set({ 
          value: insertVehicleExtendedAttribute.value,
          updatedAt: new Date()
        })
        .where(eq(vehicleExtendedAttributes.id, existing.id))
        .returning();
      return updated;
    } else {
      // Insert new
      const [created] = await db
        .insert(vehicleExtendedAttributes)
        .values(insertVehicleExtendedAttribute)
        .returning();
      return created;
    }
  }

  async deleteVehicleExtendedAttributesByVehicle(vehicleId: string): Promise<void> {
    await db
      .delete(vehicleExtendedAttributes)
      .where(eq(vehicleExtendedAttributes.vehicleId, vehicleId));
  }

  // Mapping Dictionary operations
  async getMappingDictionaryBySourceField(sourceFieldName: string, feedType?: string): Promise<MappingDictionary[]> {
    if (feedType) {
      return await db
        .select()
        .from(mappingDictionary)
        .where(and(
          eq(mappingDictionary.sourceFieldName, sourceFieldName),
          eq(mappingDictionary.feedType, feedType)
        ))
        .orderBy(desc(mappingDictionary.usageCount));
    }
    
    return await db
      .select()
      .from(mappingDictionary)
      .where(eq(mappingDictionary.sourceFieldName, sourceFieldName))
      .orderBy(desc(mappingDictionary.usageCount));
  }

  async getMappingDictionaryByTargetField(targetField: string): Promise<MappingDictionary[]> {
    return await db
      .select()
      .from(mappingDictionary)
      .where(eq(mappingDictionary.targetField, targetField))
      .orderBy(desc(mappingDictionary.usageCount));
  }

  async upsertMappingDictionary(sourceFieldName: string, targetField: string, feedType?: string): Promise<MappingDictionary> {
    // Try to find existing mapping
    const [existing] = await db
      .select()
      .from(mappingDictionary)
      .where(
        and(
          eq(mappingDictionary.sourceFieldName, sourceFieldName),
          eq(mappingDictionary.targetField, targetField)
        )
      );

    if (existing) {
      // Update usage count and lastUsedAt
      const [updated] = await db
        .update(mappingDictionary)
        .set({
          usageCount: sql`${mappingDictionary.usageCount} + 1`,
          lastUsedAt: new Date(),
        })
        .where(eq(mappingDictionary.id, existing.id))
        .returning();
      return updated;
    } else {
      // Insert new mapping
      const [created] = await db
        .insert(mappingDictionary)
        .values({
          sourceFieldName,
          targetField,
          feedType: feedType as any,
          usageCount: 1,
          confidence: "1.00",
        })
        .returning();
      return created;
    }
  }

  async getAllMappingDictionary(): Promise<MappingDictionary[]> {
    return await db
      .select()
      .from(mappingDictionary)
      .orderBy(desc(mappingDictionary.usageCount), desc(mappingDictionary.lastUsedAt));
  }

  async getAllColumnMappingsWithFeedType(): Promise<Array<{ sourceColumn: string; targetField: string; feedType: string }>> {
    const results = await db
      .select({
        sourceColumn: columnMappings.sourceColumn,
        targetField: columnMappings.targetField,
        feedType: feedConfigs.feedType,
      })
      .from(columnMappings)
      .innerJoin(feedConfigs, eq(columnMappings.feedConfigId, feedConfigs.id));
    
    // Filter out null targetFields
    return results.filter(r => r.targetField !== null) as Array<{ sourceColumn: string; targetField: string; feedType: string }>;
  }

  // User account operations
  async updateUser(id: string, user: Partial<InsertUser>): Promise<User> {
    const [updated] = await db
      .update(users)
      .set(user)
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async getLeadsByUserId(userId: string): Promise<Lead[]> {
    return await db
      .select()
      .from(leads)
      .where(eq(leads.userId, userId))
      .orderBy(desc(leads.createdAt));
  }

  // Saved Vehicle operations
  async getSavedVehicle(id: string): Promise<SavedVehicle | undefined> {
    const [savedVehicle] = await db
      .select()
      .from(savedVehicles)
      .where(eq(savedVehicles.id, id));
    return savedVehicle || undefined;
  }

  async getSavedVehiclesByUserId(userId: string): Promise<Array<SavedVehicle & { vehicle: any }>> {
    const results = await db
      .select({
        id: savedVehicles.id,
        userId: savedVehicles.userId,
        vehicleId: savedVehicles.vehicleId,
        notes: savedVehicles.notes,
        createdAt: savedVehicles.createdAt,
        vehicle: {
          ...getTableColumns(vehicles),
          city: dealers.city,
          state: dealers.state,
          dealerName: dealers.name,
        },
      })
      .from(savedVehicles)
      .innerJoin(vehicles, eq(savedVehicles.vehicleId, vehicles.id))
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(savedVehicles.userId, userId))
      .orderBy(desc(savedVehicles.createdAt));
    
    return results as any;
  }

  async getSavedVehicleByUserAndVehicle(userId: string, vehicleId: string): Promise<SavedVehicle | undefined> {
    const [savedVehicle] = await db
      .select()
      .from(savedVehicles)
      .where(
        and(
          eq(savedVehicles.userId, userId),
          eq(savedVehicles.vehicleId, vehicleId)
        )
      );
    return savedVehicle || undefined;
  }

  async createSavedVehicle(savedVehicle: InsertSavedVehicle): Promise<SavedVehicle> {
    const [created] = await db
      .insert(savedVehicles)
      .values(savedVehicle)
      .returning();
    return created;
  }

  async deleteSavedVehicle(id: string): Promise<void> {
    await db.delete(savedVehicles).where(eq(savedVehicles.id, id));
  }

  async incrementVehicleSaves(vehicleId: string): Promise<void> {
    await db
      .update(vehicles)
      .set({ saves: sql`COALESCE(${vehicles.saves}, 0) + 1` })
      .where(eq(vehicles.id, vehicleId));
  }

  async decrementVehicleSaves(vehicleId: string): Promise<void> {
    await db
      .update(vehicles)
      .set({ saves: sql`GREATEST(COALESCE(${vehicles.saves}, 0) - 1, 0)` })
      .where(eq(vehicles.id, vehicleId));
  }

  async incrementVehicleViews(vehicleId: string): Promise<void> {
    await db
      .update(vehicles)
      .set({ views: sql`COALESCE(${vehicles.views}, 0) + 1` })
      .where(eq(vehicles.id, vehicleId));
  }

  // Saved Search operations
  async getSavedSearch(id: string): Promise<SavedSearch | undefined> {
    const [savedSearch] = await db
      .select()
      .from(savedSearches)
      .where(eq(savedSearches.id, id));
    return savedSearch || undefined;
  }

  async getSavedSearchesByUserId(userId: string): Promise<SavedSearch[]> {
    return await db
      .select()
      .from(savedSearches)
      .where(eq(savedSearches.userId, userId))
      .orderBy(desc(savedSearches.updatedAt));
  }

  async createSavedSearch(savedSearch: InsertSavedSearch): Promise<SavedSearch> {
    const [created] = await db
      .insert(savedSearches)
      .values(savedSearch)
      .returning();
    return created;
  }

  async updateSavedSearch(id: string, savedSearch: Partial<InsertSavedSearch>): Promise<SavedSearch> {
    const [updated] = await db
      .update(savedSearches)
      .set({ ...savedSearch, updatedAt: new Date() })
      .where(eq(savedSearches.id, id))
      .returning();
    return updated;
  }

  async deleteSavedSearch(id: string): Promise<void> {
    await db.delete(savedSearches).where(eq(savedSearches.id, id));
  }

  // Viewing History operations
  async getViewingHistoryByUserId(userId: string, limit: number = 50): Promise<Array<ViewingHistory & { vehicle: any }>> {
    const results = await db
      .select({
        id: viewingHistory.id,
        userId: viewingHistory.userId,
        vehicleId: viewingHistory.vehicleId,
        viewedAt: viewingHistory.viewedAt,
        vehicle: {
          ...getTableColumns(vehicles),
          city: dealers.city,
          state: dealers.state,
          dealerName: dealers.name,
        },
      })
      .from(viewingHistory)
      .innerJoin(vehicles, eq(viewingHistory.vehicleId, vehicles.id))
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(viewingHistory.userId, userId))
      .orderBy(desc(viewingHistory.viewedAt))
      .limit(limit);
    
    return results as any;
  }

  async getRecentViewingHistory(userId: string, vehicleId: string, minutesAgo: number): Promise<ViewingHistory | undefined> {
    const cutoffTime = new Date(Date.now() - minutesAgo * 60 * 1000);
    
    const [recent] = await db
      .select()
      .from(viewingHistory)
      .where(
        and(
          eq(viewingHistory.userId, userId),
          eq(viewingHistory.vehicleId, vehicleId),
          sql`${viewingHistory.viewedAt} > ${cutoffTime}`
        )
      )
      .orderBy(desc(viewingHistory.viewedAt))
      .limit(1);
    
    return recent || undefined;
  }

  async createViewingHistory(history: InsertViewingHistory): Promise<ViewingHistory> {
    const [created] = await db
      .insert(viewingHistory)
      .values(history)
      .returning();
    return created;
  }

  // Zipcode Management operations
  async updateUserZipcode(userId: string, zipcode: string): Promise<void> {
    await db
      .update(users)
      .set({ zipcode })
      .where(eq(users.id, userId));
  }

  async getIpZipcode(ipAddress: string): Promise<{ zipcode: string } | undefined> {
    const [result] = await db
      .select()
      .from(ipZipcodeMapping)
      .where(eq(ipZipcodeMapping.ipAddress, ipAddress));
    
    if (result) {
      // Update last used timestamp
      await db
        .update(ipZipcodeMapping)
        .set({ lastUsed: new Date() })
        .where(eq(ipZipcodeMapping.ipAddress, ipAddress));
      
      return { zipcode: result.zipcode };
    }
    
    return undefined;
  }

  async saveIpZipcode(ipAddress: string, zipcode: string): Promise<void> {
    const existing = await db
      .select()
      .from(ipZipcodeMapping)
      .where(eq(ipZipcodeMapping.ipAddress, ipAddress));
    
    if (existing.length > 0) {
      // Update existing mapping
      await db
        .update(ipZipcodeMapping)
        .set({ zipcode, lastUsed: new Date() })
        .where(eq(ipZipcodeMapping.ipAddress, ipAddress));
    } else {
      // Create new mapping
      await db
        .insert(ipZipcodeMapping)
        .values({
          ipAddress,
          zipcode,
          lastUsed: new Date()
        });
    }
  }

  // Manufacturer operations
  async getManufacturer(id: string): Promise<Manufacturer | undefined> {
    const [manufacturer] = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.id, id));
    return manufacturer || undefined;
  }

  async getManufacturerBySlug(slug: string): Promise<Manufacturer | undefined> {
    const [manufacturer] = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.slug, slug));
    return manufacturer || undefined;
  }

  async getAllManufacturers(activeOnly?: boolean): Promise<Manufacturer[]> {
    const query = db.select().from(manufacturers);
    
    if (activeOnly) {
      return await query.where(eq(manufacturers.active, true)).orderBy(manufacturers.name);
    }
    
    return await query.orderBy(manufacturers.name);
  }

  async getFeaturedManufacturers(): Promise<Manufacturer[]> {
    return await db
      .select()
      .from(manufacturers)
      .where(and(eq(manufacturers.featured, true), eq(manufacturers.active, true)))
      .orderBy(manufacturers.name);
  }

  async createManufacturer(manufacturer: InsertManufacturer): Promise<Manufacturer> {
    const [created] = await db
      .insert(manufacturers)
      .values(manufacturer)
      .returning();
    return created;
  }

  async updateManufacturer(id: string, manufacturer: Partial<InsertManufacturer>): Promise<Manufacturer | undefined> {
    const [updated] = await db
      .update(manufacturers)
      .set({ ...manufacturer, updatedAt: new Date() })
      .where(eq(manufacturers.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteManufacturer(id: string): Promise<void> {
    await db.delete(manufacturers).where(eq(manufacturers.id, id));
  }

  // Price History operations
  async getVehiclePriceHistory(vehicleId: string): Promise<VehiclePriceHistory[]> {
    return await db
      .select()
      .from(vehiclePriceHistory)
      .where(eq(vehiclePriceHistory.vehicleId, vehicleId))
      .orderBy(desc(vehiclePriceHistory.recordedAt));
  }

  async recordPriceChange(
    vehicleId: string, 
    newPrice: string, 
    previousPrice: string | null, 
    retailPrice: string | null, 
    source: string
  ): Promise<VehiclePriceHistory> {
    const newPriceNum = parseFloat(newPrice) || 0;
    const prevPriceNum = previousPrice ? parseFloat(previousPrice) || 0 : null;
    
    let priceChange: string | null = null;
    let changePercent: string | null = null;
    
    if (prevPriceNum && prevPriceNum > 0) {
      priceChange = (newPriceNum - prevPriceNum).toFixed(2);
      changePercent = (((newPriceNum - prevPriceNum) / prevPriceNum) * 100).toFixed(2);
    }

    const [record] = await db
      .insert(vehiclePriceHistory)
      .values({
        vehicleId,
        advertisedPrice: newPrice,
        retailPrice,
        previousAdvertisedPrice: previousPrice,
        priceChange,
        changePercent,
        source
      })
      .returning();
    
    return record;
  }

  // =====================================================
  // BUILDBOARD - USER BOARDS OPERATIONS
  // =====================================================

  async getUserBoard(id: string): Promise<UserBoard | undefined> {
    const [board] = await db.select().from(userBoards).where(eq(userBoards.id, id));
    return board || undefined;
  }

  async getUserBoardBySlug(userId: string, slug: string): Promise<UserBoard | undefined> {
    const [board] = await db
      .select()
      .from(userBoards)
      .where(and(eq(userBoards.userId, userId), eq(userBoards.slug, slug)));
    return board || undefined;
  }

  async getUserBoardsByUserId(userId: string): Promise<UserBoard[]> {
    return await db
      .select()
      .from(userBoards)
      .where(eq(userBoards.userId, userId))
      .orderBy(userBoards.sortOrder, userBoards.createdAt);
  }

  async getPublicBoardsByUserId(userId: string): Promise<UserBoard[]> {
    return await db
      .select()
      .from(userBoards)
      .where(and(eq(userBoards.userId, userId), eq(userBoards.visibility, 'public')))
      .orderBy(userBoards.sortOrder, userBoards.createdAt);
  }

  async getOrCreateDefaultBoard(userId: string): Promise<UserBoard> {
    const [existing] = await db
      .select()
      .from(userBoards)
      .where(and(eq(userBoards.userId, userId), eq(userBoards.isDefault, true)));
    
    if (existing) return existing;

    const [created] = await db
      .insert(userBoards)
      .values({
        userId,
        name: 'Favorites',
        slug: 'favorites',
        isDefault: true,
        visibility: 'private',
        sortOrder: 0
      })
      .returning();
    
    return created;
  }

  async createUserBoard(board: InsertUserBoard): Promise<UserBoard> {
    const [created] = await db.insert(userBoards).values(board).returning();
    return created;
  }

  async updateUserBoard(id: string, board: UpdateUserBoard): Promise<UserBoard | undefined> {
    const [updated] = await db
      .update(userBoards)
      .set({ ...board, updatedAt: new Date() })
      .where(eq(userBoards.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteUserBoard(id: string): Promise<void> {
    await db.delete(userBoards).where(eq(userBoards.id, id));
  }

  async incrementBoardViewCount(id: string): Promise<void> {
    await db.execute(sql`UPDATE user_boards SET view_count = view_count + 1 WHERE id = ${id}`);
  }

  // =====================================================
  // BUILDBOARD - BOARD ITEMS OPERATIONS
  // =====================================================

  async getBoardItem(id: string): Promise<BoardItem | undefined> {
    const [item] = await db.select().from(boardItems).where(eq(boardItems.id, id));
    return item || undefined;
  }

  async getBoardItemsByBoardId(boardId: string): Promise<Array<BoardItem & { vehicle: Vehicle }>> {
    const items = await db
      .select()
      .from(boardItems)
      .innerJoin(vehicles, eq(boardItems.vehicleId, vehicles.id))
      .where(eq(boardItems.boardId, boardId))
      .orderBy(boardItems.position, boardItems.createdAt);
    
    return items.map(row => ({
      ...row.board_items,
      vehicle: row.vehicles
    }));
  }

  async getBoardItemByBoardAndVehicle(boardId: string, vehicleId: string): Promise<BoardItem | undefined> {
    const [item] = await db
      .select()
      .from(boardItems)
      .where(and(eq(boardItems.boardId, boardId), eq(boardItems.vehicleId, vehicleId)));
    return item || undefined;
  }

  async createBoardItem(item: InsertBoardItem): Promise<BoardItem> {
    const maxPosition = await db.execute(sql`SELECT COALESCE(MAX(position), 0) + 1 as next_pos FROM board_items WHERE board_id = ${item.boardId}`);
    const nextPosition = (maxPosition.rows[0] as any)?.next_pos || 0;
    
    const [created] = await db
      .insert(boardItems)
      .values({ ...item, position: nextPosition })
      .returning();
    return created;
  }

  async updateBoardItemPosition(id: string, position: number): Promise<void> {
    await db.update(boardItems).set({ position }).where(eq(boardItems.id, id));
  }

  async updateBoardItemNotes(id: string, notes: string): Promise<void> {
    await db.update(boardItems).set({ notes }).where(eq(boardItems.id, id));
  }

  async deleteBoardItem(id: string): Promise<void> {
    await db.delete(boardItems).where(eq(boardItems.id, id));
  }

  async moveBoardItemToBoard(itemId: string, newBoardId: string): Promise<void> {
    await db.update(boardItems).set({ boardId: newBoardId }).where(eq(boardItems.id, itemId));
  }

  async reorderBoardItems(boardId: string, itemIds: string[]): Promise<void> {
    for (let i = 0; i < itemIds.length; i++) {
      await db
        .update(boardItems)
        .set({ position: i })
        .where(and(eq(boardItems.id, itemIds[i]), eq(boardItems.boardId, boardId)));
    }
  }

  // =====================================================
  // BUILDBOARD - BOARD LIKES OPERATIONS
  // =====================================================

  async getBoardLike(boardId: string, userId: string): Promise<BoardLike | undefined> {
    const [like] = await db
      .select()
      .from(boardLikes)
      .where(and(eq(boardLikes.boardId, boardId), eq(boardLikes.userId, userId)));
    return like || undefined;
  }

  async createBoardLike(boardId: string, userId: string): Promise<void> {
    await db.insert(boardLikes).values({ boardId, userId }).onConflictDoNothing();
    await db.execute(sql`UPDATE user_boards SET like_count = like_count + 1 WHERE id = ${boardId}`);
  }

  async deleteBoardLike(boardId: string, userId: string): Promise<void> {
    await db.delete(boardLikes).where(and(eq(boardLikes.boardId, boardId), eq(boardLikes.userId, userId)));
    await db.execute(sql`UPDATE user_boards SET like_count = GREATEST(like_count - 1, 0) WHERE id = ${boardId}`);
  }

  // =====================================================
  // BUILDBOARD - USER FOLLOWERS OPERATIONS
  // =====================================================

  async getUserFollower(followerId: string, followingId: string): Promise<UserFollower | undefined> {
    const [follow] = await db
      .select()
      .from(userFollowers)
      .where(and(eq(userFollowers.followerId, followerId), eq(userFollowers.followingId, followingId)));
    return follow || undefined;
  }

  async getFollowersByUserId(userId: string): Promise<Array<{ user: User; createdAt: Date }>> {
    const followers = await db
      .select()
      .from(userFollowers)
      .innerJoin(users, eq(userFollowers.followerId, users.id))
      .where(eq(userFollowers.followingId, userId))
      .orderBy(desc(userFollowers.createdAt));
    
    return followers.map(row => ({
      user: row.users,
      createdAt: row.user_followers.createdAt
    }));
  }

  async getFollowingByUserId(userId: string): Promise<Array<{ user: User; createdAt: Date }>> {
    const following = await db
      .select()
      .from(userFollowers)
      .innerJoin(users, eq(userFollowers.followingId, users.id))
      .where(eq(userFollowers.followerId, userId))
      .orderBy(desc(userFollowers.createdAt));
    
    return following.map(row => ({
      user: row.users,
      createdAt: row.user_followers.createdAt
    }));
  }

  async createUserFollow(followerId: string, followingId: string): Promise<void> {
    await db.insert(userFollowers).values({ followerId, followingId }).onConflictDoNothing();
    await db.execute(sql`UPDATE users SET follower_count = follower_count + 1 WHERE id = ${followingId}`);
    await db.execute(sql`UPDATE users SET following_count = following_count + 1 WHERE id = ${followerId}`);
  }

  async deleteUserFollow(followerId: string, followingId: string): Promise<void> {
    await db.delete(userFollowers).where(and(eq(userFollowers.followerId, followerId), eq(userFollowers.followingId, followingId)));
    await db.execute(sql`UPDATE users SET follower_count = GREATEST(follower_count - 1, 0) WHERE id = ${followingId}`);
    await db.execute(sql`UPDATE users SET following_count = GREATEST(following_count - 1, 0) WHERE id = ${followerId}`);
  }

  // =====================================================
  // BUILDBOARD - PUBLIC PROFILE OPERATIONS
  // =====================================================

  async getUserByProfileSlug(slug: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.profileSlug, slug));
    return user || undefined;
  }

  async updateUserProfile(userId: string, profile: { 
    displayName?: string; 
    bio?: string; 
    profileSlug?: string; 
    isPublicProfile?: boolean; 
    websiteUrl?: string; 
    instagramHandle?: string; 
    youtubeHandle?: string; 
    tiktokHandle?: string 
  }): Promise<User> {
    const [updated] = await db.update(users).set(profile).where(eq(users.id, userId)).returning();
    return updated;
  }

  async getPublicProfiles(limit: number = 20): Promise<User[]> {
    return await db
      .select()
      .from(users)
      .where(eq(users.isPublicProfile, true))
      .orderBy(desc(users.followerCount))
      .limit(limit);
  }

  async getDiscoverBoards(limit: number = 20): Promise<Array<UserBoard & { user: User; itemCount: number }>> {
    const boards = await db.execute(sql`
      SELECT 
        ub.*,
        u.id as user_id,
        u.username,
        u.display_name,
        u.profile_slug,
        u.profile_image_url,
        u.bio,
        u.follower_count,
        COALESCE(COUNT(bi.id), 0)::int as item_count
      FROM user_boards ub
      INNER JOIN users u ON ub.user_id = u.id
      LEFT JOIN board_items bi ON ub.id = bi.board_id
      WHERE ub.visibility = 'public'
      GROUP BY ub.id, u.id
      HAVING COUNT(bi.id) > 0
      ORDER BY ub.like_count DESC, ub.view_count DESC
      LIMIT ${limit}
    `);
    
    return (boards.rows as any[]).map(row => ({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      description: row.description,
      slug: row.slug,
      coverImageUrl: row.cover_image_url,
      visibility: row.visibility,
      viewCount: row.view_count,
      likeCount: row.like_count,
      isDefault: row.is_default,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      user: {
        id: row.user_id,
        username: row.username,
        displayName: row.display_name,
        profileSlug: row.profile_slug,
        profileImageUrl: row.profile_image_url,
        bio: row.bio,
        followerCount: row.follower_count
      } as User,
      itemCount: row.item_count
    }));
  }

  // =====================================================
  // SEARCH QUERY LOGGING OPERATIONS
  // =====================================================

  async createSearchQuery(insertSearchQuery: InsertSearchQuery): Promise<SearchQuery> {
    const [query] = await db.insert(searchQueries).values(insertSearchQuery).returning();
    return query;
  }

  async getSearchQueries(options?: { 
    limit?: number; 
    offset?: number; 
    vertical?: string; 
    startDate?: Date; 
    endDate?: Date;
    hasQuery?: boolean;
    zeroResults?: boolean;
  }): Promise<{ queries: SearchQuery[]; total: number }> {
    const limitVal = options?.limit ?? 50;
    const offsetVal = options?.offset ?? 0;

    // Build dynamic WHERE conditions using Drizzle
    const conditions: SQL<unknown>[] = [];

    if (options?.vertical) {
      conditions.push(eq(searchQueries.vertical, options.vertical));
    }

    if (options?.startDate) {
      conditions.push(sql`${searchQueries.createdAt} >= ${options.startDate}`);
    }

    if (options?.endDate) {
      conditions.push(sql`${searchQueries.createdAt} <= ${options.endDate}`);
    }

    if (options?.hasQuery === true) {
      conditions.push(sql`${searchQueries.query} IS NOT NULL AND ${searchQueries.query} != ''`);
    } else if (options?.hasQuery === false) {
      conditions.push(sql`(${searchQueries.query} IS NULL OR ${searchQueries.query} = '')`);
    }

    if (options?.zeroResults === true) {
      conditions.push(eq(searchQueries.resultCount, 0));
    }

    // Get total count
    const whereCondition = conditions.length > 0 ? and(...conditions) : undefined;
    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(searchQueries)
      .where(whereCondition);
    const total = Number(countResult[0]?.count || 0);

    // Get paginated results
    const queryResult = await db
      .select()
      .from(searchQueries)
      .where(whereCondition)
      .orderBy(desc(searchQueries.createdAt))
      .limit(limitVal)
      .offset(offsetVal);

    const queries = queryResult.map(row => ({
      ...row,
      searchedAt: row.createdAt // Alias for frontend compatibility
    })) as (SearchQuery & { searchedAt: Date })[];

    return { queries, total };
  }

  async updateSearchQueryClick(id: string, vehicleId: string): Promise<void> {
    await db.update(searchQueries)
      .set({ 
        clickedVehicleId: vehicleId, 
        clickedAt: new Date() 
      })
      .where(eq(searchQueries.id, id));
  }
}

export const storage = new DatabaseStorage();
