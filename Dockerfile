# syntax=docker/dockerfile:1.7

# Node 22+ required by @react-router/dev (apk "nodejs" on Alpine is often 20.x).
FROM node:22-alpine AS node22

# Stage 1: Build with Bun (pin version — lockfile integrity is Bun-version sensitive)
FROM oven/bun:1.2.17-alpine AS builder

WORKDIR /app

# Build tools for native deps (sharp, canvas, node-gyp, etc.)
RUN apk add --no-cache python3 make g++ git

# Official Node 22 (musl) for vite + docs-site react-router build
COPY --from=node22 /usr/local/bin/node /usr/local/bin/node
COPY --from=node22 /usr/local/bin/npm /usr/local/bin/npm
COPY --from=node22 /usr/local/lib/node_modules /usr/local/lib/node_modules
ENV PATH="/usr/local/bin:${PATH}"

# Copy package files — before source to cache install layer
COPY package.json bun.lock* ./
COPY docs-site/package.json docs-site/bun.lock* ./docs-site/

# Do not mount /root/.bun/install-cache — Coolify BuildKit cache often serves
# corrupted tarballs (IntegrityCheckFailed on tinybench, psl, etc.).
# bun.lock root hanya mencatat @esbuild/win32-x64 (dibuat di Windows), jadi
# binary esbuild Linux datang dari postinstall esbuild yang mengunduh varian
# platform builder. Layer install dari cache bisa menyajikan shim JS tanpa
# binary itu dan vite build gagal "@esbuild/linux-x64 could not be found".
# Karena itu install.js dijalankan eksplisit dan hasilnya divalidasi di sini,
# supaya kegagalan muncul di lapis install, bukan di tengah vite build.
ENV BUN_INSTALL_CACHE_DIR=/tmp/bun-install-cache
RUN rm -rf /tmp/bun-install-cache && mkdir -p /tmp/bun-install-cache \
    && bun install --frozen-lockfile \
    && cd docs-site && bun install --frozen-lockfile && cd .. \
    && node node_modules/esbuild/install.js \
    && node -e "require('esbuild').transformSync('let x=1')"

# Non-secret build args (declared before COPY source)
ARG VITE_API_BASE_URL=https://apiamis.cianjur.space/api
ARG VITE_PENGAWAS_APP_BASE_URL=https://pengawasan.arumanis.cianjur.space
ARG VITE_SIPD_WEB_URL=https://sipd-lite.cianjur.space
ARG VITE_UMAMI_SCRIPT_URL=https://umami-cvkpzrlvpd23hquu71dt6s05.cianjur.space/script.js
ARG VITE_UMAMI_WEBSITE_ID=cb0064bf-1fd5-4b32-811b-14d8694d135c
ARG VITE_UMAMI_DOMAINS=arumanis.cianjur.space
ARG VITE_REVERB_HOST=apiamis.cianjur.space
ARG VITE_REVERB_PORT=443
ARG VITE_REVERB_SCHEME=https
# VITE_REVERB_APP_KEY is a public Pusher-style key (embedded in client bundle by design).
# check=skip=SecretsUsedInArgOrEnv
ARG VITE_REVERB_APP_KEY=

# --- Cache berlapis: SPA dulu, docs MDX menyusul ---
# `docs/user-guide/*.md` ikut lapis SPA karena di-glob oleh src/lib/user-guide.ts.
# Perubahan docs-site/content ATAU docs/ (selain user-guide) tidak lagi
# mengulang build SPA, dan sebaliknya.
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json components.json platform.version.json ./
COPY public ./public
COPY src ./src
COPY server ./server
COPY scripts ./scripts
COPY docs/user-guide ./docs/user-guide
# KONTEN docs-site (meta.json + mdx) dibutuhkan build SPA via
# static-docs-catalog.ts (import + import.meta.glob). Tanpa ini build gagal
# resolve (terbukti di deploy). node_modules docs-site TIDAK dibutuhkan tahap ini.
COPY docs-site/content ./docs-site/content

# Memory + docs:
# - max-old-space-size: SPA vite (three) needs >2GB on Coolify
# - full prerender: required so route `loader`s stay valid under ssr:false
# - split SPA vs docs RUN so peak RSS is not additive
# Build context must include docs-site/content + docs/user-guide (see .dockerignore).
ENV NODE_OPTIONS="--max-old-space-size=4096 --dns-result-order=ipv4first"
ENV DOCS_BUILD_WITH=node
# full | minimal (minimal = only / and /docs — last resort for RAM)
ENV DOCS_PRERENDER=full

# 1) Main SPA via Node so --max-old-space-size applies
RUN VITE_API_BASE_URL="$VITE_API_BASE_URL" \
    VITE_PENGAWAS_APP_BASE_URL="$VITE_PENGAWAS_APP_BASE_URL" \
    VITE_SIPD_WEB_URL="$VITE_SIPD_WEB_URL" \
    VITE_UMAMI_SCRIPT_URL="$VITE_UMAMI_SCRIPT_URL" \
    VITE_UMAMI_WEBSITE_ID="$VITE_UMAMI_WEBSITE_ID" \
    VITE_UMAMI_DOMAINS="$VITE_UMAMI_DOMAINS" \
    VITE_REVERB_APP_KEY="$VITE_REVERB_APP_KEY" \
    VITE_REVERB_HOST="$VITE_REVERB_HOST" \
    VITE_REVERB_PORT="$VITE_REVERB_PORT" \
    VITE_REVERB_SCHEME="$VITE_REVERB_SCHEME" \
    NODE_ENV=production \
    node ./node_modules/vite/bin/vite.js build

# 2) Fumadocs → dist/docs (Node 22 + full prerender)
# Lapis tersendiri: hanya rebuild bila docs berubah. Escape hatch darurat:
# build dengan --build-arg SKIP_DOCS=true (dist/docs kosong; server toleran).
ARG SKIP_DOCS=false
COPY docs-site ./docs-site
COPY docs ./docs
RUN if [ "$SKIP_DOCS" = "true" ]; then mkdir -p dist/docs && echo "SKIP_DOCS=true: lewati build docs"; else node -v && NODE_ENV=production node scripts/build-docs.mjs; fi

# Stage 2: Production runtime (BFF + static)
# Do NOT copy builder node_modules — frontend deps are huge (onnx, wasm, wa-automate)
# and can OOM Coolify during layer export. BFF only needs Hono at runtime.
FROM oven/bun:1.2.17-alpine

WORKDIR /app

# Runtime secrets (UMAMI_*, API keys) — set only via Coolify runtime env, not Dockerfile.
ENV NODE_ENV=production
ENV BUN_ENV=production
ENV HOST=0.0.0.0
ENV PORT=80
ENV APIAMIS_BASE_URL=https://apiamis.cianjur.space/api
ENV SIPD_BASE_URL=https://sipd-lite.cianjur.space
ENV SESSION_COOKIE_SECURE=true
ENV SESSION_COOKIE_NAME=arumanis_session
ENV PUBLIC_SITE_URL=https://arumanis.cianjur.space
ENV ONLYOFFICE_DOCUMENT_SERVER_URL=https://office.cianjur.space

# satori + resvg-wasm + jpeg-js (JS/WASM murni, tanpa modul native) membuat gambar pratinjau publikasi
# (server/og-image.ts). Bila gagal terpasang, server memakai gambar default statis.
RUN bun add hono@4.5.10 satori@0.63.2 @resvg/resvg-wasm@2.6.2 jpeg-js@0.4.4

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server
COPY --from=builder /app/scripts/health.ts ./scripts/health.ts

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:80/health/live').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["bun", "run", "server/index.ts"]
