# DocChat AI v2 - Operations Runbook

## Overview

DocChat AI v2 is a Retrieval-Augmented Generation (RAG) platform that enables users to upload PDF documents and chat with them using AI. The system consists of a FastAPI backend, React frontend, Qdrant vector database, PostgreSQL, Redis, MinIO storage, and optional LLM providers.

---

## Quick Reference

| Command | Description |
|---------|-------------|
| `docker-compose -f deploy/docker-compose.yml up -d` | Start all dev services |
| `docker-compose -f deploy/docker-compose.yml down` | Stop all dev services |
| `docker exec docchat-backend tail -f /app/logs/app.log` | View backend logs |
| `kubectl -n docchat logs deployment/backend` | View K8s backend logs |
| `alembic upgrade head` | Run database migrations |
| `docker exec docchat-postgres pg_dump -U postgres docchat | gzip > backup.sql.gz` | PostgreSQL backup |
| `kubectl -n docchat rollout restart deployment/backend` | Restart backend |

---

## 1. Service Startup / Shutdown

### Development (Docker Compose)

```bash
# Start all services
docker-compose -f deploy/docker-compose.yml up -d

# Start with logs (foreground)
docker-compose -f deploy/docker-compose.yml up

# Stop services
docker-compose -f deploy/docker-compose.yml down

# Restart a specific service
docker-compose -f deploy/docker-compose.yml restart backend
```

### Production (Docker Compose)

```bash
# Start infrastructure only (DB, Redis, Qdrant, MinIO)
docker-compose -f deploy/docker-compose.prod.yml up -d postgres redis qdrant minio

# Wait for health checks
docker ps --filter "name=docchat-" --format "{{.Names}}: {{.Status}}"

# Start application services
docker-compose -f deploy/docker-compose.prod.yml up -d backend worker frontend nginx

# With SSL (first run)
docker-compose -f deploy/docker-compose.prod.yml --profile ssl up -d certbot
```

### Kubernetes

```bash
# Deploy all resources
kubectl apply -k k8s/overlays/prod

# Check rollout status
kubectl -n docchat rollout status deployment/backend
kubectl -n docchat rollout status deployment/frontend
kubectl -n docchat rollout status deployment/worker

# Restart services
kubectl -n docchat rollout restart deployment/backend
kubectl -n docchat rollout restart deployment/frontend
```

---

## 2. Database Operations

### PostgreSQL

#### Migrations

```bash
# Apply new migration
alembic upgrade head

# Create new migration (autogenerate)
alembic revision --autogenerate -m "description"

# Rollback last migration
alembic downgrade -1

# Verify current revision
alembic current
```

#### Backups

```bash
# Manual backup (run on host or container)
docker exec docchat-postgres pg_dump -U postgres docchat | gzip > /backups/$(date +%F).sql.gz

# Automated (add to cron on host)
# 0 2 * * * docker exec docchat-postgres pg_dump -U postgres docchat | gzip > /backups/$(date +%F).sql.gz

# Restore
gunzip -c /backups/2026-01-15.sql.gz | docker exec -i docchat-postgres psql -U postgres docchat
```

#### Common Issues

**Connection refused / service down**
```bash
# Check health
docker exec docchat-postgres pg_isready -U postgres -d docchat

# Check logs
docker logs docchat-postgres

# Restart if stuck
docker restart docchat-postgres
```

**Out of disk space**
```bash
# Check volume usage
docker volume inspect docchat-postgres-data

# Prune old volumes (CAUTION: data loss risk)
docker system prune -a --volumes
```

#### PostgreSQL Configuration Changes

Edit `postgres.yaml` in k8s/base/ and apply:
```bash
kubectl apply -k k8s/base/
# Or for overlays
kubectl apply -k k8s/overlays/prod/
```

Then restart pods:
```bash
kubectl -n docchat rollout restart statefulset/postgres
```

---

### Redis

#### Backups

Redis with `appendonly yes` stores data in memory + AOF file.

```bash
# Manual backup
docker exec docchat-redis redis-cli --no-aof-rewrite BGSAVE

# Restore from backup (complex, recommend snapshots)
# Copy AOF file from container and Redis will load on restart
```

#### Common Issues

**Memory limit hit**
```bash
# Check memory usage
docker exec docchat-redis redis-cli INFO memory | grep used_memory_human

# Check keys count
docker exec docchat-redis redis-cli DBSIZE

# Reset maxmemory policy if needed
docker exec docchat-redis redis-cli CONFIG SET maxmemory-policy allkeys-lru
```

**Connection issues**
```bash
# Test connection
docker exec docchat-redis redis-cli ping

# Check if requirepass is correct
docker logs docchat-redis | grep -i "Error"
```

---

### Qdrant

#### Managing Collections

```bash
# List collections
curl http://localhost:6333/collections

# Create collection (auto via app)
# The backend auto-creates collections per user on first document ingestion

# Delete collection for a user
curl -X DELETE "http://localhost:6333/collections/user_{user_id}"

# List snapshots
curl http://localhost:6333/collections/{collection_name}/snapshots

# Create snapshot
curl -X POST "http://localhost:6333/collections/{collection_name}/snapshots/{snapshot_name}"

# Restore from snapshot
curl -X PUT "http://localhost:6333/collections/{collection_name}/snapshots/{snapshot_name}"
```

#### Common Issues

**Collection not found**
- Ensure backend is running and has processed at least one document
- Collections are created per user on first ingestion

**Slow search**
- Check vector index: `curl http://localhost:6333/collections/{name}/vectors/{vector_name}`
- Ensure enough RAM for vector cache
- Consider increasing `hnsw_config` parameters if using HNSW

**Performance tuning**
```bash
# Check Qdrant stats
curl http://localhost:6333/collections

# Monitor query latency
curl -s "http://localhost:6333/collections/{name}/points/count" | python3 -m json.tool
```

---

### MinIO

#### Backups

```bash
# Using mc (MinIO Client)
# Install: brew install minio/tap/mc or download from min.io

# Mirror bucket to backup location
mc mirror docchat/minio/docchat-documents /backups/docchat-documents

# Or use mc pipe for incremental
mc pipe docchat/minio/docchat-documents /backups/docchat-documents
```

#### Common Issues

**Bucket not found**
```bash
# Verify bucket exists
mc ls docchat/minio/

# Create if missing
mc mb docchat/minio/docchat-documents
```

**High latency**
- Check network connectivity
- Increase MinIO worker count if needed
- Consider using SSD storage class

**SSL/TLS**
```bash
# Enable HTTPS
# Configure certs in MinIO config or use reverse proxy (nginx)
```

#### MinIO Client (mc) Cheatsheet

```bash
# List buckets
mc ls docchat/minio/

# Make bucket
mc mb docchat/minio/docchat-documents

# Copy file
mc cp docchat/minio/docchat-documents/doc123.pdf ./local-copy.pdf

# Remove file
mc rm docchat/minio/docchat-documents/doc123.pdf

# Mirror to backup
mc mirror docchat/minio/docchat-documents /local-backup-dir/
```

---

## 3. Monitoring & Alerting

### Prometheus Metrics Endpoints

| Service | Endpoint | Notes |
|---------|----------|-------|
| Backend | `http://localhost:8000/metrics` | Requires auth in prod |
| Frontend | `http://localhost:5173/metrics` | Dev only |
| Qdrant | `http://localhost:6333/ready` | Health check |

### Key Metrics to Watch

```
# Request rate
rate(http_requests_total[5m])

# Error rate by route
rate(http_requests_total{status=~"5.."}[5m])

# Retrieval latency (seconds)
histogram_quantile(0.95, rate(rag_retrieval_duration_seconds_bucket[5m]))

# Reranking latency
histogram_quantile(0.95, rate(rag_rerank_duration_seconds_bucket[5m]))

# LLM generation
histogram_quantile(0.5, rate(llm_stream_tokens_per_second_bucket[5m]))
histogram_quantile(0.95, rate(llm_stream_first_token_latency_seconds_bucket[5m]))

# Worker queue depth
redis_list_length{list="arq:queue:docchat:queue"}

# Active connections
pg_stat_activity count (via postgres_exporter)
redis_clients_connected_count
```

### Alerting Rules (Prometheus)

```yaml
groups:
- name: docchat-alerts
  rules:
  - alert: DocChatHighErrorRate
    expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "High error rate on DocChat backend"
      description: "5xx errors detected for 5+ minutes"

  - alert: DocChatHighLatency
    expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 10
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High P95 latency on DocChat backend"
      description: "95th percentile request latency exceeds 10s"

  - alert: DocChatWorkerQueueBacklog
    expr: redis_list_length{list="arq:queue:docchat:queue"} > 100
    for: 10m
    labels:
      severity: warning
    annotations:
      summary: "Worker queue backlog growing"
      description: "More than 100 pending ingestion/processing jobs"

  - alert: DocChatQdrantSearchSlow
    expr: histogram_quantile(0.95, rate(qdrant_query_duration_seconds_bucket[5m])) > 5
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "Qdrant search latency exceeds 5s"
      description: "Vector search performance degradation"

  - alert: DocChatIngestionFailure
    expr: increase(ingestion_job_duration_seconds_sum[1h]) > 0
    labels:
      severity: info
    annotations:
      summary: "Document ingestion job failure detected"
      description: "At least one ingestion job failed in the last hour"
```

---

## 4. Troubleshooting Guide

### Symptom: Can't upload documents

**Possible causes:**
1. Backend service not running
2. MinIO bucket missing or inaccessible
3. PostgreSQL connection failed
4. PDF file type/size validation failed

**Fixes:**
```bash
# Check services
docker-compose -f deploy/docker-compose.yml ps

# Verify MinIO
mc ls docchat/minio/

# Check backend logs
docker logs docchat-backend | tail -30

# Test health endpoint
curl http://localhost:8000/health
```

### Symptom: Chat returns "No relevant information found"

**Possible causes:**
1. Document not indexed yet
2. Embedding model mismatch
3. Vector store connection issue
4. No text extractable from PDF

**Fixes:**
```bash
# Check document status
curl http://localhost:8000/documents

# Verify ingestion
docker logs docchat-worker | tail -20

# Check if PDF has selectable text
# Try a different PDF or enable OCR

# Verify Qdrant vectors
curl http://localhost:6333/collections
```

### Symptom: Streaming chat stalls / never completes

**Possible causes:**
1. LLM provider API key invalid
2. Network timeout
3. Qdrant search returning too few results
4. Token budget exceeded

**Fixes:**
```bash
# Check LLM config
cat backend/.env | grep GROQ_API_KEY

# Test LLM directly
curl -X POST "https://api.groq.com/openai/v1/chat/completions" \
  -H "Authorization: Bearer $GROQ_API_KEY" \
  -d '{"model":"openai/gpt-oss-120b","messages":[{"role":"user","content":"test"}],"max_tokens":1}'

# Search manually
curl -X POST http://localhost:8000/api/v1/search \
  -d '{"query":"test question","top_k":8}'

# Check worker queue
redis-cli LLEN arq:queue:docchat:queue
```

### Symptom: Authentication fails / tokens invalid

**Possible causes:**
1. JWT_SECRET_KEY mismatch
2. Cookie domain mismatch
3. Token expired (15 min access, 30 days refresh)
4. Frontend/backend config mismatch

**Fixes:**
```bash
# Regenerate JWT secret (then restart)
# Update backend/.env and redeploy

# Clear cookies and re-login
# Ensure frontend domain matches CORS_ORIGINS

# Verify token decoding
python3 -c "
import jwt
import os
key = os.environ.get('JWT_SECRET_KEY', 'test')
payload = jwt.encode({'sub': 'test', 'email': 'test@test.com', 'exp': 9999999999, 'iat': 0, 'type': 'access'}, key, algorithm='HS256')
print('Token encoded successfully')
"
```

---

## 5. Security Incidents

### Suspected Compromise

1. **Immediate actions:**
   ```bash
   # Rotate all secrets
   # Update JWT_SECRET_KEY
   # Rotate API keys (Groq, OpenAI, Anthropic)
   # Rotate database passwords
   
   # Revoke active sessions
   # Force all users to re-login
   
   # Take services offline if needed
   docker-compose -f deploy/docker-compose.prod.yml down
   ```

2. **Investigation:**
   ```bash
   # Check auth logs
   docker logs docchat-backend | grep -i "auth\|token\|jwt"
   
   # Check for unusual API calls
   # Review access logs
   
   # Check for data exfiltration
   # Review MinIO access logs
   ```

3. **Recovery:**
   - Restore from known-good backup
   - Run security scans on all containers
   - Update all dependencies
   - Reset all credentials
   - Monitor for recurrence

---

## 6. Version History

| Version | Date | Changes |
|---------|------|---------|
| 0.1.0 | 2026-11-18 | Initial release with core RAG pipeline, multi-doc support, streaming chat |
| 0.1.1 | 2026-11-19 | Added cross-encoder reranking, hybrid search (BM25 + dense), K8s manifests |
| 0.1.2 | 2026-11-20 | Added KEDA autoscaling, enhanced monitoring, production deployment docs |

---

## 7. Contact & Support

- **Documentation**: https://docchat.ai/docs
- **Issue Tracker**: https://github.com/docchat-ai/docchat/issues
- **Security**: security@docchat.ai
- **Slack**: #docchat-support (invite via docs)

---

*Runbook version: 0.1.2*
*Last updated: 2026-11-20*