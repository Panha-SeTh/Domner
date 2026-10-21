# MyPath (Domner) — Full-Stack Monorepo

Welcome to **MyPath**! This repository is a full-stack platform designed to help students discover scholarships, university majors, careers, and mentorship opportunities.

The project is structured as a monorepo consisting of:
- **Backend**: Node.js + Express 5 REST API (TypeScript) running on Vercel Serverless Functions / Docker / Node.js runtime.
- **Frontend**: Next.js 16 (React 19, Tailwind CSS 4, Next-Intl bilingual support) running on Vercel Edge & Serverless network.
- **Database**: PostgreSQL (Neon Serverless with connection pooling / local Docker).
- **Cloud Media**: Cloudinary (for campaign banners, mentor avatars, verification screenshots, and CDN-accelerated award images).

---

## 📁 Repository Structure

```text
MyPath/
├── backend/                  # Node.js + Express REST API (TypeScript)
│   ├── api/                  # Vercel Serverless entrypoint (index.ts)
│   ├── src/
│   │   ├── app.ts            # Express app configuration (CORS, session, security)
│   │   ├── server.ts         # Local/Docker server entrypoint
│   │   ├── config/           # Database (pg Pool), Passport OAuth, Cloudinary
│   │   ├── models/           # Data models (Scholarship, Career, Major, User, ...)
│   │   ├── routes/           # REST API endpoints (auth, verification, payments, ...)
│   │   ├── services/         # Telegram chatbot, background tasks, email
│   │   └── utils/            # Storage abstraction (Cloudinary/S3/local), image processing
│   ├── scripts/
│   │   └── uploadAwardsToCloudinary.ts  # Migrates & compresses award images to Cloudinary
│   ├── vercel.json           # Vercel serverless rewrites & cron configuration
│   └── package.json          # Backend dependencies & npm scripts
├── frontend/                 # Next.js 16 App Router UI
│   ├── app/                  # App Router pages, layouts, and components
│   │   ├── [locale]/         # Internationalized routes (English / Khmer)
│   │   └── components/       # Reusable UI components (OurAchievement, etc.)
│   ├── messages/             # Bilingual translations (en.json, km.json)
│   ├── public/               # Static assets & fallback local images
│   ├── next.config.ts        # Next.js configuration (remote image patterns & redirects)
│   └── package.json          # Frontend dependencies & npm scripts
├── docker-compose.dev.yml    # Local multi-container development environment
├── .env.example              # Root environment template
└── README.md                 # Project guide & documentation
```

---

## 🚀 Deployment Guide: Hosting on Vercel

The monorepo is deployed to **Vercel** as two synchronized projects connected to the same GitHub repository.

```
                     ┌──────────────────────────────────────────────┐
                     │          Vercel Project 1: Frontend          │
                     │          (e.g., domner-zeta.vercel.app)       │
                     └──────────────────────┬───────────────────────┘
                                            │ API Requests (CORS)
                                            ▼
┌─────────────────────────┐  Database  ┌──────────────────────────────┐  Storage  ┌─────────────────────────┐
│       Neon Tech         │◄───────────┤  Vercel Project 2: Backend   ├──────────►│       Cloudinary        │
│  (Serverless Postgres)  │            │ (e.g., domnerbackend.verce…) │           │   (Images, CDN, Uploads)│
└─────────────────────────┘            └──────────────────────────────┘           └─────────────────────────┘
```

### 1. Deploy the Backend (`mypath-backend`)
1. Go to your [Vercel Dashboard](https://vercel.com/dashboard) → **Add New...** → **Project**.
2. Select your `MyPath` Git repository.
3. Configure the project:
   - **Project Name**: `domnerbackend` (or your preferred name)
   - **Root Directory**: Click **Edit** and choose `backend`
   - **Framework Preset**: **Other**
4. Under **Environment Variables**, add:

| Variable | Value / Description | Type in Vercel |
| :--- | :--- | :--- |
| `DATABASE_URL` | Neon pooled connection string with `?sslmode=require` | Secret |
| `NODE_ENV` | `production` | Config |
| `SESSION_SECRET` | A secure random 32+ character string | Secret |
| `FRONTEND_URL` | `https://www.yourdomain.com` (the site people actually visit) | Config |
| `ALLOWED_ORIGINS` | `https://www.yourdomain.com,https://yourdomain.com` (extra browser origins allowed to call the API) | Config |
| `API_URL` | `https://api.yourdomain.com` (the public address of this API) | Config |
| `COOKIE_DOMAIN` | `.yourdomain.com` (only once the API runs on `api.yourdomain.com`) | Config |
| `CLOUDINARY_CLOUD_NAME` | Your Cloudinary Cloud Name (e.g., `ypsu9dpn`) | Config |
| `CLOUDINARY_API_KEY` | Your Cloudinary API Key | Secret |
| `CLOUDINARY_API_SECRET` | Your Cloudinary API Secret | Secret |
| `CRON_SECRET` | Random secret token for the nightly screenshot retention purge | Secret |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID | Config |
| `GOOGLE_CLIENT_SECRET`| Google OAuth Client Secret | Secret |
| `GOOGLE_CALLBACK_URL` | `https://api.yourdomain.com/auth/google/callback` | Config |
| `EMAIL_USER` / `EMAIL_PASS` | Gmail or SMTP credentials for account verification emails | Secret |
| `TELEGRAM_BOT_TOKEN` | *(Optional)* Telegram bot token for instant reviewer alerts | Secret |
| `TELEGRAM_CHAT_ID` | *(Optional)* Review group chat ID | Config |

> `FRONTEND_URL` must be the address people type, not a preview deployment: the
> CORS allowlist is built from it, and Google sign-in redirects back to it. A
> preview domain there is why sign-in can land on the wrong site. The backend
> logs a warning at startup when it can see that it is misconfigured.

5. Click **Deploy**. Test the live health endpoint: `https://<your-backend>.vercel.app/health` → `{"status":"ok"}`.

---

### 2. Deploy the Frontend (`mypath-frontend`)
1. In the Vercel Dashboard, click **Add New...** → **Project** again.
2. Select the **same** Git repository (`MyPath`).
3. Configure:
   - **Project Name**: `domner` (or your preferred name)
   - **Root Directory**: Click **Edit** and choose `frontend`
   - **Framework Preset**: **Next.js** *(auto-detected)*
4. Under **Environment Variables**, add:

| Variable | Value / Description | Type in Vercel |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `https://<your-backend>.vercel.app` — the API's own address | Config |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | `ypsu...` (serves award photos directly from Cloudinary CDN) | Config |

5. Click **Deploy**.

---

### 3. How the browser reaches the API

The browser never calls the API directly. It calls **this site** at `/api/…`,
and the site forwards the request to the API (a rewrite in
`frontend/next.config.ts`). One rule, two problems solved:

- **CORS.** A cross-origin request needs the API to send
  `Access-Control-Allow-Origin` for this site. If it does not — one wrong
  environment variable and it does not — the browser throws the response away
  and the sign-in form reports "we cannot reach the server", although the API
  is running perfectly. Same-origin requests have no such rule.
- **The session cookie.** A cookie written by the API belongs to the API's
  host. When the API is on another site (a `*.vercel.app` address), the
  browser treats that as a third-party cookie and is allowed to drop it — which
  signs the person out again on the very next request. Through the proxy the
  cookie is written on this site's own domain, where it is always sent back.

Google sign-in is the one exception: it starts on the API's own address,
because Google sends the browser back to the registered redirect URI and the
state of that request lives in that host's session. The API then hands the
signed-in user back to the site with a one-time token, and the site swaps it
for a session — so the cookie still ends up on the site's own domain.

### 4. Connect Frontend & Backend (Final Sync)
1. Go back to your **Backend Project** on Vercel → **Settings** → **Environment Variables**.
2. Update `FRONTEND_URL` with your exact frontend URL (e.g., `https://www.domner.app`), and
   `ALLOWED_ORIGINS` with every origin the site is served from (comma-separated).
3. Go to **Deployments** → click the three dots (`...`) on the latest deployment → **Redeploy**.

The production origins (`https://www.domner.app`, `https://domner.app`) are
allowed by default, so a deployment with no configuration at all still works.
`FRONTEND_URL` decides where Google sign-in and the links in emails lead.

Check the allowlist from outside the browser — this is the difference between
"sign-in works" and "sign-in says it cannot reach the server":

```bash
curl -i -X OPTIONS https://api.yourdomain.com/auth/login \
  -H "Origin: https://www.yourdomain.com" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type"
```

A missing `Access-Control-Allow-Origin` header means the browser will throw the
response away, and the sign-in form will report a network error even though the
API is running perfectly.

---

## ☁️ Cloudinary Media Setup & Awards Upload

The application uses **Cloudinary** for:
- Verification request screenshots (EXIF-stripped, secure delivery)
- Campaign media & mentor profile photos
- Achievement award images (served via fast global CDN with automatic format optimization)

### Uploading 49 Award Images to Cloudinary
Whenever you want to upload or sync your local award images (`frontend/public/images/awards/`) to Cloudinary:

```bash
cd backend
npm run upload:awards
```

This script:
1. Reads all award images in `frontend/public/images/awards/`.
2. Auto-rotates and compresses each image into optimized WebP using `sharp`.
3. Streams them to your Cloudinary account under `mypath/awards/` with public IDs `award-1` to `award-49`.
4. Your live frontend automatically loads them via CDN with auto-format and auto-quality (`f_auto,q_auto`).

---

## 🌐 Custom Domain Setup

To point your custom domain (e.g. `yourdomain.com`) to Vercel:

### 1. Assign Domains in Vercel
- **Frontend Project Settings → Domains**: Add `yourdomain.com` and `www.yourdomain.com`.
- **Backend Project Settings → Domains**: Add `api.yourdomain.com`.

The API needs its own subdomain on the same domain as the site. That makes the
two **same-site**, which is what lets the session cookie be a normal
first-party cookie (`Domain=.yourdomain.com`, `SameSite=Lax`). With the API on
a different site — a `*.vercel.app` address, say — the cookie becomes a
third-party cookie that Chrome is allowed to drop, and people get signed out
again right after signing in.

### 2. Configure DNS Records in Your Registrar
Add these DNS records at your domain provider (Cloudflare, Namecheap, GoDaddy, etc.):

| Type | Name / Host | Target / Value | Purpose |
| :--- | :--- | :--- | :--- |
| **A** | `@` | `76.76.21.21` | Points root domain to Frontend |
| **CNAME** | `www` | `cname.vercel-dns.com` | Points www to Frontend |
| **CNAME** | `api` | `cname.vercel-dns.com` | Points api subdomain to Backend |

### 3. Update Vercel Environment Variables
- In Frontend: Set `NEXT_PUBLIC_API_URL=https://api.yourdomain.com`.
- In Backend: Set `FRONTEND_URL=https://www.yourdomain.com`,
  `ALLOWED_ORIGINS=https://www.yourdomain.com,https://yourdomain.com`,
  `API_URL=https://api.yourdomain.com`,
  `COOKIE_DOMAIN=.yourdomain.com`, and
  `GOOGLE_CALLBACK_URL=https://api.yourdomain.com/auth/google/callback`.
- Redeploy both projects.

### 4. Register the new redirect URI with Google
In [Google Cloud Console](https://console.google.com/apis/credentials) → your
OAuth client → **Authorized redirect URIs**, add
`https://api.yourdomain.com/auth/google/callback`. Keep the old `*.vercel.app`
entry until you have confirmed the new one works.

### 5. Verify
```bash
# The API answers on its new address
curl -s https://api.yourdomain.com/health

# The site is allowed to call it
curl -i -X OPTIONS https://api.yourdomain.com/auth/login \
  -H "Origin: https://www.yourdomain.com" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type"
```
The second command must answer with `Access-Control-Allow-Origin:
https://www.yourdomain.com` and `Access-Control-Allow-Credentials: true`.
Without that header the browser throws the response away and the sign-in form
reports "cannot reach the server", even though the API is healthy.

---

## 🔑 Google OAuth Credentials Setup

1. Open [Google Cloud Console Credentials](https://console.cloud.google.com/apis/credentials).
2. Edit your OAuth 2.0 Web Client.
3. **Authorized JavaScript origins**:
   - `http://localhost:3000` (for local development)
   - `https://www.yourdomain.com` and `https://yourdomain.com` (the site)
4. **Authorized redirect URIs**:
   - `http://localhost:5000/auth/google/callback` (for local dev)
   - `https://api.yourdomain.com/auth/google/callback` (the API's own address)
5. Click **Save**.

---

## 💻 Local Development Setup

### Option A: Running with Docker Compose (Full Stack)
```bash
# 1. Copy root environment
cp .env.example .env

# 2. Start all containers (Postgres, Backend, Frontend)
docker compose -f docker-compose.dev.yml up --build

# 3. Seed database (in a separate terminal)
docker compose -f docker-compose.dev.yml exec backend npm run seed
```

### Option B: Running Locally (Native Node.js)
```bash
# Backend
cd backend
npm install
cp .env.example .env     # Fill DATABASE_URL & Cloudinary credentials
npm run dev

# Frontend (in another terminal)
cd frontend
npm install
npm run dev
```

- **Frontend**: [http://localhost:3000](http://localhost:3000)
- **Backend**: [http://localhost:5000](http://localhost:5000)

---

## 🧪 Testing & Code Quality

```bash
# Backend unit tests
cd backend
npx tsx --test src/tests/storage.test.ts
npm test

# Typecheck both projects
cd backend && npx tsc --noEmit
cd ../frontend && npx tsc --noEmit
```

---

## 📄 License
ISC
