# 🍽️ RestaurantOS — Multi-Tenant Restaurant Automation SaaS (Supabase Edition)

A production-ready MVP built with **Next.js 14 + Express + Supabase**.

---

## 🏗️ Architecture

```
                    ┌─────────────────┐
                    │   Next.js 14    │  ← Dashboard UI
                    │   (Frontend)    │
                    └────────┬────────┘
                             │ REST API (JWT via Supabase)
                    ┌────────▼────────┐
                    │    Express.js   │  ← Backend API
                    │    (Backend)    │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
     ┌────────▼────┐  ┌──────▼──────┐  ┌───▼──────────┐
     │  Supabase   │  │  Supabase   │  │  Meta Cloud  │
     │  Auth       │  │  Postgres   │  │  WhatsApp    │
     └─────────────┘  └─────────────┘  └──────────────┘
```

---

## 📁 Project Structure

```
restaurant-saas/
├── backend/
│   ├── app.js                            # Express entry point
│   ├── .env.example
│   ├── package.json
│   ├── supabase/
│   │   └── schema.sql                    # ← Run this in Supabase SQL Editor
│   ├── controllers/
│   │   ├── auth.controller.js            # Supabase Auth: register/login/refresh
│   │   ├── menu.controller.js
│   │   ├── reservation.controller.js
│   │   └── webhook.controller.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── menu.routes.js
│   │   ├── reservation.routes.js
│   │   └── webhook.routes.js
│   ├── services/
│   │   ├── supabase.js                   # Admin client (service role)
│   │   ├── whatsapp.js                   # Meta Cloud API
│   │   ├── conversation.js               # WhatsApp state machine
│   │   └── logger.js                     # Winston
│   └── middleware/
│       ├── auth.js                       # Supabase JWT verification
│       └── errorHandler.js
└── frontend/
    ├── app/
    │   ├── layout.js
    │   ├── page.js                       # → redirect to /dashboard
    │   ├── login/page.js
    │   └── dashboard/
    │       ├── layout.js                 # Sidebar
    │       ├── page.js                   # Stats + recent reservations
    │       ├── menu/page.js
    │       └── reservations/page.js
    └── lib/
        ├── supabase.js                   # Supabase browser client
        ├── api.js                        # Axios + auto token injection
        └── auth.js                       # Auth context (useAuth hook)
```

---

## 🚀 Setup Guide

### Step 1 — Create Supabase Project

1. Go to [supabase.com](https://supabase.com) → New Project
2. Go to **SQL Editor** → New Query
3. Paste the contents of `backend/supabase/schema.sql` and click **Run**
4. Go to **Project Settings → API** and copy:
   - `Project URL` → `SUPABASE_URL`
   - `anon public` key → `SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ Keep secret!

### Step 2 — Backend Setup

```bash
cd backend
cp .env.example .env
# Fill in all values in .env

npm install
npm run dev
# Server starts on http://localhost:4000
```

### Step 3 — Frontend Setup

```bash
cd frontend
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY

npm install
npm run dev
# App starts on http://localhost:3000
```

### Step 4 — Register Your First Restaurant

```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Spice Garden",
    "email": "owner@spicegarden.com",
    "password": "securepassword123",
    "whatsappPhoneNumberId": "your_phone_number_id",
    "accessToken": "your_whatsapp_access_token"
  }'
```

---

## 📱 WhatsApp Setup (Meta)

1. Go to [Meta for Developers](https://developers.facebook.com)
2. Create / open your WhatsApp Business app
3. Go to **WhatsApp → Configuration**
4. Set **Webhook URL**: `https://your-domain.com/webhook/{restaurantId}`
   - `restaurantId` is shown on the dashboard after login
5. Set **Verify Token**: same as `META_VERIFY_TOKEN` in `.env`
6. Subscribe to field: `messages`

### Bot Commands
| Customer sends | Bot does |
|----------------|----------|
| `1` | Sends today's menu |
| `2` | Starts reservation flow (date → time → party size → confirm) |
| `3` | Notifies human rep |
| Anything else | Shows welcome menu |

---

## 🌐 API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | ❌ | Create account + Supabase Auth user |
| POST | `/api/auth/login` | ❌ | Login, returns Supabase JWT |
| POST | `/api/auth/refresh` | ❌ | Refresh access token |
| GET | `/api/auth/me` | ✅ | Get current restaurant profile |
| GET | `/api/menu?date=YYYY-MM-DD` | ✅ | Get menu for date |
| GET | `/api/menu/all` | ✅ | Last 30 menus |
| POST | `/api/menu` | ✅ | Create/update menu |
| DELETE | `/api/menu/:id` | ✅ | Soft delete menu |
| GET | `/api/reservations` | ✅ | Paginated reservations |
| GET | `/api/reservations/stats` | ✅ | Stats for dashboard |
| PATCH | `/api/reservations/:id/status` | ✅ | Update reservation status |
| GET | `/webhook/:restaurantId` | ❌ | WhatsApp verification |
| POST | `/webhook/:restaurantId` | ❌ | Incoming WhatsApp messages |

---

## 🗄️ Database Tables (Supabase / PostgreSQL)

| Table | Description |
|-------|-------------|
| `restaurants` | Linked to `auth.users` via `auth_user_id` |
| `menus` | Daily menus (JSONB items per restaurant per date) |
| `reservations` | Customer bookings from WhatsApp |
| `conversation_states` | Per-user WhatsApp state machine |
| `subscriptions` | Plan tracking (Razorpay-ready) |

**Row Level Security (RLS)** is enabled on all tables — restaurants can only see their own data.

---

## 🔐 Environment Variables

### `backend/.env`
```env
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...           # Service role — backend only!
SUPABASE_ANON_KEY=eyJ...

PORT=4000
NODE_ENV=development
META_VERIFY_TOKEN=your_webhook_verify_token
RAZORPAY_KEY_ID=rzp_test_xxx
RAZORPAY_KEY_SECRET=xxx
FRONTEND_URL=http://localhost:3000
```

### `frontend/.env.local`
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...       # Anon key — safe for frontend
NEXT_PUBLIC_API_URL=http://localhost:4000/api
```

---

## 💳 Subscription Plans (Razorpay-ready structure)

| Plan | Use Case |
|------|----------|
| FREE | Evaluation / small usage |
| STARTER | Single restaurant, basic automation |
| PROFESSIONAL | Full WhatsApp automation + analytics |
| ENTERPRISE | Multi-branch, priority support |

Wire up Razorpay by adding `/api/subscription` routes using the `razorpay` npm package and `razorpay_id` field already in the `subscriptions` table.



https://developers.facebook.com/apps/


for ngrok - ngrok http 4000