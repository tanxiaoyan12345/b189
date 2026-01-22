#!/bin/bash
NAMESPACE="${1:-codebase_b189_app}"
docker build -t "$NAMESPACE" .