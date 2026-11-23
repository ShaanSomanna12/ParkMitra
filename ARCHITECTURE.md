# ParkMitra (ParkHub) - System Architecture

ParkMitra is a peer-to-peer parking space sharing platform connecting drivers seeking affordable, reliable parking with property owners who have unused parking slots and driveways across Karnataka (Bengaluru, Mysuru, Mangaluru, Hassan, Hubballi, and Udupi).

---

## 1. High-Level System Architecture

The application is structured as a decoupled, multi-tier system with a React single-page frontend (SPA), a FastAPI asynchronous REST backend, a PostgreSQL relational database (hosted on Supabase), and Stripe Test Mode for checkout and payment processing.

```mermaid
graph TB
    subgraph Client ["Client Tier (Browser)"]
        UI["React 19 + Vite 8 SPA"]
        State["LocalStorage (Session Token & User Profile)"]
        UI <--> State
    end

    subgraph Gateway ["API & Service Tier (FastAPI)"]
        FastAPI["FastAPI Application (:8000)"]
        CORS["CORS Middleware"]
        AuthRouter["/auth - Authentication & Sessions"]
        UserRouter["/users - Profile & Owner Metrics"]
        ParkingRouter["/parking - Search, Discovery & CRUD"]
        BookingRouter["/bookings - Reservation & Check-in"]
        PaymentRouter["/payments - Stripe Checkout & Verification"]
        ReviewRouter["/reviews - Ratings & Feedback"]
        FavRouter["/favourites - Saved Spaces"]

        FastAPI --> CORS
        CORS --> AuthRouter
        CORS --> UserRouter
        CORS --> ParkingRouter
        CORS --> BookingRouter
        CORS --> PaymentRouter
        CORS --> ReviewRouter
        CORS --> FavRouter
    end

    subgraph Logic ["Business Services"]
        RankSvc["Ranking Engine (Multi-Factor Scoring)"]
        AvailSvc["Availability & Conflict Resolver"]
        SearchSvc["Search & Space Hydration"]
        PoolMgr["psycopg_pool Connection Pool"]

        ParkingRouter --> SearchSvc
        SearchSvc --> RankSvc
        BookingRouter --> AvailSvc
        AuthRouter --> PoolMgr
        UserRouter --> PoolMgr
        ParkingRouter --> PoolMgr
        BookingRouter --> PoolMgr
        PaymentRouter --> PoolMgr
    end

    subgraph Data ["Data & External Tier"]
        DB[("PostgreSQL Database (Supabase)")]
        StripeAPI["Stripe API (Test Mode)"]
        OSM["OpenStreetMap / Folium Tiles"]

        PoolMgr <--> DB
        PaymentRouter <--> StripeAPI
        ParkingRouter <--> OSM
    end

    UI -- "REST / JSON (Bearer Token)" --> Gateway
```

---

## 2. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend Framework** | [React 19](https://react.dev/) + [Vite 8](https://vitejs.dev/) | High-performance SPA with modern React hooks and fast HMR |
| **Routing** | [React Router v7](https://reactrouter.com/) | Client-side routing between Driver, Owner, and Shared views |
| **Styling & Components** | [Tailwind CSS 4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), Lucide Icons | Responsive modern UI with accessible primitives and emerald/slate palette |
| **Backend Framework** | [FastAPI](https://fastapi.tiangolo.com/) (Python 3.11+) | Asynchronous, typed REST API with automatic OpenAPI / Swagger documentation |
| **Data Validation** | [Pydantic v2](https://docs.pydantic.dev/) & `pydantic-settings` | Request/response schema validation and environment configuration |
| **Database Driver** | [psycopg 3](https://www.psycopg.org/) + `psycopg-pool` | Native PostgreSQL connection pooling (`ConnectionPool`) for high concurrency |
| **Database & Auth Storage**| [Supabase PostgreSQL](https://supabase.com/) with `pgcrypto` | Relational database with UUID generation and SHA-256 password hashing |
| **Mapping & Geospatial** | [Folium](https://python-visualization.github.io/folium/) + OpenStreetMap | Interactive geospatial visualizer for parking locations |
| **Payments** | [Stripe](https://stripe.com/) Python SDK (Test Mode) | Hosted checkout sessions, payment intent tracking, and mock webhooks |

---

## 3. Directory Structure & Component Organization

```text
ParkHub-main/
|-- ARCHITECTURE.md                  # System architecture documentation
|-- README.md                        # Project overview and runbook
|-- pyrightconfig.json               # Python language server configuration
|
|-- backend/
|   |-- app/
|   |   |-- config.py                # Pydantic Settings & environment variables
|   |   `-- main.py                  # FastAPI app entry point, CORS, and router registration
|   |-- models/                      # Pydantic schemas
|   |   |-- auth.py                  # LoginRequest, RegisterRequest, AuthResponse
|   |   |-- booking.py               # BookingCreate, BookingResponse, StatusUpdate
|   |   |-- parking.py               # GarageCreate, GarageResponse, SearchQuery
|   |   |-- payment.py               # CheckoutSessionRequest, PaymentStatusResponse
|   |   |-- review.py                # ReviewCreate, ReviewResponse
|   |   `-- user.py                  # UserProfile, OwnerDashboardStats
|   |-- routers/                     # HTTP route controllers
|   |   |-- auth.py                  # /auth/register, /auth/login
|   |   |-- bookings.py              # /bookings (create, list, check-in, check-out, cancel)
|   |   |-- favourites.py            # /favourites (add, delete, list)
|   |   |-- parking.py               # /parking (search, map, CRUD)
|   |   |-- payments.py              # /payments (checkout session, verification)
|   |   |-- reviews.py               # /parking/{id}/reviews
|   |   `-- users.py                 # /users/me, /users/me/owner-dashboard
|   |-- services/                    # Core business logic
|   |   |-- availability.py          # Day-of-week and time overlap checking
|   |   |-- ranking.py               # Multi-factor smart parking recommendation engine
|   |   |-- search.py                # SQL space query, distance filters, and data hydration
|   |   `-- supabase.py              # psycopg-pool connection pool management
|   `-- requirements.txt             # Python dependencies
|
|-- database/
|   |-- schema.sql                   # DDL: tables, indexes, constraints, triggers, and functions
|   `-- seed.sql                     # Seed dataset: 30 garages across 6 Karnataka cities
|
`-- frontend/
    |-- package.json                 # Node.js project manifest & scripts
    |-- vite.config.js               # Vite configuration with path aliases (@ -> src)
    |-- public/
    |   `-- banners/                 # Illustration assets
    `-- src/
        |-- App.jsx                  # Route definitions
        |-- index.css                # Tailwind CSS v4 design tokens and utilities
        |-- main.jsx                 # React root renderer
        |-- components/
        |   |-- AppHeader.jsx        # Navigation bar with user context and role badges
        |   |-- AppFooter.jsx        # Universal platform footer
        |   |-- BrandLogo.jsx        # Brand SVG logo component
        |   |-- ParkingCard.jsx      # Summary card for search results
        |   `-- ui/                  # Reusable UI primitives (Button, Card, Input, Badge, etc.)
        |-- lib/
        |   |-- parkingImages.js     # Curated photo mapping for parking spots
        |   `-- utils.js             # Utility helpers (cn class merger)
        `-- pages/
            |-- Home.jsx             # Landing page with hero search and promotional sections
            |-- Login.jsx            # Split Driver/Owner authentication page
            |-- Register.jsx         # Role-based account registration
            |-- Search.jsx           # Search results list and interactive Folium map view
            |-- ParkingDetails.jsx   # Slot details, amenities, schedules, and booking trigger
            |-- PaymentPage.jsx      # Stripe test checkout flow and confirmation
            |-- CheckInPage.jsx      # Live check-in/out console for active bookings
            |-- UserDashboard.jsx    # Driver dashboard with upcoming & past bookings
            |-- OwnerDashboard.jsx   # Owner dashboard with earnings, listings, and utilization
            `-- NotFound.jsx         # 404 fallback page
```

---

## 4. Database Schema & Entity Relationship Model

The database runs on PostgreSQL and uses `pgcrypto` for UUID primary keys and SHA-256 cryptographic hashing.

```mermaid
erDiagram
    ACCOUNTS ||--o| USER_PROFILES : "has profile"
    ACCOUNTS ||--o{ APP_SESSIONS : "authenticates via"
    ACCOUNTS ||--o{ GARAGES : "owns"
    ACCOUNTS ||--o{ BOOKINGS : "books"
    ACCOUNTS ||--o{ REVIEWS : "writes"
    ACCOUNTS ||--o{ FAVOURITES : "saves"
    ACCOUNTS ||--o{ PAYMENTS : "submits"

    GARAGES ||--o{ GARAGE_AVAILABILITY : "defines schedule"
    GARAGES ||--o{ BOOKINGS : "reserved in"
    GARAGES ||--o{ REVIEWS : "evaluated by"
    GARAGES ||--o{ FAVOURITES : "bookmarked in"

    BOOKINGS ||--o| PAYMENTS : "settled by"
    BOOKINGS ||--o| REVIEWS : "reviewed in"

    ACCOUNTS {
        uuid id PK
        text role "user | owner"
        text first_name
        text last_name
        text email UK
        text password_hash "SHA-256 hex"
        timestamptz created_at
    }

    USER_PROFILES {
        uuid account_id PK, FK
        text license_plate
        text car_model
    }

    APP_SESSIONS {
        uuid token PK
        uuid account_id FK
        timestamptz expires_at "default +8 hours"
        timestamptz created_at
    }

    GARAGES {
        text parking_id PK "PARK-001..."
        uuid owner_id FK
        text parking_name
        text location "Bengaluru, Mysuru, etc."
        text address
        numeric hourly_rate
        numeric score "0.0 - 5.0"
        boolean is_open
        float latitude
        float longitude
        boolean has_lighting
        boolean has_cctv
        boolean is_covered
        text description
        timestamptz created_at
    }

    GARAGE_AVAILABILITY {
        bigint id PK
        text parking_id FK
        integer day_of_week "0=Mon ... 6=Sun"
        time start_time
        time end_time
    }

    BOOKINGS {
        uuid id PK
        uuid user_id FK
        text parking_id FK
        date booking_date
        time start_time
        time end_time
        numeric total_price
        text status "pending | confirmed | checked_in | completed | cancelled"
        timestamptz checked_in_at
        timestamptz checked_out_at
        timestamptz created_at
    }

    REVIEWS {
        bigint id PK
        uuid booking_id UK, FK
        uuid user_id FK
        text parking_id FK
        integer rating "1 - 5"
        text comment
        timestamptz created_at
    }

    FAVOURITES {
        bigint id PK
        uuid user_id FK
        text parking_id FK
        timestamptz created_at
    }

    PAYMENTS {
        uuid id PK
        uuid booking_id FK
        uuid user_id FK
        text stripe_session_id UK
        text stripe_payment_intent_id UK
        numeric amount
        text currency "aud / inr"
        text status "pending | paid | failed | refunded"
        timestamptz created_at
    }
```

---

## 5. Core Subsystems & Workflows

### 5.1 Authentication & Session Management
1. **Registration**: Accepts `full_name`, `email`, `password` (min 8 chars), and `role` (`user` for Driver, `owner` for Host). Password is saved as a SHA-256 hash using `encode(digest(%s, 'sha256'), 'hex')`.
2. **Login**: Verifies credentials and generates a UUID session token stored in `public.app_sessions` with an 8-hour rolling expiration.
3. **Session Transport**: The frontend receives the token and stores it in `localStorage` alongside minimal profile information (`user`), sending it in HTTP headers for protected actions.

```mermaid
sequenceDiagram
    autonumber
    actor User as Driver / Owner
    participant FE as React Frontend
    participant API as FastAPI Backend
    participant DB as PostgreSQL (Supabase)

    User->>FE: Enter email and password
    FE->>API: POST /auth/login { email, password }
    API->>DB: Query accounts (SHA-256 check)
    alt Invalid Credentials
        DB-->>API: No matching row
        API-->>FE: 401 Unauthorized
        FE-->>User: Display error notification
    else Valid Credentials
        DB-->>API: Account row
        API->>DB: Clean expired sessions & insert new app_sessions token
        DB-->>API: Return session token (UUID)
        API-->>FE: 200 OK { access_token, user: { id, email, role, ... } }
        FE->>FE: Save token & user in localStorage
        FE-->>User: Navigate to /home (Driver) or /owner (Owner)
    end
```

---

### 5.2 Smart Parking Search & Multi-Factor Recommendation Engine
When a user searches for parking in a city (e.g., Bengaluru) for a given date and time range:

1. **Filtering**: The backend queries `public.garages` matching `is_open = true` and `location = city`.
2. **Availability Check**: Ensures the garage is operating during the requested day-of-week and time window via [backend/services/availability.py](file:///e:/ParkHub-main/backend/services/availability.py).
3. **Conflict Exclusion**: Any garage with an overlapping booking in status `pending`, `confirmed`, or `checked_in` is excluded.
4. **Scoring & Ranking**: The remaining candidates are processed by [backend/services/ranking.py](file:///e:/ParkHub-main/backend/services/ranking.py) using the formula:

$$\text{Score} = 0.35 \times S_{\text{distance}} + 0.30 \times S_{\text{price}} + 0.20 \times S_{\text{rating}} + 0.15 \times S_{\text{convenience}}$$

Where:
- $S_{\text{distance}}$: Normalized inverted Haversine distance (closest is 1.0)
- $S_{\text{price}}$: Normalized inverted hourly rate (lowest price is 1.0)
- $S_{\text{rating}}$: Normalized customer rating ($\text{rating} / 5.0$)
- $S_{\text{convenience}}$: Feature density sum (Lighting, CCTV, Covered roof, Verified Host) / 4.0

5. **Dynamic Badging**:
   - Top score receives the **"Best Overall"** badge.
   - Lowest price receives **"Cheapest"**.
   - Shortest distance receives **"Closest"**.
   - Highest review score receives **"Highest Rated"**.
   - All other qualifying options receive **"Best Value"**.

---

### 5.3 Booking, Payment & Check-In Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending : Driver selects slot & reserves (POST /bookings)
    Pending --> Confirmed : Stripe Test Payment succeeds (POST /payments/verify-session)
    Pending --> Cancelled : Driver cancels / payment expires
    Confirmed --> CheckedIn : Driver arrives at slot (POST /bookings/{id}/check-in)
    CheckedIn --> Completed : Driver leaves & checks out (POST /bookings/{id}/check-out)
    Completed --> Reviewed : Driver submits rating (POST /parking/{id}/reviews)
    Confirmed --> Cancelled : Driver cancels prior to check-in
    Cancelled --> [*]
    Completed --> [*]
    Reviewed --> [*]
```

1. **Reservation**: Driver chooses a space, date, and hours. The system validates slot availability and creates a booking record with status `pending`.
2. **Checkout**: The app creates a Stripe Checkout session. In test mode, once the checkout completes, `/payments/verify-session` updates the booking to `confirmed` and writes a record to `public.payments`.
3. **Check-In**: On arrival, the driver accesses `/check-in/{bookingId}` and taps **[ CHECK IN ]**, recording `checked_in_at` and setting status to `checked_in`.
4. **Check-Out**: When leaving, the driver taps **[ CHECK OUT ]**, updating `checked_out_at` and setting status to `completed`.
5. **Review**: The driver can rate the space from 1 to 5 stars with an optional feedback comment. The garage's average score is updated dynamically.

---

### 5.4 Parking Owner Dashboard & Analytics
Property owners can access `/owner` to view aggregated business metrics:
- **Total Listings**: Active and inactive parking slots managed by the host.
- **Weekly Paid Bookings**: Count of completed/confirmed reservations in the current 7-day period.
- **Weekly Revenue**: Gross earnings calculated from completed and confirmed bookings.
- **Average Host Rating**: Composite score across all hosted parking spaces.
- **Listing Controls**: Ability to toggle spaces between Open and Closed states.

---

## 6. Security & Data Protection Controls

1. **Password Hashing**: Passwords are never stored in plaintext. They are hashed using SHA-256 via PostgreSQL's `pgcrypto` module.
2. **Session Isolation**: Application sessions are tracked via UUID tokens with database-level expiry checks (`where expires_at > now()`).
3. **CORS Restrictions**: Configured in FastAPI to only allow verified local frontend origins (`http://localhost:5173`, `http://127.0.0.1:5173`) in development.
4. **Parameterized Queries**: All database interactions use `psycopg` parameterized queries (`%s`), preventing SQL injection attacks.
5. **Relational Constraints**: Foreign keys enforce referential integrity with cascading deletes (`on delete cascade`) on accounts, garages, and booking associations.

---

## 7. Deployment & Runtime Architecture

```mermaid
graph LR
    subgraph DevEnvironment ["Local Development Environment"]
        ViteDev["Vite Dev Server (Port 5173)"]
        FastAPIDev["FastAPI via Uvicorn (Port 8000)"]
        ViteDev -- "Proxy / API Requests" --> FastAPIDev
    end

    subgraph CloudServices ["Cloud Infrastructure"]
        SupaDB[("Supabase Managed PostgreSQL (Port 5432 / 6543)")]
        StripeGateway["Stripe Test Mode Gateway"]
    end

    FastAPIDev -- "psycopg_pool (TCP/SSL)" --> SupaDB
    FastAPIDev -- "HTTPS" --> StripeGateway
```

### Environment Configuration Reference (`backend/.env`):
```env
# Database connection (Supabase Transaction Pooler or Direct)
DATABASE_URL=postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres

# CORS & Host Origins
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173

# Stripe Payment Gateway (Test Mode)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```
