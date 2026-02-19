#!/bin/bash
set -e

echo "Setting up firewall rules..."

# Helper: resolve domain to IPs and allow them
allow_domain() {
  local domain="$1"
  local ips
  ips=$(dig +short "$domain" A 2>/dev/null | grep -E '^[0-9]' || true)
  for ip in $ips; do
    iptables -A OUTPUT -d "$ip" -j ACCEPT
  done
  local cnames
  cnames=$(dig +short "$domain" CNAME 2>/dev/null | grep -v '^$' || true)
  for cname in $cnames; do
    local cname_ips
    cname_ips=$(dig +short "$cname" A 2>/dev/null | grep -E '^[0-9]' || true)
    for ip in $cname_ips; do
      iptables -A OUTPUT -d "$ip" -j ACCEPT
    done
  done
}

# Flush existing rules
iptables -F OUTPUT 2>/dev/null || true
iptables -F INPUT 2>/dev/null || true

# Allow loopback
iptables -A OUTPUT -o lo -j ACCEPT
iptables -A INPUT -i lo -j ACCEPT

# Allow established connections
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
iptables -A OUTPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# Allow DNS
iptables -A OUTPUT -p udp --dport 53 -j ACCEPT
iptables -A OUTPUT -p tcp --dport 53 -j ACCEPT

# --- Whitelisted domains ---
ALLOWED_DOMAINS=(
  # Anthropic API
  api.anthropic.com
  # GitHub
  github.com
  api.github.com
  # npm registry
  registry.npmjs.org
  # Vercel
  vercel.com
  api.vercel.com
  # Firebase
  firebase.googleapis.com
  identitytoolkit.googleapis.com
  # Google AI (Gemini)
  generativelanguage.googleapis.com
  # Claude Code (telemetry/updates)
  sentry.io
  statsigapi.net
)

for domain in "${ALLOWED_DOMAINS[@]}"; do
  allow_domain "$domain"
done

# Default deny everything else
iptables -A OUTPUT -j REJECT --reject-with icmp-port-unreachable

echo "Firewall configured. Allowed: Anthropic, GitHub, npm, Vercel, Firebase, Google AI"
echo ""

# Drop privileges and run the command as claude user
exec gosu claude "$@"
