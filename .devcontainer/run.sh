#!/bin/bash
# Run Claude Code in a sandboxed Docker container with --dangerously-skip-permissions
# Usage: .devcontainer/run.sh [optional claude args...]
#
# Examples:
#   .devcontainer/run.sh                          # interactive yolo mode
#   .devcontainer/run.sh -p "fix the bug in X"    # one-shot prompt

set -e
cd "$(dirname "$0")/.."

IMAGE_NAME="claude-yolo"
CONTAINER_NAME="claude-yolo-$$"

# Load API keys from ~/.claude/.env
if [ -f "$HOME/.claude/.env" ]; then
  set -a
  source "$HOME/.claude/.env"
  set +a
fi

# Check required key
if [ -z "$ANTHROPIC_API_KEY" ]; then
  echo "Error: ANTHROPIC_API_KEY not set. Check ~/.claude/.env"
  exit 1
fi

# Build if image doesn't exist or Dockerfile changed
if ! docker image inspect "$IMAGE_NAME" &>/dev/null; then
  echo "Building $IMAGE_NAME image..."
  docker build -t "$IMAGE_NAME" -f .devcontainer/Dockerfile .devcontainer/
fi

echo "Starting Claude Code in sandboxed container..."
echo "  Firewall: default-deny (only Anthropic, GitHub, npm, Vercel, Firebase, Google AI)"
echo "  Mode: --dangerously-skip-permissions"
echo ""

docker run -it --rm \
  --name "$CONTAINER_NAME" \
  --cap-add=NET_ADMIN \
  --pids-limit=100 \
  --tmpfs /tmp \
  -v "$(pwd):/workspace" \
  -v "$HOME/.claude:/home/claude/.claude:ro" \
  -e "ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY" \
  -e "GITHUB_TOKEN=${GITHUB_TOKEN:-}" \
  -e "VERCEL_TOKEN=${VERCEL_TOKEN:-}" \
  -e "GOOGLE_AI_API_KEY=${GOOGLE_AI_API_KEY:-}" \
  "$IMAGE_NAME" \
  claude --dangerously-skip-permissions "$@"
