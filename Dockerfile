# syntax=docker/dockerfile:1
# The frontend build output is static files, so build it on the native platform (no emulation).
FROM --platform=$BUILDPLATFORM node:20-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# openapi types are committed (src/api/schema.d.ts); only build here
RUN npm run build

FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /usr/local/bin/uv
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev
COPY backend/app ./app
COPY backend/config.yaml ./config.yaml
COPY samples ./samples
COPY --from=web /web/dist ./static
# Run as an unprivileged user; only the DB directory needs to be writable.
RUN groupadd --gid 1000 app \
 && useradd --uid 1000 --gid app --no-create-home --shell /usr/sbin/nologin app \
 && mkdir -p /app/data \
 && chown app:app /app/data
ENV PATH="/app/.venv/bin:$PATH" \
    STATIC_DIR=/app/static \
    SAMPLES_DIR=/app/samples \
    DB_URL=sqlite:////app/data/furnace.db \
    PYTHONUNBUFFERED=1
USER app
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
