---
name: webcmd
description: Local HTTP, port, Ollama, and direct URL inspector via /usr/local/bin/webcmd.
---
# WebCMD Skill

Use `/usr/local/bin/webcmd` (or `./.skills/webcmd/webcmd.sh`) in Agent mode for direct URLs and local services (NOT search engines like Google/DuckDuckGo).

## Subcommands
- `webcmd check-ports`: Check local ports (`8000`, `3000`, `5173`, `11434`, `5432`).
- `webcmd test-endpoint <URL> [METHOD]`: Return HTTP status code and latency (e.g. `http://localhost:8000/api/health`).
- `webcmd ollama-health [PORT]`: Verify Ollama on `:11434`.
- `webcmd fetch-text <DIRECT_URL>`: Fetch plain text (first 1500 chars) from a direct URL (docs, raw files, deployed pages).
- `webcmd post-thought <TEXT> <FORMAT>`: Test local thought endpoint.
