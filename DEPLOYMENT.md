# DocChat AI v2 - Free Deployment Guide

Deploy a **fully working demo** for free:
- **Frontend** → GitHub Pages (free static hosting)
- **Backend** → Railway (free tier: 500 hrs/mo, includes PostgreSQL + Redis)
- **Vector DB** → Qdrant on Railway (Docker service)
- **Object Storage** → MinIO on Railway (Docker service)
- **LLM** → Groq (free tier: 14,400 requests/day)

---

## Prerequisites

- GitHub account
- Railway account (sign up at [railway.app](https://railway.app))
- Groq API key (free at [console.groq.com](https://console.groq.com))

---

## Step 1: Push to GitHub

```bash
cd docchat-v2
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/docchat-v2.git
git push -u origin main
```

---

## Step 2: Deploy Frontend to GitHub Pages

### 2.1 Enable GitHub Pages
1. Go to your repo on GitHub
2. Settings → Pages → Build and deployment
3. Source: **GitHub Actions**
4. Save

### 2.2 Add Repository Secret
1. Settings → Secrets and variables → Actions
2. New repository secret:
   - Name: `VITE_API_URL`
   - Value: `https://YOUR_BACKEND_URL/api/v1` (get this after Step 3)

### 2.3 Update Vite Config
Edit `frontend/vite.config.ts` and change:
```typescript
const REPO_NAME = 'docchat-v2'  // ← Your repo name
```

### 2.4 Trigger Deployment
Push to main branch — the workflow will build and deploy automatically.
Your frontend will be at: `https://YOUR_USERNAME.github.io/docchat-v2/`

---

## Step 3: Deploy Backend to Railway

### 3.1 Create Railway Project
1. Go to [railway.app](https://railway.app) → New Project
2. "Deploy from GitHub repo" → Select your `docchat-v2` repo
3. Set **Root Directory** to `backend`
4. Railway will detect the Dockerfile

### 3.2 Add Required Services
In your Railway project, click **New Service** → **Database** for each:

| Service | Purpose |
|---------|---------|
| **PostgreSQL** | Main database (auto-injects `DATABASE_URL`) |
| **Redis** | Cache & queue (auto-injects `REDIS_URL`) |

Then **New Service** → **Docker Image** for each:

| Service | Image | Port | Variables |
|---------|-------|------|-----------|
| **Qdrant** | `qdrant/qdrant:latest` | 6333 | `QDRANT__SERVICE__HTTP_PORT=6333`, `QDRANT__STORAGE__STORAGE_PATH=/qdrant/storage` |
| **MinIO** | `minio/minio:latest` | 9000 | `MINIO_ROOT_USER=minioadmin`, `MINIO_ROOT_PASSWORD=minioadmin`, `MINIO_BROWSER=off` |

**MinIO Command:** `server /data --console-address ":9001"`

### 3.3 Configure Backend Variables
In Railway → Backend service → **Variables** tab, add:

```env
# Required - generate new secret
JWT_SECRET_KEY=your-32-char-hex-key  # openssl rand -hex 32

# CORS - your GitHub Pages URL
CORS_ORIGINS=https://YOUR_USERNAME.github.io

# Qdrant (internal Railway URL)
QDRANT_URL=http://qdrant.railway.internal:6333

# MinIO (internal Railway URL)
MINIO_ENDPOINT=http://minio.railway.internal:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=docchat-documents
MINIO_SECURE=false

# LLM - Groq (FREE)
LLM_PROVIDER=groq
GROQ_API_KEY=your-groq-api-key

# Frontend URL (for CORS)
FRONTEND_URL=https://YOUR_USERNAME.github.io/docchat-v2
```

### 3.4 Get Backend URL
After deployment, Railway gives you a URL like:
`https://docchat-backend.up.railway.app`

**Copy this — you need it for Step 2.2**

---

## Step 4: Connect Frontend ↔ Backend

### 4.1 Update GitHub Secret
Go to GitHub repo → Settings → Secrets → `VITE_API_URL`
Set value: `https://YOUR_BACKEND_URL/api/v1`

### 4.2 Redeploy Frontend
Push a commit or re-run the workflow in GitHub Actions.

---

## Step 5: Initialize Database

In Railway → PostgreSQL service → **Connect** → **Query**:
```sql
-- Run migrations (or use Railway CLI)
-- The app will auto-migrate on startup, but you can verify:
SELECT * FROM alembic_version;
```

---

## Step 6: Test Your Demo

1. Open `https://YOUR_USERNAME.github.io/docchat-v2/`
2. Register an account
3. Upload a PDF
4. Chat with your document!

---

## Free Tier Limits

| Service | Free Tier |
|---------|-----------|
| GitHub Pages | Unlimited static sites |
| Railway | 500 hours/month, 1GB RAM, 1GB disk |
| PostgreSQL (Railway) | Included in 500 hrs |
| Redis (Railway) | Included in 500 hrs |
| Qdrant (Railway) | Included in 500 hrs |
| MinIO (Railway) | Included in 500 hrs |
| Groq API | 14,400 requests/day, 30 RPM |

---

## Troubleshooting

### CORS Errors
- Ensure `CORS_ORIGINS` in Railway matches your GitHub Pages URL exactly
- Check `FRONTEND_URL` in Railway backend variables

### API Connection Failed
- Verify `VITE_API_URL` GitHub secret matches Railway backend URL + `/api/v1`
- Check Railway backend logs for errors

### Database Migration Issues
- Railway backend auto-runs migrations on startup
- Check backend logs for alembic output

### Qdrant/MinIO Connection
- Use internal Railway URLs: `http://qdrant.railway.internal:6333`
- Ensure services are in the **same Railway project**

---

## Custom Domain (Optional)

### GitHub Pages
1. Settings → Pages → Custom domain
2. Add CNAME record in your DNS

### Railway
1. Backend service → Settings → Domains
2. Add custom domain

---

## Updating the Demo

```bash
# Make changes
git add .
git commit -m "Update feature"
git push origin main
# Frontend auto-deploys via GitHub Actions
# Backend auto-deploys via Railway GitHub integration
```

---

## Files Created for Deployment

```
├── frontend/
│   ├── .github/workflows/deploy-pages.yml    # GitHub Pages workflow
│   ├── .env.production.example               # Production env template
│   └── vite.config.ts                        # Updated with base path
├── backend/
│   ├── railway.toml                          # Railway config
│   ├── railway-services.yaml                 # Additional services guide
│   └── .env.railway.example                  # Railway env template
└── DEPLOYMENT.md                             # This guide
```

---

## Need Help?

- Railway Docs: [docs.railway.app](https://docs.railway.app)
- GitHub Pages: [docs.github.com/pages](https://docs.github.com/pages)
- Groq Console: [console.groq.com](https://console.groq.com)