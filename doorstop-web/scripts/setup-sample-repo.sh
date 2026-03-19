#!/usr/bin/env bash
# Sets up a sample Doorstop repository for development

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$SCRIPT_DIR/../sample-repo"

echo "Setting up sample Doorstop repository at: $REPO_DIR"

if [ -d "$REPO_DIR" ]; then
  echo "Sample repo already exists. Remove $REPO_DIR to recreate."
  exit 0
fi

mkdir -p "$REPO_DIR"
cd "$REPO_DIR"
git init
git config user.email "demo@example.com"
git config user.name "Demo User"

# Create root .doorstop.yml
touch .doorstop.yml

# Create documents using doorstop CLI
doorstop create REQ ./reqs
doorstop create SPC ./specs --parent REQ
doorstop create TST ./tests --parent SPC

# Add sample requirements
REQ1=$(doorstop add REQ 2>&1 | grep -oP 'REQ\d+')
REQ2=$(doorstop add REQ 2>&1 | grep -oP 'REQ\d+')
REQ3=$(doorstop add REQ 2>&1 | grep -oP 'REQ\d+')

echo "Created requirements: $REQ1, $REQ2, $REQ3"

# Edit items
doorstop edit $REQ1 --header "System shall support user authentication"
doorstop edit $REQ2 --header "System shall support data persistence"
doorstop edit $REQ3 --header "System shall provide REST API"

SPC1=$(doorstop add SPC 2>&1 | grep -oP 'SPC\d+')
SPC2=$(doorstop add SPC 2>&1 | grep -oP 'SPC\d+')

doorstop link $SPC1 $REQ1
doorstop link $SPC2 $REQ2

TST1=$(doorstop add TST 2>&1 | grep -oP 'TST\d+')
doorstop link $TST1 $SPC1

git add -A
git commit -m "Initial requirements setup"

echo ""
echo "Sample repo created successfully!"
echo "Set REPO_PATH=$REPO_DIR in your .env file"
