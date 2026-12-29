#!/usr/bin/env bash
set -euo pipefail

# One-shot AWS EC2 (Ubuntu 22.04 / 24.04) deployment script for Studio3D
# Serves React frontend + proxies /api and /uploads to Express backend via Nginx + PM2.

REPO_URL="${REPO_URL:-https://github.com/Ayush-verma25/Full-Stack-Developer-MERN-Three.js-Assignment.git}"
APP_DIR="${APP_DIR:-$HOME/studio3d}"

if [ -z "${MONGODB_URI:-}" ]; then
  echo "ERROR: Please pass MONGODB_URI before running this script."
  echo "Example:"
  echo "  MONGODB_URI='mongodb+srv://USER:PASS@cluster0.9ao8z6x.mongodb.net/studio3d_viewer?retryWrites=true&w=majority' bash deploy/aws-ec2-setup.sh"
  exit 1
fi

echo "==> Installing system packages (curl, git, nginx)..."
sudo apt-get update -y
sudo apt-get install -y curl git nginx

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  echo "==> Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

if ! command -v pm2 >/dev/null 2>&1; then
  echo "==> Installing PM2..."
  sudo npm install -g pm2
fi

if [ ! -d "$APP_DIR/.git" ]; then
  echo "==> Cloning repository into $APP_DIR..."
  git clone "$REPO_URL" "$APP_DIR"
else
  echo "==> Updating existing repository in $APP_DIR..."
  git -C "$APP_DIR" pull --ff-only origin main
fi

echo "==> Installing backend & frontend dependencies..."
npm --prefix "$APP_DIR/backend" install --omit=dev
npm --prefix "$APP_DIR/frontend" install

PUBLIC_IP="$(curl -s --max-time 4 http://checkip.amazonaws.com || true)"
PUBLIC_URL="http://${PUBLIC_IP:-localhost}"

echo "==> Writing backend/.env (production)..."
cat > "$APP_DIR/backend/.env" <<EOF
NODE_ENV=production
PORT=5000
MONGODB_URI=${MONGODB_URI}
MONGODB_DB_NAME=studio3d_viewer
ALLOW_MEMORY_MONGO=false
CORS_ORIGIN=${PUBLIC_URL},http://localhost:5173,http://localhost:5174
PUBLIC_BASE_URL=${PUBLIC_URL}
STORAGE_DRIVER=local
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=50
EOF

echo "==> Writing frontend/.env (same-origin via Nginx proxy)..."
cat > "$APP_DIR/frontend/.env" <<EOF
VITE_API_BASE_URL=
EOF

echo "==> Building frontend production bundle..."
npm --prefix "$APP_DIR/frontend" run build

echo "==> Publishing built frontend to /var/www/studio3d..."
sudo mkdir -p /var/www/studio3d
sudo rm -rf /var/www/studio3d/*
sudo cp -r "$APP_DIR/frontend/dist/"* /var/www/studio3d/

echo "==> Seeding starter catalog (idempotent)..."
npm --prefix "$APP_DIR/backend" run seed || true

echo "==> Starting backend with PM2..."
pm2 delete studio3d-backend >/dev/null 2>&1 || true
pm2 start "$APP_DIR/backend/src/server.js" --name studio3d-backend --cwd "$APP_DIR/backend"
pm2 save
sudo env PATH="$PATH" pm2 startup systemd -u "$USER" --hp "$HOME" >/dev/null 2>&1 || true

echo "==> Configuring Nginx reverse proxy..."
sudo tee /etc/nginx/sites-available/studio3d >/dev/null <<'NGINX'
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    root /var/www/studio3d;
    index index.html;

    # Allow .glb / .gltf uploads up to 50 MB
    client_max_body_size 60M;

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
NGINX

sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/studio3d /etc/nginx/sites-enabled/studio3d
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx

echo ""
echo "=========================================================="
echo "Studio3D deployed successfully!"
echo "Application URL : ${PUBLIC_URL}"
echo "API Health Check: ${PUBLIC_URL}/api/health"
echo "=========================================================="
