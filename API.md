# SearchShop RV API Documentation

## Base URL
Development: `http://localhost:5000`

## API Version
Current Version: **1.0.0**

---

## Health & Version

### GET /health
Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2025-10-27T00:00:00.000Z"
}
```

### GET /api/version
Get API version information.

**Response:**
```json
{
  "version": "1.0.0",
  "name": "SearchShop RV API",
  "environment": "development"
}
```

---

## Authentication

### POST /api/auth/signup
Create a new user account.

**Request Body:**
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "securePassword123",
  "role": "consumer" // Optional: "consumer" | "dealer_user" | "admin"
}
```

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "username": "johndoe",
    "email": "john@example.com",
    "role": "consumer",
    "dealerId": null,
    "createdAt": "2025-10-27T00:00:00.000Z"
  }
}
```

### POST /api/auth/login
Login to existing account.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securePassword123"
}
```

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "username": "johndoe",
    "email": "john@example.com",
    "role": "consumer"
  }
}
```

### POST /api/auth/logout
Logout current user.

**Response:**
```json
{
  "message": "Logged out successfully"
}
```

### GET /api/auth/me
Get current authenticated user.

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "username": "johndoe",
    "email": "john@example.com",
    "role": "consumer"
  }
}
```

---

## Dealers

### GET /api/dealers
Get all dealers (sorted by rating).

**Response:**
```json
{
  "dealers": [
    {
      "id": "uuid",
      "name": "Sunshine RV World",
      "description": "Florida's premier RV dealer",
      "phone": "(407) 555-0100",
      "email": "sales@sunshinerv.com",
      "address": "1234 Highway 192",
      "city": "Orlando",
      "state": "FL",
      "zipcode": "32819",
      "website": "https://sunshinerv.com",
      "logoUrl": null,
      "rating": "4.80",
      "reviewCount": 247,
      "createdAt": "2025-10-27T00:00:00.000Z"
    }
  ]
}
```

### GET /api/dealers/:id
Get a specific dealer by ID.

**Response:**
```json
{
  "dealer": {
    "id": "uuid",
    "name": "Sunshine RV World",
    ...
  }
}
```

---

## Vehicles

### GET /api/vehicles
Get all vehicles with pagination.

**Query Parameters:**
- `limit` (optional, default: 50) - Number of results per page
- `offset` (optional, default: 0) - Number of results to skip

**Response:**
```json
{
  "vehicles": [
    {
      "id": "uuid",
      "dealerId": "uuid",
      "title": "2023 Winnebago Revel 44E",
      "year": 2023,
      "make": "Winnebago",
      "model": "Revel 44E",
      "type": "Class B",
      "condition": "used",
      "price": "179900.00",
      "mileage": 12500,
      "length": 21,
      "sleeps": 2,
      "fuelType": "diesel",
      "engine": "3.0L V6 Turbo Diesel",
      "transmission": "Automatic",
      "location": "Orlando, FL",
      "description": "Adventure-ready Class B motorhome...",
      "features": ["Solar Panels", "4WD", "Lithium Battery"],
      "imageUrls": ["https://..."],
      "featured": true,
      "homeDelivery": true,
      "views": 342,
      "saves": 28,
      "createdAt": "2025-10-27T00:00:00.000Z",
      "updatedAt": "2025-10-27T00:00:00.000Z"
    }
  ],
  "count": 8
}
```

### GET /api/vehicles/featured
Get featured vehicles (max 10).

**Response:**
```json
{
  "vehicles": [...]
}
```

### GET /api/vehicles/:id
Get a specific vehicle by ID. Automatically increments view count.

**Response:**
```json
{
  "vehicle": {
    "id": "uuid",
    "dealerId": "uuid",
    "title": "2023 Winnebago Revel 44E",
    ...
  }
}
```

---

## Leads

### POST /api/leads
Create a new lead.

**Request Body:**
```json
{
  "vehicleId": "uuid",
  "dealerId": "uuid",
  "name": "John Smith",
  "email": "john@example.com",
  "phone": "(555) 123-4567", // Optional
  "message": "Interested in this RV", // Optional
  "leadType": "request_info", // "request_info" | "schedule_visit" | "test_drive" | "trade_in" | "financing"
  "status": "new" // Optional: "new" | "contacted" | "qualified" | "converted" | "lost"
}
```

**Response:**
```json
{
  "lead": {
    "id": "uuid",
    "vehicleId": "uuid",
    "dealerId": "uuid",
    "userId": null,
    "name": "John Smith",
    "email": "john@example.com",
    "phone": "(555) 123-4567",
    "message": "Interested in this RV",
    "status": "new",
    "leadType": "request_info",
    "createdAt": "2025-10-27T00:00:00.000Z"
  }
}
```

### GET /api/leads/dealer/:dealerId
Get all leads for a specific dealer. Requires dealer_user or admin role.

**Response:**
```json
{
  "leads": [...]
}
```

---

## Admin Endpoints

All admin endpoints require **admin role** authentication.

### GET /api/admin/users
Get all users (admin only).

**Response:**
```json
{
  "users": [
    {
      "id": "uuid",
      "username": "johndoe",
      "email": "john@example.com",
      "role": "consumer",
      "dealerId": null,
      "createdAt": "2025-10-27T00:00:00.000Z"
    }
  ]
}
```

### GET /api/admin/leads
Get all leads across all dealers (admin only).

**Response:**
```json
{
  "leads": [...]
}
```

### GET /api/admin/dealers
Get all dealers with full details (admin only).

**Response:**
```json
{
  "dealers": [...]
}
```

### PATCH /api/admin/dealers/:id
Update dealer information (admin only).

**Request Body:**
```json
{
  "name": "Updated Dealer Name",
  "description": "Updated description",
  "phone": "(407) 555-0200",
  "email": "updated@dealer.com",
  "address": "New Address",
  "city": "Orlando",
  "state": "FL",
  "zipcode": "32819",
  "website": "https://updated-dealer.com",
  "logoUrl": "https://example.com/logo.png",
  "dealerVideoUrl": "https://youtube.com/watch?v=...",
  "shopTypes": ["RV", "Boat"],
  "operatingHours": "{\"monday\": \"9-6\", \"tuesday\": \"9-6\"}",
  "latitude": "28.5383",
  "longitude": "-81.3792",
  "mainContactEmail": "main@dealer.com",
  "mainContactPhone": "(407) 555-0201",
  "partsContactEmail": "parts@dealer.com",
  "partsContactPhone": "(407) 555-0202",
  "serviceContactEmail": "service@dealer.com",
  "serviceContactPhone": "(407) 555-0203",
  "salesContactEmail": "sales@dealer.com",
  "salesContactPhone": "(407) 555-0204",
  "customerServiceEmail": "cs@dealer.com",
  "customerServicePhone": "(407) 555-0205",
  "leadRoutingContactDealer": "main@dealer.com",
  "leadRoutingRequestInfo": "sales@dealer.com",
  "leadRoutingBuildMyDeal": "sales@dealer.com",
  "leadRoutingPreQualify": "finance@dealer.com",
  "leadRoutingGetMyOffer": "sales@dealer.com",
  "leadRoutingAdfxml": "adf@dealer.com",
  "googleReviewUrl": "https://google.com/reviews/...",
  "yelpReviewUrl": "https://yelp.com/...",
  "facebookReviewUrl": "https://facebook.com/...",
  "bbbReviewUrl": "https://bbb.org/...",
  "dealerRaterUrl": "https://dealerrater.com/..."
}
```

**Response:**
```json
{
  "dealer": {
    "id": "uuid",
    "name": "Updated Dealer Name",
    ...
  }
}
```

### GET /api/admin/feeds
Get all feed configurations (admin only).

**Response:**
```json
{
  "feeds": [
    {
      "id": "uuid",
      "dealerId": "uuid",
      "name": "Main Inventory Feed",
      "feedType": "csv",
      "status": "active",
      "scheduleFrequency": "daily",
      "connectionConfig": "{\"url\": \"https://dealer.com/feed.csv\"}",
      "lastRunAt": "2025-10-27T00:00:00.000Z",
      "lastSuccessAt": "2025-10-27T00:00:00.000Z",
      "nextRunAt": "2025-10-28T00:00:00.000Z",
      "errorMessage": null,
      "createdAt": "2025-10-27T00:00:00.000Z",
      "updatedAt": "2025-10-27T00:00:00.000Z"
    }
  ]
}
```

### POST /api/admin/feeds
Create a new feed configuration (admin only).

**Request Body:**
```json
{
  "dealerId": "uuid",
  "name": "Main Inventory Feed",
  "feedType": "csv",
  "status": "active",
  "scheduleFrequency": "daily",
  "connectionConfig": "{\"url\": \"https://dealer.com/feed.csv\"}"
}
```

### GET /api/admin/feeds/:id
Get a specific feed configuration (admin only).

### PATCH /api/admin/feeds/:id
Update feed configuration (admin only).

### DELETE /api/admin/feeds/:id
Delete feed configuration (admin only).

### GET /api/admin/feeds/:id/mappings
Get column mappings for a feed (admin only).

**Response:**
```json
{
  "mappings": [
    {
      "id": "uuid",
      "feedConfigId": "uuid",
      "sourceColumn": "vehicle_year",
      "targetField": "year",
      "transformationType": "direct",
      "transformationConfig": null,
      "isRequired": true,
      "defaultValue": null,
      "createdAt": "2025-10-27T00:00:00.000Z"
    }
  ]
}
```

### POST /api/admin/feeds/:id/mappings
Create column mapping for a feed (admin only).

### GET /api/admin/feeds/:id/jobs
Get import jobs history for a feed (admin only).

**Response:**
```json
{
  "jobs": [
    {
      "id": "uuid",
      "feedConfigId": "uuid",
      "status": "completed",
      "totalRecords": 150,
      "processedRecords": 150,
      "successfulRecords": 148,
      "failedRecords": 2,
      "errorLog": "[\"Error processing record 42\"]",
      "validationErrors": "[\"Invalid price format\"]",
      "startedAt": "2025-10-27T00:00:00.000Z",
      "completedAt": "2025-10-27T00:05:00.000Z",
      "createdAt": "2025-10-27T00:00:00.000Z"
    }
  ]
}
```

### POST /api/admin/feeds/:id/run
Manually trigger a feed import (admin only).

---

## User Roles

- **consumer**: Regular user who can browse and submit leads
- **dealer_user**: Dealer employee who can view their dealer's leads
- **admin**: Full access to all features including admin dashboard, dealer management, and feed configuration

---

## Seed Data

The database comes pre-seeded with:
- 1 admin user
- 3 dealers (Sunshine RV World, Tampa Bay RV Center, Miami Luxury RVs)
- 3 dealer users (one per dealer)
- 8 vehicles across the dealers
- 10 sample leads

**Test Credentials:**
- Admin: `admin@searchshop.com` / `admin123`
- Dealer Users: Use dealer email with password `dealer123`

---

## Error Responses

All endpoints may return the following error responses:

**400 Bad Request:**
```json
{
  "error": "Invalid input",
  "details": [...]
}
```

**401 Unauthorized:**
```json
{
  "error": "Not authenticated"
}
```

**403 Forbidden:**
```json
{
  "error": "Forbidden"
}
```

**404 Not Found:**
```json
{
  "error": "Resource not found"
}
```

**500 Internal Server Error:**
```json
{
  "error": "Internal server error"
}
```
