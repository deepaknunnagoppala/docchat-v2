# DocChat AI v2 - Deployment Guide

## Quick Start (Development)

```bash
# 1. Clone and navigate
cd docchat-v2

# 2. Set environment variables
cp backend/.env.example backend/.env
# Edit backend/.env with your API keys (GROQ_API_KEY required)

# 3. Start all services
docker-compose -f deploy/docker-compose.yml up -d

# 4. Access
# Frontend: http://localhost:5173
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs
# MinIO Console: http://localhost:9001 (minioadmin/minioadmin)
# Qdrant: http://localhost:6333
```

## Production Deployment

### Prerequisites
- Docker & Docker Compose v2+
- Domain name with DNS configured
- SSL certificates (Let's Encrypt via certbot)
- External PostgreSQL/Redis/Qdrant/MinIO (recommended for HA)

### Environment Variables

Create `.env.prod` with:

```bash
# Database
POSTGRES_PASSWORD=your-secure-password

# Redis
REDIS_PASSWORD=your-redis-password

# MinIO
MINIO_ACCESS_KEY=your-access-key
MINIO_SECRET_KEY=your-secret-key

# JWT
JWT_SECRET_KEY=your-32-char-secret

# LLM Provider (choose one)
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_xxx
# OPENAI_API_KEY=sk_xxx
# ANTHROPIC_API_KEY=sk-ant_xxx

# Frontend URL
FRONTEND_URL=https://docchat.example.com

# Observability (optional)
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4317
SENTRY_DSN=https://xxx@sentry.io/xxx
```

### Deploy

```bash
# 1. Start infrastructure
docker-compose -f deploy/docker-compose.prod.yml up -d postgres redis qdrant minio

# 2. Run migrations
docker-compose -f deploy/docker-compose.prod.yml run --rm backend alembic upgrade head

# 3. Start application services
docker-compose -f deploy/docker-compose.prod.yml up -d backend worker frontend nginx

# 4. Setup SSL (first time)
docker-compose -f deploy/docker-compose.prod.yml --profile ssl run --rm certbot certonly --webroot -w /var/www/certbot -d docchat.example.com

# 5. Reload nginx
docker-compose -f deploy/docker-compose.prod.yml exec nginx nginx -s reload
```

## Kubernetes Deployment

### Prerequisites
- Kubernetes 1.28+
- Helm 3+
- cert-manager for SSL
- Ingress NGINX controller

### Directory Structure

```
k8s/
├── base/
│   ├── namespace.yaml
│   ├── configmap.yaml
│   ├── secret.yaml
│   ├── postgres.yaml
│   ├── redis.yaml
│   ├── qdrant.yaml
│   ├── minio.yaml
│   ├── backend.yaml
│   ├── worker.yaml
│   ├── frontend.yaml
│   └── ingress.yaml
├── overlays/
│   ├── dev/
│   │   └── kustomization.yaml
│   ├── staging/
│   │   └── kustomization.yaml
│   └── prod/
│       └── kustomization.yaml
```

### Key Manifests

See `k8s/` directory for complete manifests. Highlights:

#### Backend Deployment (with HPA)
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: backend
  template:
    spec:
      containers:
      - name: backend
        image: docchat/backend:latest
        resources:
          requests:
            memory: "512Mi"
            cpu: "500m"
          limits:
            memory: "1Gi"
            cpu: "1000m"
        envFrom:
        - configMapRef:
            name: docchat-config
        - secretRef:
            name: docchat-secrets
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: backend-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: backend
  minReplicas: 3
  maxReplicas: 20
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300
    scaleUp:
      stabilizationWindowSeconds: 60
```

#### Worker Deployment (KEDA for queue-based scaling)
```yaml
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: worker-scaledobject
spec:
  scaleTargetRef:
    name: worker
  pollingInterval: 30
  cooldownPeriod: 300
  minReplicaCount: 0
  maxReplicaCount: 10
  triggers:
  - type: redis
    metadata:
      address: redis://redis:6379
      listName: "arq:queue:docchat:queue"
      listLength: "10"
```

### Deploy with Kustomize

```bash
# Development
kubectl apply -k k8s/overlays/dev

# Production
kubectl apply -k k8s/overlays/prod
```

## Monitoring & Observability

### Prometheus Metrics
- Backend exposes `/metrics` endpoint
- Key metrics:
  - `http_requests_total` - Request count by route/status
  - `http_request_duration_seconds` - Latency percentiles
  - `rag_retrieval_duration_seconds` - Retrieval time
  - `rag_rerank_duration_seconds` - Reranking time
  - `llm_stream_first_token_latency_seconds` - Time to first token
  - `llm_stream_tokens_per_second` - Generation speed
  - `ingestion_job_duration_seconds` - Document processing time

### Grafana Dashboards
Import dashboard JSON from `monitoring/grafana/dashboards/`

### Alerting Rules
```yaml
groups:
- name: docchat
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "High error rate on DocChat backend"

  - alert: HighLatency
    expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 10
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High P95 latency"

  - alert: WorkerQueueBacklog
    expr: redis_list_length{list="arq:queue:docchat:queue"} > 100
    for: 10m
    labels:
      severity: warning
    annotations:
      summary: "Worker queue backlog growing"
```

## Backup & Disaster Recovery

### PostgreSQL Backup
```bash
# Automated daily backup (add to cron)
docker exec docchat-postgres pg_dump -U postgres docchat | gzip > backup_$(date +%F).sql.gz

# Restore
gunzip -c backup_2026-01-15.sql.gz | docker exec -i docchat-postgres psql -U postgres docchat
```

### Qdrant Backup
```bash
# Snapshot
curl -X POST http://localhost:6333/collections/user_xxx/snapshots

# Restore from snapshot
curl -X PUT http://localhost:6333/collections/user_xxx/snapshots/snapshot_name
```

### MinIO Backup
```bash
# Using mc (MinIO Client)
mc mirror docchat/minio/docchat-documents /backup/docchat-documents
```

## Scaling Guidelines

| Component | Scaling Trigger | Max Replicas |
|-----------|----------------|--------------|
| Backend | CPU > 70%, Memory > 80% | 20 |
| Worker | Queue depth > 10/job | 10 |
| Frontend | CPU > 60% | 10 |
| Qdrant | Storage > 80%, Query latency | Cluster (3+) |
| PostgreSQL | Connections > 80% | Read replicas |
| Redis | Memory > 80% | Cluster (6+) |

## Troubleshooting

### Common Issues

**Backend fails to start**
```bash
# Check logs
docker logs docchat-backend

# Common causes:
# - Database not ready (wait for healthcheck)
# - Missing environment variables
# - JWT_SECRET_KEY too short
```

**Qdrant collection not created**
```bash
# Check Qdrant logs
docker logs docchat-qdrant

# Verify collections
curl http://localhost:6333/collections
```

**Frontend can't connect to API**
```bash
# Check nginx config
docker exec docchat-nginx nginx -t

# Verify proxy headers
curl -v http://localhost/api/v1/health
```

**Document ingestion fails**
```bash
# Check worker logs
docker logs docchat-worker

# Verify MinIO connectivity
docker exec docchat-worker python -c "from app.services.storage import get_storage_service; print(get_storage_service().client.bucket_exists('docchat-documents'))"
```

## Security Checklist

- [ ] Strong `JWT_SECRET_KEY` (32+ chars)
- [ ] Unique passwords for all services
- [ ] TLS 1.2+ only
- [ ] Rate limiting enabled
- [ ] CORS restricted to frontend domain
- [ ] Security headers configured
- [ ] Regular dependency updates (`pip-audit`, `npm audit`)
- [ ] Container images scanned (`trivy`)
- [ ] Secrets in vault/secret manager (not in repo)
- [ ] Network policies restrict inter-service traffic
- [ ] Audit logging enabled

## Maintenance

### Rolling Updates
```bash
# Backend
docker-compose -f deploy/docker-compose.prod.yml pull backend
docker-compose -f deploy/docker-compose.prod.yml up -d --no-deps backend

# Worker
docker-compose -f deploy/docker-compose.prod.yml up -d --no-deps worker

# Frontend
docker-compose -f deploy/docker-compose.prod.yml pull frontend
docker-compose -f deploy/docker-compose.prod.yml up -d --no-deps frontend nginx
```

### Database Migrations
```bash
# Run migrations
docker-compose -f deploy/docker-compose.prod.yml run --rm backend alembic upgrade head

# Create new migration
docker-compose -f deploy/docker-compose.prod.yml run --rm backend alembic revision --autogenerate -m "description"
```

### Log Rotation
Configure logrotate for Docker containers:
```bash
/var/lib/docker/containers/*/*.log {
    daily
    rotate 7
    compress
    missingok
    notifempty
}
```