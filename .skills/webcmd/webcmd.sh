#!/usr/bin/env bash
set -e
ACTION="${1:-help}"

case "$ACTION" in
  check-ports)
    echo "🔍 Verificando puertos críticos de Think it..."
    PORTS=(8000 5173 3000 11434 5432)
    NAMES=("FastAPI" "Vite Web" "Vite Alt" "Ollama AI" "PostgreSQL")
    for i in "${!PORTS[@]}"; do
      PORT="${PORTS[$i]}"
      NAME="${NAMES[$i]}"
      if nc -z 127.0.0.1 "$PORT" 2>/dev/null; then
        echo "  🟢 [ONLINE] Puerto $PORT -> $NAME escuchando."
      else
        echo "  ⚪ [OFFLINE] Puerto $PORT -> $NAME inactivo."
      fi
    done
    ;;
  test-endpoint)
    URL="${2:-http://localhost:8000/api/health}"
    METHOD="${3:-GET}"
    echo "🌐 Probando $METHOD $URL ..."
    curl -s -o /dev/null -w "Código HTTP: %{http_code}\nTiempo: %{time_total}s\n" -X "$METHOD" "$URL"
    ;;`
  ollama-health)
    PORT="${2:-11434}"
    echo "🧠 Verificando Ollama en http://127.0.0.1:$PORT/api/tags ..."
    if curl -s "http://127.0.0.1:$PORT/api/tags" | grep -q "models"; then
      echo "  🟢 Ollama activo y respondiendo."
    else
      echo "  🔴 No se detectó Ollama. Ejecuta: sudo systemctl start ollama"
    fi
    ;;
  post-thought)
    TEXT="${2:-Siento culpa por descansar los domingos}"
    FORMAT="${3:-insight}"
    echo "🚀 Probando síntesis en FastAPI..."
    curl -s -X POST "http://localhost:8000/api/thoughts/synthesize" \
      -H "Content-Type: application/json" \
      -d "{\"thought\": \"$TEXT\", \"format\": \"$FORMAT\"}" | jq . || echo "  ⚠️ Asegúrate de que FastAPI esté corriendo en el puerto 8000."
    ;;
  *)
    echo "Uso: webcmd [check-ports | test-endpoint <URL> | ollama-health | post-thought <TEXTO> <FORMATO>]"
    ;;
esac
