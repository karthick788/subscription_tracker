# Requirements Document

## Introduction

SubTrack AI is a MERN-based subscription tracking backend system that helps users manage their recurring subscriptions, monitor spending patterns, receive renewal reminders, and gain AI-powered insights for cost optimization. The system provides RESTful APIs for subscription management, analytics, intelligent recommendations, and automated email notifications.

## Glossary

- **Backend_System**: The Express.js server application that handles all API requests and business logic
- **Database**: MongoDB instance storing user and subscription data
- **User**: An authenticated account holder who can manage subscriptions
- **Subscription**: A recurring service payment tracked by a User
- **Authentication_Middleware**: JWT-based token verification for protected routes
- **Analytics_Engine**: Module calculating spending metrics and upcoming renewals
- **AI_Insight_Engine**: Rule-based intelligence system generating recommendations
- **Reminder_System**: Cron-based job sending email notifications for upcoming renewals
- **Dashboard_API**: Single endpoint providing complete overview data
- **Security_Layer**: Middleware stack including helmet, cors, and rate limiting
- **Error_Handler**: Centralized Express error handling middleware

## Requirements

### Requirement 1: Project Structure and Server Setup

**User Story:** As a developer, I want a well-organized Express server structure, so that the codebase is maintainable and scalable.

#### Acceptance Criteria

1. THE Backend_System SHALL contain the following top-level folders under src/: config, controllers, middleware, models, routes, services, and utils
2. WHEN the server initializes, THE Backend_System SHALL enable JSON body parsing with a maximum request body size of 10MB
3. THE Backend_System SHALL serve all API endpoints under the /api base route prefix
4. WHEN the server starts successfully, THE Backend_System SHALL log the listening port number to the console
5. WHEN an unhandled error propagates to the top-level error handler, THE Backend_System SHALL return an HTTP 500 response with a JSON body containing an error message field
6. WHEN a fatal startup error occurs (e.g., port already in use), THE Backend_System SHALL log the error to the console and terminate the process with a non-zero exit code

### Requirement 2: Database Connection

**User Story:** As a system administrator, I want reliable MongoDB connectivity, so that data persists correctly.

#### Acceptance Criteria

1. WHEN the server starts, THE Backend_System SHALL establish a connection to MongoDB using Mongoose with the URI from the MONGO_URI environment variable
2. WHEN the MongoDB connection is established successfully, THE Backend_System SHALL log "MongoDB connected" to the console
3. IF the initial connection attempt fails after 3 retries with 5-second delays, THEN THE Backend_System SHALL log the error message and terminate the process with a non-zero exit code
4. THE Backend_System SHALL configure a Mongoose connection pool with a minimum of 5 and maximum of 10 connections
5. IF the MONGO_URI environment variable is absent or empty at startup, THEN THE Backend_System SHALL log "MONGO_URI is required" and terminate the process with a non-zero exit code
6. IF the MongoDB URI contains invalid credentials, THEN THE Backend_System SHALL log an authentication error and terminate the process with a non-zero exit code

### Requirement 3: User Data Model

**User Story:** As a developer, I want a User model schema, so that user accounts can be stored and validated.

#### Acceptance Criteria

1. THE User_Model SHALL include the following fields: name (String, max 100 chars, required), email (String, max 255 chars, required, unique), password (String, min 8 chars, max 128 chars, required), avatar (String, max 500 chars, optional), role (String, enum: ["user", "admin"], default: "user"), and createdAt (Date, auto-set on creation)
2. IF a document is saved with a duplicate email, THEN THE User_Model SHALL throw a validation error indicating the email is already in use
3. IF a document is saved without name, email, or password, THEN THE User_Model SHALL throw a validation error identifying each missing required field
4. IF a document is saved with an email that does not match a valid email format, THEN THE User_Model SHALL throw a validation error indicating the email format is invalid
5. IF a document is saved with a password shorter than 8 characters, THEN THE User_Model SHALL throw a validation error indicating the minimum password length requirement

### Requirement 4: Subscription Data Model

**User Story:** As a developer, I want a Subscription model schema, so that subscription data can be stored with proper relationships.

#### Acceptance Criteria

1. THE Subscription_Model SHALL include the following fields: userId (ObjectId, ref: User, required), serviceName (String, max 100 chars, required), category (String, max 50 chars, optional), monthlyCost (Number, min: 0.00, max: 999999.99, 2 decimal places, required), billingCycle (String, enum: ["monthly", "quarterly", "yearly"], required), startDate (Date, required), renewalDate (Date, optional), status (String, enum: ["active", "inactive"], default: "active"), paymentMethod (String, max 50 chars, optional), notes (String, max 500 chars, optional)
2. THE Subscription_Model SHALL reference the User model through the userId field using a MongoDB ObjectId reference
3. IF a document is saved without userId, serviceName, monthlyCost, billingCycle, or startDate, THEN THE Subscription_Model SHALL throw a validation error identifying each missing required field
4. IF a document is saved with a billingCycle value not in ["monthly", "quarterly", "yearly"], THEN THE Subscription_Model SHALL throw a validation error listing valid options
5. THE Subscription_Model SHALL automatically set createdAt and updatedAt timestamps on creation and update respectively
6. WHEN the associated User document is deleted, THE Subscription_Model SHALL cascade-delete all Subscription documents referencing that userId

### Requirement 5: User Registration

**User Story:** As a new user, I want to register an account, so that I can access the subscription tracking system.

#### Acceptance Criteria

1. WHEN a POST request to /api/auth/register is received with valid name, email (valid format), and password (8–128 characters), THE Backend_System SHALL create a new User account and return a 201 status with a JSON body containing the user's id, name, email, and a JWT token with 24-hour expiry
2. WHEN creating a User account, THE Backend_System SHALL hash the password using bcrypt with a minimum of 10 salt rounds before persisting to the Database
3. IF the provided email already exists in the Database, THEN THE Backend_System SHALL return a 400 status with message "User already exists" without creating a new account
4. IF the request body is missing name, email, or password, or if email format is invalid, or if password length is outside 8–128 characters, THEN THE Backend_System SHALL return a 400 status with a JSON body identifying each invalid or missing field

### Requirement 6: User Authentication

**User Story:** As a registered user, I want to log in with my credentials, so that I can access my subscription data.

#### Acceptance Criteria

1. WHEN a POST request to /api/auth/login is received with a valid email format and a password between 8 and 128 characters, THE Backend_System SHALL look up the user by email and compare the provided password against the stored bcrypt hash
2. IF the email does not exist in the Database, THEN THE Backend_System SHALL return a 400 status with message "Invalid credentials"
3. IF the password does not match the stored hash, THEN THE Backend_System SHALL return a 400 status with message "Invalid credentials"
4. WHEN login succeeds, THE Backend_System SHALL return a 200 status with a JSON body containing the user's id, name, email, and a JWT token with 24-hour expiry
5. IF the request body is missing email or password, or if email format is invalid, THEN THE Backend_System SHALL return a 400 status with a JSON body identifying each invalid or missing field

### Requirement 7: JWT Authentication Middleware

**User Story:** As a system architect, I want protected routes to verify JWT tokens, so that only authenticated users can access their data.

#### Acceptance Criteria

1. WHEN a request to a protected route includes an Authorization header with a valid Bearer token, THE Authentication_Middleware SHALL verify the token signature using JWT_SECRET, decode the user ID, look up the user in the Database, attach the user object to req.user, and call next()
2. IF the Authorization header is absent or does not follow the "Bearer <token>" format, THEN THE Authentication_Middleware SHALL return a 401 status with message "No token, authorization denied"
3. IF the token signature is invalid, expired, or malformed, THEN THE Authentication_Middleware SHALL return a 401 status with message "Token is not valid"
4. IF the decoded user ID does not match any User in the Database, THEN THE Authentication_Middleware SHALL return a 401 status with message "Token is not valid"
5. IF a Database error occurs during user lookup, THEN THE Authentication_Middleware SHALL return a 500 status with message "Server error"

### Requirement 8: Create Subscription

**User Story:** As a user, I want to add a new subscription, so that I can track my recurring payments.

#### Acceptance Criteria

1. WHEN an authenticated POST request to /api/subscriptions is received with serviceName (String), monthlyCost (positive number ≤ 999999.99), billingCycle (one of: monthly, quarterly, yearly), and startDate (valid date), THE Backend_System SHALL create a new Subscription with status defaulting to "active" and return a 201 status with the created subscription document
2. IF the request does not include a valid Bearer token, THEN THE Backend_System SHALL return a 401 status with message "No token, authorization denied"
3. IF serviceName, monthlyCost, billingCycle, or startDate is missing or invalid, THEN THE Backend_System SHALL return a 400 status with a JSON body identifying each missing or invalid field
4. IF billingCycle is not one of ["monthly", "quarterly", "yearly"], THEN THE Backend_System SHALL return a 400 status with message "billingCycle must be one of: monthly, quarterly, yearly"
5. THE Backend_System SHALL set the userId field of the created Subscription to the authenticated user's ID extracted from the JWT token

### Requirement 9: Read All Subscriptions

**User Story:** As a user, I want to view all my subscriptions, so that I can see my complete subscription list.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/subscriptions is received, THE Backend_System SHALL query the Database for all Subscription documents where userId matches the authenticated user's ID from req.user
2. WHEN returning subscriptions, THE Backend_System SHALL sort results by createdAt timestamp in descending order
3. WHEN retrieval succeeds, THE Backend_System SHALL return a 200 status with a JSON array of subscription documents
4. IF the authenticated user has no subscriptions, THEN THE Backend_System SHALL return a 200 status with an empty array
5. IF a Database error occurs during retrieval, THEN THE Backend_System SHALL return a 500 status with message "Server error"

### Requirement 10: Read Single Subscription

**User Story:** As a user, I want to view details of a specific subscription, so that I can see complete information about one service.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/subscriptions/:id is received, THE Backend_System SHALL look up the Subscription by id and verify that its userId matches the authenticated user's ID before returning it
2. IF the subscription does not exist in the Database, THEN THE Backend_System SHALL return a 404 status with message "Subscription not found"
3. IF the subscription's userId does not match the authenticated user's ID, THEN THE Backend_System SHALL return a 404 status with message "Subscription not found"
4. IF the provided :id is not a valid MongoDB ObjectId format, THEN THE Backend_System SHALL return a 400 status indicating the ID format is invalid
5. WHEN retrieval succeeds, THE Backend_System SHALL return a 200 status with all fields of the subscription document

### Requirement 11: Update Subscription

**User Story:** As a user, I want to edit my subscription details, so that I can keep information current when services change.

#### Acceptance Criteria

1. WHEN an authenticated PUT request to /api/subscriptions/:id is received with at least one valid updatable field, THE Backend_System SHALL verify ownership and update the specified Subscription with only the provided fields
2. THE Backend_System SHALL allow partial updates of any of the following fields: serviceName, category, monthlyCost, billingCycle, startDate, renewalDate, status, paymentMethod, notes (userId is not updatable)
3. IF the subscription does not exist, THEN THE Backend_System SHALL return a 404 status with message "Subscription not found"
4. IF the subscription's userId does not match the authenticated user's ID, THEN THE Backend_System SHALL return a 404 status with message "Subscription not found"
5. IF the request body contains no valid updatable fields, THEN THE Backend_System SHALL return a 400 status with message "No valid fields to update"
6. WHEN update succeeds, THE Backend_System SHALL return a 200 status with the updated subscription document
7. IF the request does not include a valid Bearer token, THEN THE Backend_System SHALL return a 401 status with message "No token, authorization denied"

### Requirement 12: Delete Subscription

**User Story:** As a user, I want to remove a subscription, so that I can delete services I no longer track.

#### Acceptance Criteria

1. WHEN an authenticated DELETE request to /api/subscriptions/:id is received, THE Backend_System SHALL verify ownership and permanently remove the specified Subscription from the Database
2. IF the subscription does not exist, THEN THE Backend_System SHALL return a 404 status with message "Subscription not found"
3. IF the subscription's userId does not match the authenticated user's ID, THEN THE Backend_System SHALL return a 404 status with message "Subscription not found"
4. WHEN deletion succeeds, THE Backend_System SHALL return a 200 status with message "Subscription removed"
5. IF the request does not include a valid Bearer token, THEN THE Backend_System SHALL return a 401 status with message "No token, authorization denied"

### Requirement 13: Dashboard Analytics

**User Story:** As a user, I want to see spending analytics, so that I can understand my subscription costs and patterns.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/analytics/summary is received, THE Analytics_Engine SHALL calculate the sum of monthlyCost for all Subscriptions belonging to the authenticated user where status is "active" in the current calendar month
2. WHEN analytics are calculated, THE Analytics_Engine SHALL count the number of Subscription documents belonging to the authenticated user where status is "active"
3. WHEN analytics are calculated, THE Analytics_Engine SHALL return all Subscription documents belonging to the authenticated user where renewalDate falls within the next 7 calendar days from today
4. WHEN analytics are calculated, THE Analytics_Engine SHALL calculate potential savings as the sum of monthlyCost for all Subscription documents belonging to the authenticated user where status is "inactive"
5. WHEN analytics calculation succeeds, THE Backend_System SHALL return a 200 status with a JSON body containing monthlySpend (Number), activePlans (Number), upcomingRenewals (Array of subscription objects), and savings (Number)
6. IF a Database error occurs during analytics calculation, THEN THE Backend_System SHALL return a 500 status with message "Server error"

### Requirement 14: AI-Powered Insights

**User Story:** As a user, I want intelligent recommendations, so that I can optimize my subscription spending.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/ai/insights is received, IF the sum of active subscription monthlyCost for the authenticated user exceeds 5000, THEN THE AI_Insight_Engine SHALL include a high spending alert insight with type "high_spending" and a descriptive message
2. WHEN generating insights, THE AI_Insight_Engine SHALL include a renewal alert insight with type "renewal_alert" for each Subscription belonging to the authenticated user where renewalDate falls within 3 calendar days from today
3. WHEN generating insights, THE AI_Insight_Engine SHALL include an unused service insight with type "unused_service" for each Subscription belonging to the authenticated user where status is "inactive"
4. WHEN generating insights, THE AI_Insight_Engine SHALL return an array of insight objects, each containing type, message, and relevant subscription data, with a maximum of 20 insights total
5. WHEN insight generation succeeds, THE Backend_System SHALL return a 200 status with a JSON body containing an insights array
6. IF a Database error occurs during insight generation, THEN THE Backend_System SHALL return a 500 status with message "Server error"

### Requirement 15: Automated Renewal Reminders

**User Story:** As a user, I want to receive email reminders for upcoming renewals, so that I can manage my subscriptions proactively.

#### Acceptance Criteria

1. THE Reminder_System SHALL register a cron job that executes daily at 09:00 AM server local time using the "0 9 * * *" cron expression
2. WHEN the cron job executes, THE Reminder_System SHALL query the Database for all active Subscription documents where renewalDate falls between 1 and 3 calendar days from the current UTC date (inclusive)
3. WHEN subscriptions with upcoming renewals are identified, THE Reminder_System SHALL send one email notification per subscription to the email address of the associated User
4. THE Reminder_System SHALL use Nodemailer configured with SMTP settings from environment variables to dispatch email notifications
5. WHEN an email is sent successfully, THE Reminder_System SHALL log "Reminder sent for [serviceName] to [userEmail]" to the console
6. IF an individual email send fails, THEN THE Reminder_System SHALL log the error message and continue processing the remaining subscriptions without rethrowing

### Requirement 16: Email Notification Service

**User Story:** As a system administrator, I want a reliable email service, so that users receive timely renewal notifications.

#### Acceptance Criteria

1. WHEN the server starts, THE Email_Service SHALL initialize a Nodemailer transporter using EMAIL_HOST, EMAIL_PORT, EMAIL_USER, and EMAIL_PASS from environment variables
2. WHEN sending a renewal reminder, THE Email_Service SHALL compose an email containing the subscription serviceName, renewalDate formatted as YYYY-MM-DD, and monthlyCost with currency symbol in both the subject line and HTML body
3. WHEN sending any email, THE Email_Service SHALL set the "from" address to the value of EMAIL_FROM environment variable (or EMAIL_USER as fallback) and the "to" address to the recipient user's email
4. WHEN sending a renewal reminder email, THE Email_Service SHALL use the subject line "Subscription Renewal Reminder: [serviceName]"
5. IF EMAIL_HOST, EMAIL_PORT, EMAIL_USER, or EMAIL_PASS environment variables are absent at startup, THEN THE Email_Service SHALL log "Email service misconfigured: [missing variable names]" and disable email sending without crashing the server
6. IF an email send attempt fails, THEN THE Email_Service SHALL log the failure including serviceName and recipient email, and rethrow the error to the caller for handling

### Requirement 17: Dashboard Overview API

**User Story:** As a user, I want a single endpoint for dashboard data, so that I can retrieve all overview information in one request.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/dashboard is received, THE Dashboard_API SHALL return a single JSON response containing monthlySpend, activePlans, upcomingRenewals, savings, recentSubscriptions, and insights fields
2. THE Dashboard_API SHALL calculate upcomingRenewals as Subscriptions where renewalDate falls within the next 30 calendar days, and savings as the sum of monthlyCost of inactive subscriptions
3. THE Dashboard_API SHALL include the 5 most recently created Subscription documents belonging to the authenticated user, ordered by createdAt timestamp descending with ties broken by _id descending
4. THE Dashboard_API SHALL include AI-generated insights ordered by generation time descending, capped at 20 insights
5. IF the request does not include a valid Bearer token, THEN THE Dashboard_API SHALL return a 401 status with message "No token, authorization denied"

### Requirement 18: Search and Filter Subscriptions

**User Story:** As a user, I want to search and filter my subscriptions, so that I can quickly find specific services.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/subscriptions includes a category query parameter, THE Backend_System SHALL return only Subscription documents belonging to the authenticated user where category exactly matches the provided value (case-insensitive)
2. WHEN an authenticated GET request to /api/subscriptions includes a status query parameter, THE Backend_System SHALL return only Subscription documents belonging to the authenticated user where status exactly matches the provided value
3. WHEN an authenticated GET request to /api/subscriptions includes a search query parameter of maximum 100 characters, THE Backend_System SHALL return Subscription documents belonging to the authenticated user where serviceName contains the search term using a case-insensitive regex match
4. WHEN multiple filter parameters (category, status, search) are provided simultaneously, THE Backend_System SHALL apply all provided criteria using logical AND and return only documents satisfying all conditions
5. IF a status parameter is provided with a value not in ["active", "inactive"], THEN THE Backend_System SHALL return a 400 status with message "status must be one of: active, inactive"
6. WHEN filtering returns no matching Subscriptions, THE Backend_System SHALL return a 200 status with an empty array
7. WHEN filtering succeeds with matching results, THE Backend_System SHALL return a 200 status with the filtered subscriptions array

### Requirement 19: Pagination Support

**User Story:** As a user with many subscriptions, I want paginated results, so that I can efficiently browse large lists.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/subscriptions includes page (integer ≥ 1) and limit (integer 1–100) query parameters, THE Backend_System SHALL return the corresponding slice of the filtered and sorted subscription list along with pagination metadata containing total (total matching documents), page (current page), totalPages (ceil(total/limit)), and limit (items per page)
2. IF page or limit parameters are absent, non-integer, or out of their valid ranges, THE Backend_System SHALL default page to 1 and limit to 10 before executing the query
3. THE Backend_System SHALL apply pagination as the final step after all filtering, searching, and sorting operations
4. IF the requested page number exceeds totalPages and totalPages > 0, THEN THE Backend_System SHALL return a 200 status with an empty data array and correct pagination metadata reflecting the out-of-range page
5. IF limit is provided as 0 or a negative integer, THEN THE Backend_System SHALL treat it as invalid and default to 10

### Requirement 20: Security Measures

**User Story:** As a system administrator, I want comprehensive security measures, so that the application is protected from common vulnerabilities.

#### Acceptance Criteria

1. THE Security_Layer SHALL apply Helmet middleware to set the following HTTP security headers on all responses: Content-Security-Policy, Strict-Transport-Security, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, and Referrer-Policy
2. THE Security_Layer SHALL configure CORS middleware to allow requests only from origins listed in the ALLOWED_ORIGINS environment variable, permitting GET, POST, PUT, DELETE, and OPTIONS methods, and rejecting credentials from unlisted origins with a 403 response
3. THE Security_Layer SHALL apply express-rate-limit middleware globally, limiting each IP address to a maximum of 100 requests per 15-minute sliding window
4. IF an IP address exceeds the 100-request limit within a 15-minute window, THEN THE Backend_System SHALL return a 429 status with message "Too many requests, please try again later" and a Retry-After header indicating seconds until the window resets
5. WHEN a cross-origin request arrives from an origin not in ALLOWED_ORIGINS, THE Security_Layer SHALL respond with a 403 status and message "CORS policy: origin not allowed"

### Requirement 21: Spending Prediction

**User Story:** As a user, I want spending predictions, so that I can anticipate future subscription costs.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/analytics/prediction is received, IF the authenticated user has spending data for at least 2 completed calendar months, THE Backend_System SHALL calculate the average month-over-month growth rate as the mean of (month[n] - month[n-1]) / month[n-1] across all available completed months
2. WHEN the growth rate is calculated, THE Backend_System SHALL project spending for each of the next 3 calendar months by applying the growth rate iteratively to the most recent completed month's total
3. IF the authenticated user has spending data for fewer than 2 completed calendar months, THEN THE Backend_System SHALL use the current calendar month's active subscription total as the baseline and project the next 3 months using a 0% growth rate
4. WHEN prediction calculation succeeds, THE Backend_System SHALL return a JSON body containing currentMonthSpend (Number), and predictedMonths as an array of 3 objects each with month (YYYY-MM format) and predictedSpend (Number rounded to 2 decimal places)

### Requirement 22: Category-Based Spending Charts

**User Story:** As a user, I want to see spending breakdown by category, so that I can identify which service types cost the most.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/analytics/categories is received, THE Backend_System SHALL execute a MongoDB aggregation pipeline on Subscription documents belonging to the authenticated user filtered by status "active" to group by category and sum monthlyCost for each group
2. WHEN the aggregation completes, THE Backend_System SHALL return results sorted by total spending descending, with ties broken alphabetically by category name ascending
3. IF a Subscription document has no category value, THE Backend_System SHALL group it under the category label "Uncategorized"
4. WHEN calculation succeeds, THE Backend_System SHALL return a 200 status with a JSON array of objects each containing category (String) and totalSpend (Number rounded to 2 decimal places)
5. IF no active subscriptions exist for the authenticated user, THE Backend_System SHALL return a 200 status with an empty array

### Requirement 23: Savings Recommendations

**User Story:** As a user, I want personalized savings recommendations, so that I can reduce my subscription expenses.

#### Acceptance Criteria

1. WHEN an authenticated GET request to /api/analytics/recommendations is received, THE Backend_System SHALL identify duplicate services as two or more active Subscription documents belonging to the authenticated user that share the same category AND serviceName (case-insensitive), and include a recommendation of type "duplicate" for each duplicate group with potential savings equal to the sum of monthlyCost of all but the lowest-cost duplicate
2. WHEN generating recommendations, THE Backend_System SHALL identify high-cost subscriptions as active Subscription documents belonging to the authenticated user where monthlyCost exceeds the user's mean monthlyCost across all active subscriptions, and include a recommendation of type "high_cost" for each with potential savings equal to (monthlyCost - mean) rounded to 2 decimal places
3. WHEN generating recommendations, THE Backend_System SHALL identify all Subscription documents belonging to the authenticated user where status is "inactive", and include a recommendation of type "inactive" for each with potential savings equal to the subscription's monthlyCost
4. THE Backend_System SHALL return recommendations as an array of objects each containing type (String), description (String), serviceName (String), and potentialSavings (Number)
5. WHEN recommendation generation succeeds, THE Backend_System SHALL return a 200 status with the recommendations array (empty array if no recommendations apply)

### Requirement 24: Environment Configuration

**User Story:** As a developer, I want environment-based configuration, so that the application can run in different environments securely.

#### Acceptance Criteria

1. WHEN the server process starts, THE Backend_System SHALL load environment variables from a .env file in the project root if present; if the .env file is absent, THE Backend_System SHALL read variables directly from the process environment
2. THE Backend_System SHALL treat the following variables as required: JWT_SECRET, MONGO_URI, EMAIL_HOST, EMAIL_PORT, EMAIL_USER, and EMAIL_PASS
3. IF any required environment variable is absent or empty at startup, THEN THE Backend_System SHALL log an error message that identifies each missing variable by name and terminate the process with a non-zero exit code
4. THE Backend_System SHALL apply the following defaults for optional variables if not set: PORT → 5000, NODE_ENV → "development", LOG_LEVEL → "info", TOKEN_EXPIRY → "7d"
5. THE Backend_System SHALL never include environment variable values in any API response body, API response header, or application log output

### Requirement 25: Error Handling Middleware

**User Story:** As a developer, I want centralized error handling, so that all errors are handled consistently.

#### Acceptance Criteria

1. WHEN an error occurs in any route handler, THE Backend_System SHALL catch it and pass it to the Error_Handler middleware
2. WHEN the Error_Handler receives a validation error, THE Backend_System SHALL return HTTP status code 400
3. WHEN the Error_Handler receives an authentication error, THE Backend_System SHALL return HTTP status code 401
4. WHEN the Error_Handler receives an authorization error, THE Backend_System SHALL return HTTP status code 403
5. WHEN the Error_Handler receives a resource not found error, THE Backend_System SHALL return HTTP status code 404
6. WHEN the Error_Handler receives a database or external service error, THE Backend_System SHALL return HTTP status code 500
7. WHEN the Error_Handler receives any error, THE Backend_System SHALL return a JSON response containing an "error" message field and a "status" code field
8. WHEN the Error_Handler receives any error, THE Backend_System SHALL log the error type, error message, request path, and timestamp
9. WHILE the NODE_ENV environment variable is set to "production", WHEN the Error_Handler receives any error, THE Backend_System SHALL exclude stack traces from the JSON response
10. WHILE the NODE_ENV environment variable is not set to "production", WHEN the Error_Handler receives any error, THE Backend_System SHALL include stack traces in the JSON response

## Non-Functional Requirements

### Performance

1. THE Backend_System SHALL respond to API requests within 500ms under normal load
2. THE Backend_System SHALL support at least 100 concurrent users

### Scalability

1. THE Backend_System SHALL use stateless authentication to support horizontal scaling
2. THE Database SHALL support indexing on frequently queried fields (userId, status, renewalDate)

### Maintainability

1. THE Backend_System SHALL follow MVC architectural patterns
2. THE Backend_System SHALL use consistent naming conventions across all modules

### Security

1. THE Backend_System SHALL store passwords using bcrypt hashing with minimum 10 salt rounds
2. THE Backend_System SHALL validate and sanitize all user inputs before processing
3. THE Backend_System SHALL use HTTPS in production environments
