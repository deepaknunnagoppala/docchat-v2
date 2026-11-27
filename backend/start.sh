#!/bin/bash
# DocChat Backend - Railway Startup Script
# Runs migrations then starts the server

set -e

echo "🚀 Starting DocChat Backend..."

# Run database migrations
echo "📦 Running database migrations..."
alembic upgrade head

# Create MinIO bucket if it doesn't exist
echo "🪣 Ensuring MinIO bucket exists..."
python -c "
import os
from minio import Minio
client = Minio(
    os.getenv('MINIO_ENDPOINT', 'http://minio:9000').replace('http://', ''),
    access_key=os.getenv('MINIO_ACCESS_KEY', 'minioadmin'),
    secret_key=os.getenv('MINIO_SECRET_KEY', 'minioadmin'),
    secure=os.getenv('MINIO_SECURE', 'false').lower() == 'true'
)
bucket = os.getenv('MINIO_BUCKET', 'docchat-documents')
if not client.bucket_exists(bucket):
    client.make_bucket(bucket)
    print(f'Created bucket: {bucket}')
else:
    print(f'Bucket exists: {bucket}')
" || echo "MinIO setup skipped (service may not be ready yet)"

# Start the application
echo "🎯 Starting FastAPI server..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000