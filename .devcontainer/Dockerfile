FROM node:20-bookworm-slim

# System dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    curl \
    git \
    openssh-client \
    iptables \
    iproute2 \
    dnsutils \
    ca-certificates \
    gosu \
    && rm -rf /var/lib/apt/lists/*

# Install Claude Code CLI
RUN npm install -g @anthropic-ai/claude-code

# Create non-root user
RUN groupadd -g 1001 claude && \
    useradd -m -u 1001 -g claude -s /bin/bash claude

# Firewall init script
COPY init-firewall.sh /usr/local/bin/init-firewall.sh
RUN chmod +x /usr/local/bin/init-firewall.sh

# Git config (safe directory for mounted volumes)
RUN git config --system --add safe.directory /workspace

WORKDIR /workspace

ENTRYPOINT ["/usr/local/bin/init-firewall.sh"]
CMD ["claude", "--dangerously-skip-permissions"]
