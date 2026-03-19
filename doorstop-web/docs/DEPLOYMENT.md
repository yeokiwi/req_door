# Deployment Guide

## Quick Start (Development)

```bash
# 1. Install dependencies
npm install
pip install doorstop pyyaml

# 2. Set up a sample repo
bash scripts/setup-sample-repo.sh

# 3. Configure environment
cp .env.example .env
# Edit .env: set REPO_PATH=./sample-repo

# 4. Initialize database
npm run db:init

# 5. Start development server
npm run dev
# Frontend: http://localhost:5173
# Backend API: http://localhost:3000
```

Default login: `admin` / `admin`

## Production (Docker)

```bash
# Build and run
cd docker
docker-compose up -d

# View logs
docker-compose logs -f
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `REPO_PATH` | `.` | Path to Git repo with Doorstop documents |
| `PORT` | `3000` | HTTP port |
| `SECRET_KEY` | *(required)* | Session secret (32+ random chars) |
| `PYTHON_PATH` | `python3` | Python interpreter |
| `DB_PATH` | `./data/doorstop-web.db` | SQLite DB path |
| `LOG_LEVEL` | `info` | Logging level |
| `AUTH_MODE` | `local` | `local` or `ldap` |

## Mounting an Existing Doorstop Repo

Point `REPO_PATH` to any directory containing a Doorstop tree (with `.doorstop.yml` files).
The directory must be a Git repository.

```bash
REPO_PATH=/path/to/your/requirements-repo npm start
```

## Nginx Reverse Proxy

```nginx
server {
    listen 80;
    server_name requirements.example.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_cache_bypass $http_upgrade;

        # SSE support
        proxy_read_timeout 3600s;
        proxy_buffering off;
    }
}
```
