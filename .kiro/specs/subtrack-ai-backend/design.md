# Design Document: SubTrack AI Backend

## Overview

SubTrack AI Backend is a RESTful API server built with Node.js, Express.js, and MongoDB (via Mongoose). It provides subscription tracking, analytics, AI-powered insights, and automated email reminders for the SubTrack frontend (Next.js 16).

The backend exposes a JSON API consumed by the frontend at `http://localhost:3000` (dev). All protected endpoints require a JWT Bearer token. The system follows MVC architecture with a clear separation between routes, controllers, services, models, and middleware.

### Key Design Decisions

- **JWT over sessions**: Stateless authentication enables horizontal scaling without shared session stores.
- **Rule-based AI insights**: No external ML service dependency; insights are computed purely from subscription data using deterministic rules, keeping latency low and costs zero.
- **MongoDB aggregation pipelines**: Analytics and category breakdowns use native MongoDB `$group` / `$sort` / `$project` aggregations rather than application-layer computation, pushing heavy lifting to the database layer.
- **Nodemailer + cron**: Email reminders are triggered by `node-cron` at 09:00 server time daily, isolated in a dedicated `email.service.js` so transport config can be swapped without touching business logic.
- **Frontend field aliasing**: The frontend uses `name`, `cost`, and `nextBillingDate`; the DB canonical names are `serviceName`, `monthlyCost`, and `renewalDate`. The API response includes both sets of names for forward compatibility until the frontend is updated.

---

## Architecture

```mermaid
graph TB
    FE[Next.js Frontend\nlocalhost:3000]
    API[Express API Server\nlocalhost:5000/api]
    MW[Middleware Stack\nHelmet · CORS · Rate Limit · Auth · Validate · Error]
    R[Router Layer\nauth · subscriptions · analytics · ai · dashboard]
    C[Controller Layer\nauth · subscription · analytics · ai · dashboard]
    SVC[Service Layer\nanalytics.service · ai.service · email.service]
    M[Model Layer\nUser · Subscription]
    DB[(MongoDB)]
    CRON[node-cron\nDaily 09:00]
    SMTP[SMTP Server\nNodemailer]

    FE -->|HTTP/JSON Bearer JWT| API
    API --> MW
    MW --> R
    R --> C
    C --> SVC
    C --> M
    SVC --> M
    M --> DB
    CRON -->|queries renewals| M
    CRON --> SVC
    SVC -->|sendMail| SMTP
```

### Request Lifecycle

```
Client → Helmet → CORS → RateLimit → express.json() → Router
       → authMiddleware (protected) → validateMiddleware → Controller
       → Service / Model → DB → JSON Response
```

Errors thrown at any layer bubble to the centralized `error.middleware.js` via `next(err)`.

---

## Components and Interfaces

### Folder Structure

```
backend/
├── src/
│   ├── config/
│   │   └── db.js               # Mongoose connect with retry logic
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── subscription.controller.js
│   │   ├── analytics.controller.js
│   │   └── ai.controller.js
│   ├── middleware/
│   │   ├── auth.middleware.js   # JWT verify → req.user
│   │   ├── error.middleware.js  # Centralized error handler
│   │   └── validate.middleware.js  # express-validator runner
│   ├── models/
│   │   ├── User.js
│   │   └── Subscription.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── subscription.routes.js
│   │   ├── analytics.routes.js
│   │   └── ai.routes.js
│   ├── services/
│   │   ├── email.service.js
│   │   ├── analytics.service.js
│   │   └── ai.service.js
│   ├── utils/
│   │   ├── jwt.js              # signToken / verifyToken helpers
│   │   └── logger.js           # winston logger
│   └── app.js                  # Express app factory (no listen call)
├── server.js                   # Entry point: loads env, connects DB, starts server
├── .env
└── package.json
```

### Route → Controller → Service Mapping

| Route File              | Controller                    | Services Used                        |
|-------------------------|-------------------------------|--------------------------------------|
| `auth.routes.js`        | `auth.controller.js`          | `jwt.js`, `User` model               |
| `subscription.routes.js`| `subscription.controller.js`  | `Subscription` model                 |
| `analytics.routes.js`   | `analytics.controller.js`     | `analytics.service.js`               |
| `ai.routes.js`          | `ai.controller.js`            | `ai.service.js`                      |
| *(app.js)*              | dashboard inline / controller | `analytics.service.js`, `ai.service.js` |

### Middleware Stack (applied in order in `app.js`)

```javascript
app.use(helmet())                         // Security headers
app.use(cors(corsOptions))                // Origin whitelist
app.use(rateLimit(rateLimitOptions))      // 100 req / 15 min per IP
app.use(express.json({ limit: '10mb' })) // Body parsing
app.use(morgan('combined', { stream }))  // HTTP access log via winston

app.use('/api/auth',          authRoutes)
app.use('/api/subscriptions', protect, subscriptionRoutes)
app.use('/api/analytics',     protect, analyticsRoutes)
app.use('/api/ai',            protect, aiRoutes)
app.use('/api/dashboard',     protect, dashboardRouter)

app.use(errorMiddleware)                  // Must be last
```

---

## Data Models

### User Model (`src/models/User.js`)

```javascript
{
  name:      { type: String, required: true, maxlength: 100, trim: true },
  email:     { type: String, required: true, unique: true, maxlength: 255,
               lowercase: true, match: [/email-regex/, 'Invalid email format'] },
  password:  { type: String, required: true, minlength: 8, maxlength: 128,
               select: false },   // excluded from queries by default
  avatar:    { type: String, maxlength: 500 },
  role:      { type: String, enum: ['user', 'admin'], default: 'user' },
  createdAt: { type: Date, default: Date.now }
}
```

**Indexes:** `{ email: 1 }` unique index.

**Pre-save hook:** Hash password with `bcrypt.hash(password, 10)` when `password` field is modified.

**Instance method `comparePassword(candidate)`:** Returns `bcrypt.compare(candidate, this.password)`.

### Subscription Model (`src/models/Subscription.js`)

```javascript
{
  userId:        { type: ObjectId, ref: 'User', required: true, index: true },
  serviceName:   { type: String, required: true, maxlength: 100, trim: true },
  category:      { type: String, maxlength: 50, trim: true },
  monthlyCost:   { type: Number, required: true, min: 0, max: 999999.99,
                   get: v => Math.round(v * 100) / 100 },
  billingCycle:  { type: String, required: true,
                   enum: ['monthly', 'quarterly', 'yearly'] },
  startDate:     { type: Date, required: true },
  renewalDate:   { type: Date, index: true },
  status:        { type: String, enum: ['active', 'inactive'],
                   default: 'active', index: true },
  paymentMethod: { type: String, maxlength: 50 },
  notes:         { type: String, maxlength: 500 },
  timestamps:    true   // adds createdAt, updatedAt automatically
}
```

**Indexes:** Compound `{ userId: 1, status: 1 }`, `{ userId: 1, renewalDate: 1 }` to support analytics queries.

**Cascade delete:** A `pre('deleteOne', { document: false, query: true })` hook on `User` calls `Subscription.deleteMany({ userId: doc._id })`.

### Frontend Field Aliasing

API responses for subscription documents include aliased fields for frontend compatibility:

| DB / Canonical Field | Frontend Alias    |
|----------------------|-------------------|
| `serviceName`        | `name`            |
| `monthlyCost`        | `cost`            |
| `renewalDate`        | `nextBillingDate` |
| `_id`                | `id`              |

Implemented via a `toJSON` transform on the Mongoose schema that appends the alias fields. Canonical names remain the primary fields and are also present in the response.

---

## API Endpoint Design

All endpoints are prefixed with `/api`. Protected routes require `Authorization: Bearer <jwt>`.

### Auth Routes (`/api/auth`)

#### POST /api/auth/register

**Auth:** None  
**Request body:**
```json
{ "name": "Alice", "email": "alice@example.com", "password": "secret123" }
```
**Validation:** name required; email valid format; password 8–128 chars.  
**Response 201:**
```json
{
  "token": "<jwt>",
  "user": { "id": "...", "name": "Alice", "email": "alice@example.com" }
}
```
**Response 400:** `{ "errors": [{ "field": "email", "message": "..." }] }`  
**Response 400:** `{ "message": "User already exists" }`

#### POST /api/auth/login

**Auth:** None  
**Request body:** `{ "email": "alice@example.com", "password": "secret123" }`  
**Response 200:** Same shape as register 201 response.  
**Response 400:** `{ "message": "Invalid credentials" }`

#### GET /api/auth/me

**Auth:** Protected  
**Response 200:** `{ "user": { "id": "...", "name": "Alice", "email": "alice@example.com" } }`

#### PUT /api/auth/profile

**Auth:** Protected  
**Request body:** `{ "name": "Alice B.", "email": "new@example.com" }`  
**Response 200:** Updated user object.

#### PUT /api/auth/password

**Auth:** Protected  
**Request body:** `{ "currentPassword": "...", "newPassword": "..." }`  
**Response 200:** `{ "message": "Password updated" }`

### Subscription Routes (`/api/subscriptions`)

#### POST /api/subscriptions

**Auth:** Protected  
**Request body:**
```json
{
  "serviceName": "Netflix",
  "category": "Entertainment",
  "monthlyCost": 15.99,
  "billingCycle": "monthly",
  "startDate": "2024-01-01",
  "renewalDate": "2024-02-01",
  "paymentMethod": "Visa",
  "notes": "4K plan"
}
```
**Response 201:** Created subscription document (with alias fields).

#### GET /api/subscriptions

**Auth:** Protected  
**Query params:** `category`, `status`, `search` (max 100 chars), `page` (≥1, default 1), `limit` (1–100, default 10)  
**Response 200:**
```json
{
  "data": [ /* subscription documents */ ],
  "pagination": { "total": 42, "page": 1, "totalPages": 5, "limit": 10 }
}
```

#### GET /api/subscriptions/:id

**Auth:** Protected  
**Response 200:** Single subscription document.  
**Response 404:** `{ "message": "Subscription not found" }`  
**Response 400:** Invalid ObjectId format.

#### PUT /api/subscriptions/:id

**Auth:** Protected  
**Request body:** Any subset of updatable fields.  
**Response 200:** Updated subscription document.

#### DELETE /api/subscriptions/:id

**Auth:** Protected  
**Response 200:** `{ "message": "Subscription removed" }`

### Analytics Routes (`/api/analytics`)

#### GET /api/analytics/summary

**Auth:** Protected  
**Response 200:**
```json
{
  "monthlySpend": 125.97,
  "activePlans": 8,
  "upcomingRenewals": [ /* subscriptions with renewalDate within 7 days */ ],
  "savings": 45.00
}
```

#### GET /api/analytics/categories

**Auth:** Protected  
**Response 200:**
```json
[ { "category": "Entertainment", "totalSpend": 45.97 }, ... ]
```

#### GET /api/analytics/prediction

**Auth:** Protected  
**Response 200:**
```json
{
  "currentMonthSpend": 125.97,
  "predictedMonths": [
    { "month": "2025-02", "predictedSpend": 131.01 },
    { "month": "2025-03", "predictedSpend": 136.25 },
    { "month": "2025-04", "predictedSpend": 141.70 }
  ]
}
```

#### GET /api/analytics/recommendations

**Auth:** Protected  
**Response 200:**
```json
[
  {
    "type": "duplicate",
    "description": "You have 2 active Netflix subscriptions",
    "serviceName": "Netflix",
    "potentialSavings": 15.99
  }
]
```

### AI Routes (`/api/ai`)

#### GET /api/ai/insights

**Auth:** Protected  
**Response 200:**
```json
{
  "insights": [
    { "type": "high_spending", "message": "Your monthly spend of $5,241 exceeds the $5,000 threshold", "data": {} },
    { "type": "renewal_alert", "message": "Netflix renews in 2 days", "data": { /* subscription */ } },
    { "type": "unused_service", "message": "Hulu is inactive but costs $12.99/mo", "data": { /* subscription */ } }
  ]
}
```

### Dashboard Route (`/api/dashboard`)

#### GET /api/dashboard

**Auth:** Protected  
**Response 200:**
```json
{
  "monthlySpend": 125.97,
  "activePlans": 8,
  "upcomingRenewals": [ /* renewalDate within 30 days */ ],
  "savings": 45.00,
  "recentSubscriptions": [ /* 5 most recent by createdAt desc */ ],
  "insights": [ /* max 20, from ai.service */ ]
}
```

---

## Authentication & JWT Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth Controller
    participant U as User Model
    participant J as jwt.js

    C->>A: POST /api/auth/register { name, email, password }
    A->>U: Create user (password auto-hashed in pre-save hook)
    U-->>A: saved user doc
    A->>J: signToken({ id: user._id })
    J-->>A: signed JWT (24h expiry)
    A-->>C: 201 { token, user: { id, name, email } }

    C->>A: POST /api/auth/login { email, password }
    A->>U: findOne({ email }).select('+password')
    U-->>A: user doc
    A->>U: user.comparePassword(password)
    U-->>A: boolean
    A->>J: signToken({ id: user._id })
    J-->>A: signed JWT
    A-->>C: 200 { token, user: { id, name, email } }
```

### JWT Helper (`src/utils/jwt.js`)

```javascript
// signToken: creates a JWT with userId payload, signed with JWT_SECRET
// Expiry defaults to TOKEN_EXPIRY env var (default "7d"), overridable per-call
const signToken = (payload, expiresIn = process.env.TOKEN_EXPIRY || '7d') =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });

// verifyToken: throws JsonWebTokenError or TokenExpiredError on failure
const verifyToken = (token) => jwt.verify(token, process.env.JWT_SECRET);
```

### Auth Middleware (`src/middleware/auth.middleware.js`)

```javascript
// 1. Extract "Bearer <token>" from Authorization header
// 2. verifyToken(token) → decoded payload or throw
// 3. User.findById(decoded.id) → attach to req.user
// 4. Call next() on success, next(error) on failure
```

- Missing/malformed header → 401 "No token, authorization denied"
- Invalid/expired token → 401 "Token is not valid"
- User not found in DB → 401 "Token is not valid"
- DB error → 500 "Server error"

---

## Service Layer Design

### Analytics Service (`src/services/analytics.service.js`)

Exports pure async functions that accept a `userId` and return computed data. All heavy queries use MongoDB aggregation pipelines.

#### `getMonthlySummary(userId)`

```javascript
// Pipeline 1: monthly spend
Subscription.aggregate([
  { $match: { userId, status: 'active' } },
  { $group: { _id: null, total: { $sum: '$monthlyCost' }, count: { $sum: 1 } } }
])

// Pipeline 2: upcoming renewals (next 7 days)
const today = startOfDay(new Date());
const in7 = addDays(today, 7);
Subscription.find({ userId, renewalDate: { $gte: today, $lte: in7 } })

// Pipeline 3: savings (inactive subscriptions total)
Subscription.aggregate([
  { $match: { userId, status: 'inactive' } },
  { $group: { _id: null, total: { $sum: '$monthlyCost' } } }
])
```

Returns: `{ monthlySpend, activePlans, upcomingRenewals, savings }`

#### `getCategoryBreakdown(userId)`

```javascript
Subscription.aggregate([
  { $match: { userId, status: 'active' } },
  { $group: {
      _id: { $ifNull: ['$category', 'Uncategorized'] },
      totalSpend: { $sum: '$monthlyCost' }
  }},
  { $project: { category: '$_id', totalSpend: { $round: ['$totalSpend', 2] }, _id: 0 } },
  { $sort: { totalSpend: -1, category: 1 } }
])
```

#### `getSpendingPrediction(userId)`

1. Group active subscriptions by `YYYY-MM` month using `$dateToString`.
2. If < 2 completed months: return current month spend projected flat for next 3 months.
3. If ≥ 2 months: compute month-over-month growth rates → mean growth → apply iteratively.

```javascript
// Iterative projection
let projected = lastMonthSpend;
const months = [];
for (let i = 1; i <= 3; i++) {
  projected = Math.round(projected * (1 + meanGrowthRate) * 100) / 100;
  months.push({ month: format(addMonths(now, i), 'yyyy-MM'), predictedSpend: projected });
}
```

#### `getRecommendations(userId)`

Three independent pipeline passes:

1. **Duplicates** — `$group` by `{ $toLower: '$serviceName' }` + `{ $toLower: '$category' }` where `$sum > 1`.
2. **High cost** — compute mean via aggregation, then filter subscriptions above mean.
3. **Inactive** — `find({ userId, status: 'inactive' })`.

### AI Service (`src/services/ai.service.js`)

Rule-based engine with no external ML dependency. `getInsights(userId)` returns an array capped at 20.

```
Rule 1: If sum(active.monthlyCost) > 5000  → push { type:'high_spending', message, data:{total} }
Rule 2: For each sub where renewalDate ∈ [today, today+3d]
           → push { type:'renewal_alert', message:`${name} renews in N days`, data: sub }
Rule 3: For each sub where status==='inactive'
           → push { type:'unused_service', message:`${name} is inactive`, data: sub }
Cap result at 20 items.
```

### Email Service (`src/services/email.service.js`)

```javascript
// transporter initialized at module load time
// if any required env var missing: log warning, set transporter = null

async function sendRenewalReminder(user, subscription) {
  if (!transporter) return; // silently skip
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: user.email,
    subject: `Subscription Renewal Reminder: ${subscription.serviceName}`,
    html: `...HTML template with serviceName, renewalDate (YYYY-MM-DD), $monthlyCost...`
  });
  logger.info(`Reminder sent for ${subscription.serviceName} to ${user.email}`);
}
```

### Cron Job (`server.js` or `src/jobs/reminders.js`)

```javascript
// Runs daily at 09:00 AM server local time
cron.schedule('0 9 * * *', async () => {
  const today = startOfUTCDay(new Date());
  const in3 = addDays(today, 3);
  const subs = await Subscription
    .find({ status: 'active', renewalDate: { $gte: addDays(today, 1), $lte: in3 } })
    .populate('userId', 'name email');

  for (const sub of subs) {
    try {
      await sendRenewalReminder(sub.userId, sub);
    } catch (err) {
      logger.error(`Failed to send reminder for ${sub.serviceName}: ${err.message}`);
      // continue — do not rethrow
    }
  }
});
```

---

## Middleware Stack Detail

### Security Middleware (`app.js`)

#### Helmet

```javascript
app.use(helmet({
  contentSecurityPolicy: true,          // default CSP headers
  strictTransportSecurity: true,        // HSTS
  frameguard: { action: 'deny' },       // X-Frame-Options: DENY
  noSniff: true,                         // X-Content-Type-Options: nosniff
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));
```

#### CORS

```javascript
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',');
const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('CORS policy: origin not allowed'), false);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false  // localStorage-based auth, no cookies
};
```

#### Rate Limiting

```javascript
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 100,
  message: { message: 'Too many requests, please try again later' },
  standardHeaders: true,      // sends RateLimit-* headers
  legacyHeaders: false
});
app.use(limiter);
```

### Validation Middleware (`src/middleware/validate.middleware.js`)

```javascript
// Runs express-validator checkSchema results
// If validation errors exist, returns 400 with array of { field, message }
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array().map(e => ({ field: e.path, message: e.msg })) });
  }
  next();
};
```

### Error Middleware (`src/middleware/error.middleware.js`)

```javascript
const errorMiddleware = (err, req, res, next) => {
  logger.error({ type: err.name, message: err.message, path: req.path, timestamp: new Date() });

  const status = err.status || 500;
  const response = { error: err.message || 'Server error', status };
  if (process.env.NODE_ENV !== 'production') {
    response.stack = err.stack;
  }
  res.status(status).json(response);
};
```

Error type → HTTP status mapping:

| Error Class / Condition            | Status |
|------------------------------------|--------|
| `ValidationError` (Mongoose/joi)   | 400    |
| `AuthenticationError`              | 401    |
| `AuthorizationError`               | 403    |
| `NotFoundError`                    | 404    |
| `MongoServerError` (duplicate key) | 400    |
| All others / DB errors             | 500    |

---

## MongoDB Aggregation Pipeline Designs

### Category Breakdown Pipeline

```javascript
[
  { $match: { userId: ObjectId(userId), status: 'active' } },
  { $group: {
      _id: { $ifNull: ['$category', 'Uncategorized'] },
      totalSpend: { $sum: '$monthlyCost' },
      count: { $sum: 1 }
  }},
  { $project: {
      _id: 0,
      category: '$_id',
      totalSpend: { $round: ['$totalSpend', 2] },
      count: 1
  }},
  { $sort: { totalSpend: -1, category: 1 } }
]
```

### Monthly Spend History Pipeline (for predictions)

```javascript
[
  { $match: { userId: ObjectId(userId), status: 'active' } },
  { $group: {
      _id: { $dateToString: { format: '%Y-%m', date: '$startDate' } },
      total: { $sum: '$monthlyCost' }
  }},
  { $sort: { _id: 1 } }
]
```

### Dashboard Summary Pipeline

```javascript
// Single aggregation for monthly spend + active count
[
  { $match: { userId: ObjectId(userId), status: 'active' } },
  { $group: {
      _id: null,
      monthlySpend: { $sum: '$monthlyCost' },
      activePlans: { $sum: 1 }
  }}
]
```

---

## Environment Configuration

Required variables (server will not start if absent):

| Variable      | Description                              |
|---------------|------------------------------------------|
| `JWT_SECRET`  | Secret for signing JWTs (min 32 chars recommended) |
| `MONGO_URI`   | MongoDB connection string                |
| `EMAIL_HOST`  | SMTP host                                |
| `EMAIL_PORT`  | SMTP port (e.g. 587)                     |
| `EMAIL_USER`  | SMTP username                            |
| `EMAIL_PASS`  | SMTP password                            |

Optional variables with defaults:

| Variable          | Default         | Description              |
|-------------------|-----------------|--------------------------|
| `PORT`            | `5000`          | HTTP listening port       |
| `NODE_ENV`        | `development`   | Environment mode          |
| `LOG_LEVEL`       | `info`          | Winston log level         |
| `TOKEN_EXPIRY`    | `7d`            | JWT expiry duration       |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated CORS origins |
| `EMAIL_FROM`      | `EMAIL_USER`    | From address in emails    |

Startup validation in `server.js`:

```javascript
const required = ['JWT_SECRET','MONGO_URI','EMAIL_HOST','EMAIL_PORT','EMAIL_USER','EMAIL_PASS'];
const missing = required.filter(k => !process.env[k]);
if (missing.length) {
  console.error(`Missing required env vars: ${missing.join(', ')}`);
  process.exit(1);
}
```

---

## Error Handling

The system uses a three-layer error strategy:

1. **Input validation** — `express-validator` schema rules attached to routes via `validate.middleware.js`. Returns 400 before the controller executes.
2. **Business logic errors** — Controllers and services throw typed errors (e.g., `NotFoundError`, `AuthenticationError`) which carry an `.status` property.
3. **Centralized handler** — `error.middleware.js` is the last middleware. It reads `err.status`, logs the error, and returns the normalized JSON response. Stack traces are included only in non-production environments.

### Custom Error Classes (`src/utils/errors.js`)

```javascript
class AppError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}
class NotFoundError extends AppError { constructor(m) { super(m, 404); } }
class AuthenticationError extends AppError { constructor(m) { super(m, 401); } }
class AuthorizationError extends AppError { constructor(m) { super(m, 403); } }
class ValidationError extends AppError { constructor(m) { super(m, 400); } }
```

**Unhandled promise rejections** in controllers are handled by wrapping async handlers with `asyncHandler(fn)` utility that calls `next(err)` on rejection, so no route needs a try/catch.

```javascript
const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
```

---

## CORS Configuration

Frontend runs at `http://localhost:3000` in development. The `ALLOWED_ORIGINS` env var controls allowed origins in all environments.

```javascript
// Development .env
ALLOWED_ORIGINS=http://localhost:3000

// Production .env
ALLOWED_ORIGINS=https://subtrack.yourdomain.com,https://www.subtrack.yourdomain.com
```

The CORS middleware explicitly handles preflight `OPTIONS` requests. The `credentials: false` setting is intentional — auth uses `Authorization` header + localStorage, not cookies.

---

## Database Connection (`src/config/db.js`)

```javascript
const connectDB = async () => {
  const maxRetries = 3;
  const delay = 5000;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await mongoose.connect(process.env.MONGO_URI, {
        minPoolSize: 5,
        maxPoolSize: 10,
      });
      logger.info('MongoDB connected');
      return;
    } catch (err) {
      if (attempt === maxRetries) {
        logger.error(`DB connection failed: ${err.message}`);
        process.exit(1);
      }
      await new Promise(r => setTimeout(r, delay));
    }
  }
};
```

---
## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The following properties are derived from the acceptance criteria and are suitable for property-based testing using **fast-check** (JavaScript PBT library). Properties that involve purely deterministic rule-based computation are the primary targets; infrastructure/smoke checks (DB connectivity, cron scheduling) are handled as integration and smoke tests instead.

**Property Reflection:** After reviewing all testable criteria, the following redundancies were eliminated before finalizing this list:
- "Registration creates user with correct fields" and "Registration response shape" were merged into a single round-trip property.
- "Read subscriptions returns userId-matching docs" and "Sort by createdAt descending" were combined into one retrieval invariant property.
- "Monthly spend = sum of active costs" and "Savings = sum of inactive costs" were combined as a single cost aggregation correctness property.
- Duplicate/high-cost/inactive recommendation rules are separate because they test different code paths and cannot be subsumed.

---

### Property 1: User Model Rejects Invalid Inputs

*For any* user document with at least one invalid or missing required field (name, email, or password), or with a duplicate email, the Mongoose validation or unique-index constraint SHALL throw an error and no document SHALL be persisted.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

---

### Property 2: Subscription Model Field Preservation (Round Trip)

*For any* valid subscription object containing all required fields (userId, serviceName, monthlyCost, billingCycle, startDate), saving it and then retrieving it by `_id` SHALL produce a document where all saved field values are preserved exactly (monthlyCost rounded to 2 decimal places).

**Validates: Requirements 4.1, 4.3, 4.4**

---

### Property 3: Registration Returns Valid JWT and User Shape

*For any* valid registration payload (non-empty name, valid email, password 8–128 chars), the response SHALL contain a `token` field that is a verifiable JWT with the user's ID in the payload, and a `user` object containing `id`, `name`, and `email` — never the password hash.

**Validates: Requirements 5.1, 5.2**

---

### Property 4: Registration Rejects Invalid Inputs

*For any* registration payload that is missing name, email, or password, or contains an invalidly formatted email, or a password outside 8–128 characters, the system SHALL return HTTP 400 and the response body SHALL identify each invalid or missing field. No user document SHALL be created.

**Validates: Requirements 5.3, 5.4**

---

### Property 5: JWT Auth Middleware Enforces Token Validity

*For any* request to a protected endpoint, if the Authorization header is absent, malformed, contains an expired token, or references a non-existent user ID, the middleware SHALL return HTTP 401 and SHALL NOT call the route handler. Conversely, *for any* request with a valid, unexpired token for an existing user, the middleware SHALL attach the user to `req.user` and proceed.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4**

---

### Property 6: Subscription Ownership Isolation

*For any* two distinct authenticated users A and B, user A SHALL NOT be able to read, update, or delete a subscription belonging to user B — all such attempts SHALL return HTTP 404 regardless of the subscription's existence.

**Validates: Requirements 9.1, 10.1, 10.3, 11.4, 12.3**

---

### Property 7: Subscription Retrieval Ordering Invariant

*For any* user with N subscriptions, GET /api/subscriptions SHALL return all N documents sorted such that `createdAt[i] >= createdAt[i+1]` for all adjacent pairs in the result array.

**Validates: Requirements 9.2**

---

### Property 8: Partial Update Preserves Non-Updated Fields

*For any* subscription document and *any* partial update payload containing a subset of updatable fields, after the update: (a) each field in the payload SHALL reflect the new value, and (b) every field NOT in the payload SHALL retain its original value. The `userId` field SHALL be unchanged regardless of whether it appears in the payload.

**Validates: Requirements 11.1, 11.2**

---

### Property 9: Delete Then Not Found

*For any* subscription that exists and is owned by the authenticated user, after a successful DELETE request, a subsequent GET request for the same subscription ID SHALL return HTTP 404.

**Validates: Requirements 12.1**

---

### Property 10: Cost Aggregation Correctness

*For any* set of subscriptions belonging to a user, the `monthlySpend` value returned by `/api/analytics/summary` SHALL equal the arithmetic sum of `monthlyCost` for all subscriptions where `status === 'active'`, and `savings` SHALL equal the arithmetic sum of `monthlyCost` for all subscriptions where `status === 'inactive'`, both rounded to 2 decimal places.

**Validates: Requirements 13.1, 13.4**

---

### Property 11: Upcoming Renewals Date Invariant

*For any* set of subscriptions, all subscription objects returned in `upcomingRenewals` from `/api/analytics/summary` SHALL have a `renewalDate` value falling within [today, today + 7 days] (inclusive), and no subscription outside that window SHALL appear in the array.

**Validates: Requirements 13.3**

---

### Property 12: AI Insight Rules Are Exhaustive and Bounded

*For any* user's subscription data:
- If `sum(active.monthlyCost) > 5000`, the insights array SHALL contain at least one object with `type === 'high_spending'`.
- *For any* active subscription with `renewalDate` within 3 days, the insights array SHALL contain an object with `type === 'renewal_alert'` referencing that subscription.
- *For any* inactive subscription, the insights array SHALL contain an object with `type === 'unused_service'` referencing it.
- The total length of the insights array SHALL never exceed 20.

**Validates: Requirements 14.1, 14.2, 14.3, 14.4**

---

### Property 13: Email Content Contains Required Fields

*For any* subscription object and associated user, the composed email HTML body SHALL contain the subscription's `serviceName`, its `renewalDate` formatted as `YYYY-MM-DD`, and its `monthlyCost` with a currency symbol. The subject SHALL follow the format "Subscription Renewal Reminder: [serviceName]".

**Validates: Requirements 16.2, 16.4**

---

### Property 14: Dashboard Response Completeness

*For any* authenticated user, GET /api/dashboard SHALL return a JSON object containing all six required keys: `monthlySpend` (Number), `activePlans` (Number), `upcomingRenewals` (Array), `savings` (Number), `recentSubscriptions` (Array of at most 5, sorted by createdAt desc), and `insights` (Array of at most 20).

**Validates: Requirements 17.1, 17.3, 17.4**

---

### Property 15: Filter Results Satisfy All Filter Predicates

*For any* combination of `category`, `status`, and `search` query parameters, every subscription document returned by GET /api/subscriptions SHALL satisfy ALL of the following that were provided: (a) `category` case-insensitively equals the parameter; (b) `status` equals the parameter; (c) `serviceName` case-insensitively contains the `search` string. No document in the result SHALL violate any of the provided predicates.

**Validates: Requirements 18.1, 18.2, 18.3, 18.4**

---

### Property 16: Pagination Metadata Arithmetic Correctness

*For any* total number of matching documents T, page P, and limit L, the returned pagination metadata SHALL satisfy: `totalPages === Math.ceil(T / L)`, `data.length <= L`, and `data.length === 0` when `P > totalPages && T > 0`. Default values SHALL be `page = 1` and `limit = 10` when parameters are absent, non-integer, or out of valid range.

**Validates: Requirements 19.1, 19.2, 19.4, 19.5**

---

### Property 17: Category Aggregation Totals Match Source Data

*For any* set of active subscriptions, the sum of all `totalSpend` values across all category groups returned by `/api/analytics/categories` SHALL equal the sum of `monthlyCost` across all active subscriptions. Subscriptions with no `category` SHALL be counted under "Uncategorized". Results SHALL be sorted such that `totalSpend[i] >= totalSpend[i+1]` for all adjacent pairs, with ties broken alphabetically.

**Validates: Requirements 22.1, 22.2, 22.3**

---

### Property 18: Spending Prediction Monotonically Applies Growth Rate

*For any* user with spending data for at least 2 completed months, the predicted spend for month N+1 SHALL equal `round(predictedSpend[N] * (1 + meanGrowthRate), 2)`. For users with fewer than 2 months of data, all 3 predicted months SHALL equal the current month's active subscription total (0% growth).

**Validates: Requirements 21.1, 21.3**

---

### Property 19: Duplicate Recommendation Savings Calculation

*For any* group of 2 or more active subscriptions sharing the same `serviceName` (case-insensitive) and `category`, the duplicate recommendation's `potentialSavings` SHALL equal the sum of `monthlyCost` of all but the lowest-cost member of the group, rounded to 2 decimal places.

**Validates: Requirements 23.1**

---

### Property 20: Production Mode Excludes Stack Traces

*For any* error thrown in any route handler while `NODE_ENV === 'production'`, the JSON error response SHALL NOT contain a `stack` field. When `NODE_ENV !== 'production'`, the response SHALL contain a `stack` field.

**Validates: Requirements 25.9, 25.10**

---
## Testing Strategy

### Overview

The testing strategy uses a dual approach: **property-based tests** for universal correctness properties and **example-based unit/integration tests** for specific scenarios, edge cases, and infrastructure wiring.

### Property-Based Testing

**Library:** `fast-check` (JavaScript PBT library, zero additional runtime overhead)

**Configuration:**
- Minimum **100 iterations** per property test
- Use `fc.assert(fc.property(...), { numRuns: 100 })` minimum; bump to 500 for critical properties (auth, ownership isolation)
- Tag format: `// Feature: subtrack-ai-backend, Property N: <property text>`

**Generators to define:**

| Generator             | fast-check Arbitraries                                                  |
|-----------------------|-------------------------------------------------------------------------|
| `validPassword`       | `fc.string({ minLength: 8, maxLength: 128 })`                           |
| `invalidPassword`     | `fc.oneof(fc.string({ maxLength: 7 }), fc.constant(''))`                |
| `validEmail`          | `fc.emailAddress()`                                                     |
| `invalidEmail`        | `fc.string().filter(s => !s.includes('@'))`                             |
| `validSubscription`   | `fc.record({ serviceName: fc.string({minLength:1,maxLength:100}), monthlyCost: fc.float({min:0,max:999999.99}), billingCycle: fc.constantFrom('monthly','quarterly','yearly'), startDate: fc.date() })` |
| `subscriptionArray`   | `fc.array(validSubscription, { minLength: 0, maxLength: 50 })`          |
| `paginationParams`    | `fc.record({ page: fc.integer({min:1}), limit: fc.integer({min:1,max:100}) })` |

**Example property test:**

```javascript
// Feature: subtrack-ai-backend, Property 10: Cost aggregation correctness
it('monthlySpend equals sum of active subscription costs', () =>
  fc.assert(fc.asyncProperty(
    fc.array(validSubscriptionArb, { minLength: 1, maxLength: 30 }),
    async (subs) => {
      const user = await createTestUser();
      const saved = await Subscription.insertMany(subs.map(s => ({ ...s, userId: user._id })));
      const summary = await analyticsService.getMonthlySummary(user._id);
      const expected = saved
        .filter(s => s.status === 'active')
        .reduce((acc, s) => acc + s.monthlyCost, 0);
      expect(summary.monthlySpend).toBeCloseTo(expected, 2);
    }
  ), { numRuns: 100 })
);
```

### Unit Tests (Example-Based)

Focus on specific scenarios, edge cases, and error conditions not easily expressed as universal properties:

- **Auth controller:** Login with correct credentials → 200; wrong password → 400 "Invalid credentials"; non-existent email → 400 "Invalid credentials"
- **Subscription CRUD:** Create with all optional fields omitted → uses defaults; update with empty body → 400 "No valid fields to update"
- **Error middleware:** Validation error → 400; NotFoundError → 404; uncaught error → 500; production mode hides stack
- **JWT util:** `signToken` + `verifyToken` round trip; expired token throws `TokenExpiredError`
- **Email service:** Missing EMAIL_HOST → logs warning and sets transporter to null; `sendRenewalReminder` constructs correct subject

### Integration Tests

Test the wired-up Express app using `supertest`:

- POST /api/auth/register → creates user, returns JWT
- POST /api/auth/login → returns JWT matching registered user
- GET /api/subscriptions (unauthenticated) → 401
- Full subscription CRUD flow for a single user
- Category aggregation returns correct grouping on a known dataset
- CORS: request from allowed origin → 200; from disallowed origin → 403
- Rate limit: 101 requests from same IP within window → 429 on 101st

### Smoke Tests

- Server starts and responds to GET /api/health → 200
- MongoDB connection established on startup
- Email service: transporter initialized (or gracefully disabled if env vars absent)
- Required env var missing at startup → process exits with code 1

### Test File Structure

```
backend/
└── tests/
    ├── unit/
    │   ├── auth.controller.test.js
    │   ├── subscription.controller.test.js
    │   ├── analytics.service.test.js      ← property tests for Properties 10, 11, 17, 18
    │   ├── ai.service.test.js             ← property tests for Property 12
    │   ├── email.service.test.js          ← property test for Property 13
    │   ├── auth.middleware.test.js        ← property test for Property 5
    │   ├── error.middleware.test.js       ← property test for Property 20
    │   └── models/
    │       ├── user.model.test.js         ← property tests for Properties 1, 3
    │       └── subscription.model.test.js ← property tests for Properties 2, 4
    ├── integration/
    │   ├── auth.routes.test.js
    │   ├── subscription.routes.test.js    ← property tests for Properties 6, 7, 8, 9, 15, 16
    │   ├── analytics.routes.test.js
    │   └── dashboard.routes.test.js       ← property test for Property 14
    └── smoke/
        └── startup.test.js
```

### Test Command

```bash
# Run all tests once (no watch mode)
npm test -- --run

# Run only property tests
npm test -- --run --testPathPattern="unit/"

# Run with coverage
npm test -- --run --coverage
```

**Recommended test runner:** Jest with `--testEnvironment=node`. Use `mongodb-memory-server` for in-memory MongoDB in unit and integration tests so no real DB is required in CI.
