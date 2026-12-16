#!/usr/bin/env bash
# Tusk2 VPS bootstrap — Ubuntu 22.04 (run as root on fresh VPS, e.g. Alibaba Workbench).
# Does NOT clone the repo or write .env secrets; see docs/ops/PRODUCTION-DEPLOY-CHECKLIST.md
set -euo pipefail

DEPLOY_USER="${DEPLOY_USER:-deploy}"

echo "== Tusk2 bootstrap (Ubuntu 22.04) =="

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get upgrade -y
apt-get install -y git curl ca-certificates ufw fail2ban unattended-upgrades

if ! id "$DEPLOY_USER" &>/dev/null; then
  useradd -m -s /bin/bash "$DEPLOY_USER"
  usermod -aG sudo "$DEPLOY_USER"
  echo "$DEPLOY_USER ALL=(ALL) NOPASSWD:ALL" > "/etc/sudoers.d/$DEPLOY_USER"
  chmod 440 "/etc/sudoers.d/$DEPLOY_USER"
  mkdir -p "/home/$DEPLOY_USER/.ssh"
  chmod 700 "/home/$DEPLOY_USER/.ssh"
  if [[ -f /root/.ssh/authorized_keys ]]; then
    cp /root/.ssh/authorized_keys "/home/$DEPLOY_USER/.ssh/authorized_keys"
    chown -R "$DEPLOY_USER:$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
    chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"
  fi
  echo "Created user $DEPLOY_USER (copy SSH keys if Workbench-only login)."
fi

if ! command -v docker &>/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
usermod -aG docker "$DEPLOY_USER" 2>/dev/null || true

ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

mkdir -p /opt/tusk2
chown "$DEPLOY_USER:$DEPLOY_USER" /opt/tusk2

if [[ ! -f /etc/apt/sources.list.d/caddy-stable.list ]]; then
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi

echo ""
echo "Bootstrap done."
echo "  - If apt upgraded the kernel: reboot when convenient (uname -r vs installed)."
echo "  - Alibaba: Security Group must allow inbound 22, 80, 443 (not 3001/8080)."
echo "  - Clone as $DEPLOY_USER: chown /opt/tusk2 → git clone; avoid git pull as root (dubious ownership)."
echo "  - If root must pull: git config --global --add safe.directory /opt/tusk2"
echo "  - Next: .env, docker compose (web needs repo ≥ d9c5823), Caddyfile."
echo "  - docker: $(docker --version 2>/dev/null || echo 'missing')"
echo "  - caddy: $(caddy version 2>/dev/null || echo 'missing')"