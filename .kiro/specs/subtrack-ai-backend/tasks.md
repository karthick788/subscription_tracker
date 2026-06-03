# Implementation Plan: SubTrack AI Backend

## Overview

This plan implements a Node.js/Express REST API backend for the SubTrack AI subscription tracker. The implementation follows MVC architecture with MongoDB (Mongoose), JWT authentication, rule-based AI insights, and automated email reminders. Tasks are ordered to build incrementally — each step wires into the previous so no code is left orphaned.

Backend root: `j:\Mern Stack Project\Subscription Tracker\backend\`

---

## Tasks

- [x] 1. Initialize project structure and Express server
  - [x] 1.1 Scaffold the backend project and folder structure
    - Run `npm init -y` in the `backend/` directory
    - Install dependencies: `express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `express-validator`, `helmet`, `cors`, `express-rate-limit`, `morgan`, `winston`, `dotenv`, `nodemailer`, `node-cron`
    - Install dev dependencies: `jest`, `fast-check`, `mongodb-memory-server`, `supertest`, `nodemon`
    - Create the full `src/` folder tree: `config/`, `controllers/`, `middleware/`, `models/`, `routes/`, `services/`, `utils/`
    - Create top-level `tests/` tree: `tests/unit/models/`, `tests/integration/`, `tests/smoke/`
    - Create `backend/.env` with placeholder values for all required env vars
    - Create `backend/package.json` scripts: `start`, `dev` (nodemon), `test` (jest --testEnvironment=node)
    - _Requirements: 1.1, 24.1_

  - [x] 1.2 Create the Winston logger utility
    - Write `src/utils/logger.js` exporting a Winston logger with `info`, `warn`, and `error` levels
    - Configure log level from `LOG_LEVEL` env var (default `'info'`)
    - Console transport for non-production; file transport optional
    - _Requirements: 1.4, 2.2_

  - [x] 1.3 Create the Express app factory
    - Write `src/app.js` that creates and exports an Express app instance (no `listen` call)
    - Apply `express.json({ limit: '10mb' })` body parser
    - Mount Morgan HTTP logger using the Winston stream
    - Mount a placeholder `/api/health` route returning `200 { status: 'ok' }`
    - Register the centralized error middleware as the last `app.use` (stub — full impl in task 17)
    - _Requirements: 1.2, 1.3, 1.5_

  - [x] 1.4 Create the server entry point
    - Write `server.js` (at `backend/` root) that loads `.env` via `dotenv`, validates required env vars (`JWT_SECRET`, `MONGO_URI`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`), starts the Express app, and logs the port
    - On missing env vars: log error message and `process.exit(1)`
    - On fatal listen error: log error and `process.exit(1)`
    - _Requirements: 1.4, 1.6, 24.1, 24.2_


- [x] 2. Connect to MongoDB Atlas with retry logic
  - [x] 2.1 Implement the database connection module
    - Write `src/config/db.js` exporting `connectDB()` async function
    - Use `mongoose.connect(MONGO_URI, { minPoolSize: 5, maxPoolSize: 10 })`
    - Retry up to 3 times with 5-second delays between attempts
    - On success: log `'MongoDB connected'` via logger
    - On exhausted retries: log error and `process.exit(1)`
    - If `MONGO_URI` is absent: log `'MONGO_URI is required'` and `process.exit(1)` before attempting
    - Wire `connectDB()` call into `server.js` before `app.listen`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

- [x] 3. Create the User data model
  - [x] 3.1 Implement `src/models/User.js`
    - Define Mongoose schema with: `name` (String, required, maxlength 100, trim), `email` (String, required, unique, maxlength 255, lowercase, email-format regex), `password` (String, required, minlength 8, maxlength 128, `select: false`), `avatar` (String, maxlength 500), `role` (enum `['user','admin']`, default `'user'`), `createdAt` (Date, default `Date.now`)
    - Add unique index on `email`
    - Add `pre('save')` hook: when `password` is modified, hash it with `bcrypt.hash(password, 10)`
    - Add instance method `comparePassword(candidate)` returning `bcrypt.compare(candidate, this.password)`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 5.2_

  - [ ]* 3.2 Write property test for User model validation (Property 1)
    - File: `tests/unit/models/user.model.test.js`
    - **Property 1: User Model Rejects Invalid Inputs**
    - Use `fast-check` with `mongodb-memory-server`; generate user docs with at least one invalid or missing required field and assert Mongoose throws a validation error and no document is persisted
    - Also test duplicate email constraint
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**


- [x] 4. Implement user registration API
  - [x] 4.1 Create JWT utility helpers
    - Write `src/utils/jwt.js` exporting `signToken(payload, expiresIn?)` and `verifyToken(token)`
    - `signToken` uses `JWT_SECRET` env var; default expiry from `TOKEN_EXPIRY` env var (fallback `'7d'`)
    - `verifyToken` throws `JsonWebTokenError` / `TokenExpiredError` on failure
    - _Requirements: 5.1, 6.4, 7.1_

  - [x] 4.2 Implement registration in `src/controllers/auth.controller.js`
    - Export `register(req, res, next)` async handler (wrapped with `asyncHandler`)
    - Create `asyncHandler` utility in `src/utils/asyncHandler.js`
    - Check for existing email → 400 `'User already exists'`
    - Create user via `User.create()` (bcrypt hashing handled by pre-save hook)
    - Sign JWT; return 201 `{ token, user: { id, name, email } }` — never include password
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 4.3 Add express-validator rules and wire the register route
    - Write `src/routes/auth.routes.js` with `POST /register` route
    - Apply validation chain: `name` required; `email` valid format; `password` length 8–128
    - Write `src/middleware/validate.middleware.js` that runs `validationResult` and returns 400 with `{ errors: [{ field, message }] }` on failure
    - Mount `authRoutes` in `src/app.js` at `/api/auth`
    - _Requirements: 5.4, 1.3_

  - [ ]* 4.4 Write property test for registration rejects invalid inputs (Property 4)
    - File: `tests/unit/models/user.model.test.js` (extend) or new file
    - **Property 4: Registration Rejects Invalid Inputs**
    - Generate payloads with missing fields, invalid email format, password outside 8–128 chars; assert HTTP 400 and error body identifies each bad field; assert no User document created
    - **Validates: Requirements 5.3, 5.4**


- [x] 5. Implement user login API
  - [x] 5.1 Add `login` handler to `src/controllers/auth.controller.js`
    - Export `login(req, res, next)` async handler
    - `User.findOne({ email }).select('+password')` → compare with `comparePassword()`
    - On mismatch (no user or wrong password): return 400 `'Invalid credentials'` — same message for both cases
    - On success: sign JWT; return 200 `{ token, user: { id, name, email } }`
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x] 5.2 Wire login route with validation
    - Add `POST /login` to `src/routes/auth.routes.js` with express-validator: `email` valid format, `password` present and 8–128 chars
    - _Requirements: 6.5_

  - [ ]* 5.3 Write property test for registration returns valid JWT and user shape (Property 3)
    - File: `tests/unit/auth.controller.test.js`
    - **Property 3: Registration Returns Valid JWT and User Shape**
    - Generate valid registration payloads; assert response contains a verifiable JWT with user's ID, and user object has `id`, `name`, `email` but no `password` field
    - **Validates: Requirements 5.1, 5.2**

- [x] 6. Implement JWT authentication middleware
  - [x] 6.1 Write `src/middleware/auth.middleware.js`
    - Extract `Bearer <token>` from `Authorization` header; missing/malformed → 401 `'No token, authorization denied'`
    - Call `verifyToken(token)`; invalid/expired → 401 `'Token is not valid'`
    - `User.findById(decoded.id)` ; not found → 401 `'Token is not valid'`; DB error → 500 `'Server error'`
    - Attach user to `req.user`; call `next()`
    - Export `protect` function; apply it in `src/app.js` to `subscriptions`, `analytics`, `ai`, and `dashboard` route groups
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

  - [ ]* 6.2 Write property test for JWT middleware enforces token validity (Property 5)
    - File: `tests/unit/auth.middleware.test.js`
    - **Property 5: JWT Auth Middleware Enforces Token Validity**
    - For absent, malformed, expired tokens, and non-existent user IDs: assert 401 and route handler NOT called. For valid tokens: assert `req.user` is populated and `next()` is called.
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4**

- [x] 7. Checkpoint — server, auth, and DB wired end-to-end
  - Ensure the server starts, connects to the in-memory DB in test mode, and the `/api/auth/register` + `/api/auth/login` routes return correct responses. Ensure all tests pass, ask the user if questions arise.


- [x] 8. Create the Subscription data model
  - [x] 8.1 Implement `src/models/Subscription.js`
    - Define Mongoose schema with all fields per design: `userId` (ObjectId ref User, required, indexed), `serviceName` (String, required, maxlength 100, trim), `category` (String, maxlength 50, trim), `monthlyCost` (Number, required, min 0, max 999999.99, getter rounds to 2 decimals), `billingCycle` (enum `['monthly','quarterly','yearly']`, required), `startDate` (Date, required), `renewalDate` (Date, indexed), `status` (enum `['active','inactive']`, default `'active'`, indexed), `paymentMethod` (String, maxlength 50), `notes` (String, maxlength 500)
    - Enable `{ timestamps: true }` for automatic `createdAt`/`updatedAt`
    - Add compound indexes: `{ userId: 1, status: 1 }` and `{ userId: 1, renewalDate: 1 }`
    - Add `toJSON` transform to append alias fields: `name` = `serviceName`, `cost` = `monthlyCost`, `nextBillingDate` = `renewalDate`, `id` = `_id`
    - Add cascade-delete hook: `User.pre('deleteOne', ...)` calls `Subscription.deleteMany({ userId })`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [ ]* 8.2 Write property test for Subscription model field preservation (Property 2)
    - File: `tests/unit/models/subscription.model.test.js`
    - **Property 2: Subscription Model Field Preservation (Round Trip)**
    - Generate valid subscription objects with all required fields; save then retrieve by `_id`; assert all saved field values are preserved exactly (monthlyCost rounded to 2 decimal places)
    - **Validates: Requirements 4.1, 4.3, 4.4**


- [x] 9. Implement Subscription CRUD APIs
  - [x] 9.1 Implement `src/controllers/subscription.controller.js` — Create and Read All
    - Export `createSubscription(req, res, next)`: validate required fields, set `userId` from `req.user._id`, create document, return 201 with created doc (alias fields included via `toJSON`)
    - Export `getSubscriptions(req, res, next)`: query `{ userId: req.user._id }`, sort `{ createdAt: -1 }`, return 200 with array (may be empty)
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 9.1, 9.2, 9.3, 9.4_

  - [x] 9.2 Implement Read Single, Update, and Delete in `subscription.controller.js`
    - Export `getSubscription(req, res, next)`: validate ObjectId format (400 on invalid), find by `{ _id: id, userId }` → 404 `'Subscription not found'` if missing; return 200 with doc
    - Export `updateSubscription(req, res, next)`: ownership check → build update object from allowed fields only → reject if no valid fields (400 `'No valid fields to update'`) → `findOneAndUpdate` with `{ new: true }`, return 200
    - Export `deleteSubscription(req, res, next)`: ownership check → `findOneAndDelete` → 200 `'Subscription removed'`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 12.1, 12.2, 12.3, 12.4_

  - [x] 9.3 Create `src/routes/subscription.routes.js` and mount in app
    - Define routes: `POST /`, `GET /`, `GET /:id`, `PUT /:id`, `DELETE /:id`
    - Apply express-validator rules per endpoint; run `validate` middleware
    - Mount at `/api/subscriptions` with `protect` in `src/app.js`
    - _Requirements: 8.1–8.5, 9.1–9.5, 10.1–10.5, 11.1–11.7, 12.1–12.5_

  - [ ]* 9.4 Write property test for subscription ownership isolation (Property 6)
    - File: `tests/integration/subscription.routes.test.js`
    - **Property 6: Subscription Ownership Isolation**
    - Generate two distinct users; assert user A cannot read, update, or delete subscriptions belonging to user B; all such attempts return 404 regardless of subscription existence
    - **Validates: Requirements 9.1, 10.1, 10.3, 11.4, 12.3**

  - [ ]* 9.5 Write property test for subscription retrieval ordering invariant (Property 7)
    - File: `tests/integration/subscription.routes.test.js` (extend)
    - **Property 7: Subscription Retrieval Ordering Invariant**
    - Generate N subscriptions for a user; assert GET /api/subscriptions returns all N sorted so `createdAt[i] >= createdAt[i+1]` for all adjacent pairs
    - **Validates: Requirements 9.2**

  - [ ]* 9.6 Write property test for partial update preserves non-updated fields (Property 8)
    - File: `tests/integration/subscription.routes.test.js` (extend)
    - **Property 8: Partial Update Preserves Non-Updated Fields**
    - Generate a subscription and a partial update payload; assert updated fields reflect new values and non-included fields retain originals; assert `userId` is always unchanged
    - **Validates: Requirements 11.1, 11.2**

  - [ ]* 9.7 Write property test for delete then not found (Property 9)
    - File: `tests/integration/subscription.routes.test.js` (extend)
    - **Property 9: Delete Then Not Found**
    - For any owned subscription, after successful DELETE, subsequent GET returns 404
    - **Validates: Requirements 12.1**


- [x] 10. Implement the Dashboard API
  - [x] 10.1 Create dashboard route and inline controller
    - Write `src/routes/dashboard.routes.js` (or inline in `app.js`) with `GET /api/dashboard`
    - Handler delegates to `analytics.service.getMonthlySummary()` and `ai.service.getInsights()` (stub services — full impl in tasks 11 and 12)
    - Fetch 5 most recent subscriptions: `Subscription.find({ userId }).sort({ createdAt: -1, _id: -1 }).limit(5)`
    - Compute `upcomingRenewals` as renewalDate within next 30 days (different from summary's 7-day window)
    - Return 200 `{ monthlySpend, activePlans, upcomingRenewals, savings, recentSubscriptions, insights }` capped at 20 insights
    - Return 401 if no valid token
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5_

- [x] 11. Implement Analytics Service and routes
  - [x] 11.1 Write `src/services/analytics.service.js` — `getMonthlySummary(userId)`
    - Aggregation pipeline 1: `{ $match: { userId, status:'active' } }` → `$group` to sum `monthlyCost` and count docs → returns `monthlySpend` and `activePlans`
    - Pipeline 2: find subscriptions where `renewalDate` ∈ [today, today+7 days] → `upcomingRenewals`
    - Pipeline 3: match `status:'inactive'` → `$group` sum → `savings`
    - Return `{ monthlySpend, activePlans, upcomingRenewals, savings }`
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_

  - [x] 11.2 Write `getCategoryBreakdown(userId)` in analytics service
    - Aggregation: match active, `$group` by `$ifNull(['$category','Uncategorized'])`, sum `monthlyCost`, `$project` with `$round`, `$sort` by `totalSpend -1, category 1`
    - Return array of `{ category, totalSpend }`
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5_

  - [x] 11.3 Write `getSpendingPrediction(userId)` in analytics service
    - Group active subscriptions by `YYYY-MM` (using `$dateToString` on `startDate`)
    - If < 2 completed months: project current total flat for next 3 months (0% growth)
    - If ≥ 2 months: compute month-over-month growth rates → mean → apply iteratively for 3 months using `Math.round(projected * (1 + meanRate) * 100) / 100`
    - Return `{ currentMonthSpend, predictedMonths: [{ month: 'YYYY-MM', predictedSpend }] }`
    - _Requirements: 21.1, 21.2, 21.3, 21.4_

  - [x] 11.4 Write `getRecommendations(userId)` in analytics service
    - Pass 1 — Duplicates: `$group` by `{ toLower(serviceName), toLower(category) }` where count > 1; potentialSavings = sum of all but lowest-cost member
    - Pass 2 — High cost: compute mean active cost via aggregation; filter subscriptions above mean; potentialSavings = `(cost - mean)` rounded to 2 decimal places
    - Pass 3 — Inactive: find all inactive; potentialSavings = monthlyCost
    - Return array of `{ type, description, serviceName, potentialSavings }`
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5_

  - [x] 11.5 Create `src/controllers/analytics.controller.js` and `src/routes/analytics.routes.js`
    - Controller handlers: `getSummary`, `getCategories`, `getPrediction`, `getRecommendations` — each calls corresponding service function; 500 on DB error
    - Routes: `GET /summary`, `GET /categories`, `GET /prediction`, `GET /recommendations` — all protected
    - Mount at `/api/analytics` with `protect` in `src/app.js`
    - _Requirements: 13.5, 13.6, 21.4, 22.4, 23.5_


  - [ ]* 11.6 Write property test for cost aggregation correctness (Property 10)
    - File: `tests/unit/analytics.service.test.js`
    - **Property 10: Cost Aggregation Correctness**
    - Generate arrays of subscriptions with mixed statuses; assert `monthlySpend` equals sum of active `monthlyCost` and `savings` equals sum of inactive `monthlyCost`, both rounded to 2 decimal places
    - **Validates: Requirements 13.1, 13.4**

  - [ ]* 11.7 Write property test for upcoming renewals date invariant (Property 11)
    - File: `tests/unit/analytics.service.test.js` (extend)
    - **Property 11: Upcoming Renewals Date Invariant**
    - Generate subscriptions with varied renewalDates; assert all items in `upcomingRenewals` have renewalDate within [today, today+7] and no subscription outside that window appears
    - **Validates: Requirements 13.3**

  - [ ]* 11.8 Write property test for category aggregation totals match source data (Property 17)
    - File: `tests/unit/analytics.service.test.js` (extend)
    - **Property 17: Category Aggregation Totals Match Source Data**
    - Generate active subscriptions; assert sum of all `totalSpend` values equals sum of all `monthlyCost`; assert null-category items grouped under `'Uncategorized'`; assert sorted by totalSpend descending with alphabetical tie-breaking
    - **Validates: Requirements 22.1, 22.2, 22.3**

  - [ ]* 11.9 Write property test for spending prediction growth rate application (Property 18)
    - File: `tests/unit/analytics.service.test.js` (extend)
    - **Property 18: Spending Prediction Monotonically Applies Growth Rate**
    - For users with ≥ 2 months data: assert `predictedSpend[N+1] === round(predictedSpend[N] * (1 + meanGrowthRate), 2)`. For users with < 2 months: assert all 3 predicted months equal current total (0% growth)
    - **Validates: Requirements 21.1, 21.3**

  - [ ]* 11.10 Write property test for duplicate recommendation savings calculation (Property 19)
    - File: `tests/unit/analytics.service.test.js` (extend)
    - **Property 19: Duplicate Recommendation Savings Calculation**
    - Generate groups of 2+ active subscriptions sharing same serviceName and category; assert potentialSavings equals sum of monthlyCost of all but the lowest-cost member, rounded to 2 decimal places
    - **Validates: Requirements 23.1**


- [x] 12. Implement AI Insights Service and route
  - [x] 12.1 Write `src/services/ai.service.js` — `getInsights(userId)`
    - Rule 1: if `sum(active.monthlyCost) > 5000` → push `{ type:'high_spending', message, data:{ total } }`
    - Rule 2: for each subscription where `renewalDate ∈ [today, today+3d]` → push `{ type:'renewal_alert', message:'<name> renews in N days', data: sub }`
    - Rule 3: for each inactive subscription → push `{ type:'unused_service', message:'<name> is inactive but costs $X/mo', data: sub }`
    - Cap result at 20 items
    - _Requirements: 14.1, 14.2, 14.3, 14.4_

  - [x] 12.2 Create `src/controllers/ai.controller.js` and `src/routes/ai.routes.js`
    - Controller: `getInsights(req, res, next)` calls `aiService.getInsights(req.user._id)`; return 200 `{ insights }`; 500 on DB error
    - Route: `GET /insights` protected
    - Mount at `/api/ai` in `src/app.js`
    - _Requirements: 14.5, 14.6_

  - [ ]* 12.3 Write property test for AI insight rules are exhaustive and bounded (Property 12)
    - File: `tests/unit/ai.service.test.js`
    - **Property 12: AI Insight Rules Are Exhaustive and Bounded**
    - Generate subscription datasets; assert: high_spending present iff sum > 5000; renewal_alert present for each sub with renewalDate within 3 days; unused_service present for each inactive sub; total insights length ≤ 20
    - **Validates: Requirements 14.1, 14.2, 14.3, 14.4**

- [x] 13. Implement Email Service
  - [x] 13.1 Write `src/services/email.service.js`
    - Initialize Nodemailer transporter at module load using `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`
    - If any required var is missing: log `'Email service misconfigured: [missing vars]'` and set `transporter = null` (no crash)
    - Export `sendRenewalReminder(user, subscription)`: if `transporter` is null, return silently
    - Compose email: `from` = `EMAIL_FROM || EMAIL_USER`, `to` = `user.email`, `subject` = `'Subscription Renewal Reminder: <serviceName>'`, HTML body containing `serviceName`, `renewalDate` (YYYY-MM-DD formatted), `$monthlyCost`
    - On success: log `'Reminder sent for <serviceName> to <email>'`
    - On failure: log error and rethrow to caller
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_

  - [ ]* 13.2 Write property test for email content contains required fields (Property 13)
    - File: `tests/unit/email.service.test.js`
    - **Property 13: Email Content Contains Required Fields**
    - Generate subscription objects and user objects; mock `transporter.sendMail`; assert composed email HTML body contains `serviceName`, `renewalDate` as YYYY-MM-DD, and `$monthlyCost`; assert subject matches `'Subscription Renewal Reminder: <serviceName>'`
    - **Validates: Requirements 16.2, 16.4**


- [x] 14. Implement Cron-based Renewal Reminder Job
  - [x] 14.1 Create the renewal reminder cron job
    - Create `src/jobs/reminders.js` exporting `scheduleRenewalReminders()`
    - Register `node-cron` schedule `'0 9 * * *'` (09:00 AM daily)
    - Inside handler: compute UTC today + 1 day and today + 3 days; query `Subscription.find({ status:'active', renewalDate: { $gte: tomorrow, $lte: in3 } }).populate('userId','name email')`
    - Iterate subscriptions: call `sendRenewalReminder(sub.userId, sub)` in try/catch; log error and continue on failure (do not rethrow)
    - On success per email: logger logs confirmation
    - Wire `scheduleRenewalReminders()` call into `server.js` after DB connect
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_

- [x] 15. Add Search, Filter, and Pagination to GET /api/subscriptions
  - [x] 15.1 Extend `getSubscriptions` controller for filtering and search
    - Read `category`, `status`, `search` query params; build Mongoose query filter object
    - `category`: case-insensitive exact match using `new RegExp('^' + category + '$', 'i')`
    - `status`: exact match; validate against `['active','inactive']` → 400 on invalid value
    - `search`: max 100 chars; case-insensitive regex on `serviceName`
    - Apply all provided filters with logical AND
    - Return 200 with filtered array (empty array if no matches)
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7_

  - [x] 15.2 Extend `getSubscriptions` controller for pagination
    - Read `page` and `limit` query params; parse as integers
    - Default `page = 1`, `limit = 10`; clamp `limit` to range 1–100; treat ≤ 0 or non-integer as invalid → default
    - Execute query with `.skip((page-1)*limit).limit(limit)`
    - Count total matching documents with `countDocuments(filter)`
    - Return `{ data: [...], pagination: { total, page, totalPages: Math.ceil(total/limit), limit } }`
    - If `page > totalPages && totalPages > 0`: return 200 with empty `data` and correct metadata
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5_

  - [ ]* 15.3 Write property test for filter results satisfy all predicates (Property 15)
    - File: `tests/integration/subscription.routes.test.js` (extend)
    - **Property 15: Filter Results Satisfy All Filter Predicates**
    - Generate combinations of category/status/search parameters; assert every returned subscription satisfies all provided predicates simultaneously; no violating document appears
    - **Validates: Requirements 18.1, 18.2, 18.3, 18.4**

  - [ ]* 15.4 Write property test for pagination metadata arithmetic correctness (Property 16)
    - File: `tests/integration/subscription.routes.test.js` (extend)
    - **Property 16: Pagination Metadata Arithmetic Correctness**
    - Generate total T, page P, limit L; assert `totalPages === ceil(T/L)`, `data.length <= L`, `data.length === 0` when `P > totalPages && T > 0`; assert defaults applied for invalid/absent params
    - **Validates: Requirements 19.1, 19.2, 19.4, 19.5**


- [x] 16. Add Security Middleware to `app.js`
  - [x] 16.1 Configure and apply Helmet, CORS, and Rate Limiting
    - Apply `helmet({ contentSecurityPolicy: true, strictTransportSecurity: true, frameguard: { action:'deny' }, noSniff: true, referrerPolicy: { policy:'strict-origin-when-cross-origin' } })`
    - Configure CORS: read `ALLOWED_ORIGINS` env var (default `'http://localhost:3000'`), split by comma; origin callback rejects unlisted origins with `Error('CORS policy: origin not allowed')`; methods: `GET,POST,PUT,DELETE,OPTIONS`; `credentials: false`
    - Configure `express-rate-limit`: `windowMs: 15*60*1000`, `max: 100`, message `'Too many requests, please try again later'`, `standardHeaders: true`, `legacyHeaders: false`; respond with 429 + `Retry-After` header on limit exceeded
    - Apply in order: helmet → cors → rateLimit → express.json in `src/app.js`
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5_

- [x] 17. Implement Premium Analytics Features
  - [x] 17.1 Wire `getSpendingPrediction` and `getRecommendations` into their routes and confirm end-to-end
    - These functions were implemented in task 11 (steps 11.3 and 11.4) and routes wired in 11.5
    - Verify integration: `GET /api/analytics/prediction` and `GET /api/analytics/recommendations` return correct shapes
    - Update dashboard controller to optionally include prediction data if needed
    - _Requirements: 21.1–21.4, 23.1–23.5_

  - [x] 17.2 Wire `getCategoryBreakdown` route and confirm end-to-end
    - Implemented in task 11.2 and routed in 11.5
    - Verify `GET /api/analytics/categories` aggregation pipeline returns correct sorted result with `'Uncategorized'` grouping
    - _Requirements: 22.1–22.5_


- [x] 18. Implement Centralized Error Handling and Custom Error Classes
  - [x] 18.1 Create custom error classes in `src/utils/errors.js`
    - Define `AppError(message, status)`, `NotFoundError(m)` (404), `AuthenticationError(m)` (401), `AuthorizationError(m)` (403), `ValidationError(m)` (400)
    - All extend `Error` and carry a `.status` property
    - _Requirements: 1.5, design error strategy_

  - [x] 18.2 Replace the error middleware stub with the full implementation in `src/middleware/error.middleware.js`
    - Log error with Winston: `{ type, message, path, timestamp }`
    - Map error types to HTTP status codes: Mongoose `ValidationError` → 400, `MongoServerError` duplicate key → 400, custom `AppError` subclasses → their `.status`, default → 500
    - Include `stack` field in response only when `NODE_ENV !== 'production'`
    - Return `{ error: message, status }`
    - Refactor controllers to throw typed errors instead of inline `res.status()` where appropriate (or use `asyncHandler` + typed throws)
    - _Requirements: 1.5, design error handling section_

  - [x] 18.3 Apply `asyncHandler` wrapper to all controller functions
    - Ensure every async controller uses `asyncHandler` from `src/utils/asyncHandler.js` so no try/catch is needed and all rejections call `next(err)`
    - Verify the `validate.middleware.js` returns 400 with `{ errors: [{ field, message }] }` on validation failure
    - _Requirements: 5.4, 6.5, 8.3, 10.4, 11.5_

  - [ ]* 18.4 Write property test for production mode excludes stack traces (Property 20)
    - File: `tests/unit/error.middleware.test.js`
    - **Property 20: Production Mode Excludes Stack Traces**
    - For any error thrown in a route handler: when `NODE_ENV === 'production'`, response SHALL NOT contain `stack`; when `NODE_ENV !== 'production'`, response SHALL contain `stack`
    - **Validates: Requirements 25.9, 25.10 (design error handling)**

- [x] 19. Checkpoint — full integration pass
  - Ensure all tests pass, ask the user if questions arise. Run `npm test -- --run` to confirm all unit, integration, and smoke tests pass against `mongodb-memory-server`. Verify the smoke test `GET /api/health` returns 200.


- [x] 20. Set up Testing Infrastructure and Write Remaining Integration/Smoke Tests
  - [x] 20.1 Configure Jest with `mongodb-memory-server`
    - Add `jest.config.js` in `backend/` with `testEnvironment: 'node'`, `testMatch: ['**/tests/**/*.test.js']`
    - Create `tests/setup.js` that starts `MongoMemoryServer` before all tests, sets `MONGO_URI` env var, and stops it after all tests
    - Add `globalSetup` / `globalTeardown` or `setupFilesAfterFramework` references in Jest config
    - _Requirements: design testing strategy_

  - [x] 20.2 Write integration tests for auth routes
    - File: `tests/integration/auth.routes.test.js`
    - Use `supertest` against the Express app
    - Test cases: `POST /register` with valid payload → 201 + JWT; duplicate email → 400; invalid email format → 400; short password → 400
    - `POST /login` → correct creds → 200 + JWT; wrong password → 400 `'Invalid credentials'`; unknown email → 400 `'Invalid credentials'`
    - `GET /subscriptions` without token → 401
    - _Requirements: 5.1–5.4, 6.1–6.5_

  - [x] 20.3 Write integration tests for analytics and dashboard routes
    - File: `tests/integration/analytics.routes.test.js`
    - Test category aggregation returns correct grouping on a known dataset
    - Test CORS: request from allowed origin → passes; disallowed origin → 403
    - Test rate limiting: 101 requests from same IP within window → 429 on 101st
    - File: `tests/integration/dashboard.routes.test.js`
    - **Property 14: Dashboard Response Completeness** — assert response contains all 6 required keys with correct types and size constraints
    - **Validates: Requirements 17.1, 17.3, 17.4**

  - [x] 20.4 Write smoke tests
    - File: `tests/smoke/startup.test.js`
    - Test: server starts and `GET /api/health` returns 200
    - Test: MongoDB connection established on startup
    - Test: email service gracefully disabled when env vars absent (transporter = null, no crash)
    - Test: missing required env var at startup → process exits with code 1
    - _Requirements: 1.4, 1.6, 2.2, 16.5, 24.2_

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP build.
- Each task references specific requirements for full traceability.
- Checkpoints at tasks 7, 19 ensure incremental validation at key milestones.
- All 20 correctness properties from the design are covered by dedicated property test sub-tasks.
- `mongodb-memory-server` is used in all tests so no real MongoDB instance is required in CI.
- The implementation language is **JavaScript (Node.js/Express)** throughout.
- Backend root directory: `j:\Mern Stack Project\Subscription Tracker\backend\`


## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["3.1", "4.1"] },
    { "id": 4, "tasks": ["3.2", "4.2", "8.1"] },
    { "id": 5, "tasks": ["4.3", "4.4", "8.2"] },
    { "id": 6, "tasks": ["5.1"] },
    { "id": 7, "tasks": ["5.2", "5.3", "6.1"] },
    { "id": 8, "tasks": ["6.2", "9.1", "20.1"] },
    { "id": 9, "tasks": ["9.2", "10.1"] },
    { "id": 10, "tasks": ["9.3", "11.1", "13.1"] },
    { "id": 11, "tasks": ["9.4", "9.5", "11.2", "12.1", "13.2"] },
    { "id": 12, "tasks": ["9.6", "9.7", "11.3", "11.4", "12.2", "14.1"] },
    { "id": 13, "tasks": ["11.5", "12.3"] },
    { "id": 14, "tasks": ["11.6", "11.7", "11.8", "11.9", "11.10", "15.1"] },
    { "id": 15, "tasks": ["15.2", "16.1"] },
    { "id": 16, "tasks": ["15.3", "15.4", "17.1", "17.2", "18.1"] },
    { "id": 17, "tasks": ["18.2"] },
    { "id": 18, "tasks": ["18.3", "18.4"] },
    { "id": 19, "tasks": ["20.2"] },
    { "id": 20, "tasks": ["20.3", "20.4"] }
  ]
}
```
