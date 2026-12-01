FROM python:3.15-slim

RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*

RUN groupadd -r appuser && useradd -r -g appuser appuser

WORKDIR /app

RUN pip install uv

COPY pyproject.toml uv.lock ./
COPY apps/api/pyproject.toml apps/api/
COPY packages/analytika/pyproject.toml packages/analytika/
COPY packages/db/pyproject.toml packages/db/
# Only the api member: other workspace members (apps/cli) are not copied into the image.
# Two passes: third-party deps cached first; workspace packages installed once their source exists.
RUN uv sync --frozen --no-dev --package academika-api --no-install-workspace

COPY apps/api ./apps/api
COPY packages/analytika ./packages/analytika
COPY packages/db ./packages/db
RUN uv sync --frozen --no-dev --package academika-api

# `uv run` would re-sync the whole workspace, which this image does not have.
ENV UV_NO_SYNC=1

RUN chown -R appuser:appuser /app
ENV UV_CACHE_DIR=/app/.cache/uv
USER appuser

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8000/health || exit 1

CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips=*"]
