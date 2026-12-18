# Stage 1: Build React/Vite client into client/dist
FROM node:22-alpine AS client-builder

WORKDIR /app

COPY client/package.json client/package-lock.json* ./client/
RUN if [ -f client/package-lock.json ]; then \
      npm --prefix client ci --no-audit --no-fund; \
    else \
      npm --prefix client install --no-audit --no-fund; \
    fi

COPY shared ./shared
COPY client ./client

RUN npm --prefix client run build

# Stage 2: Production Node.js runtime serving Express, Socket.IO, /media, and client/dist
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci --omit=dev --no-audit --no-fund; \
    else \
      npm install --omit=dev --no-audit --no-fund; \
    fi

COPY tsconfig.json ./
COPY shared ./shared
COPY server ./server
COPY --from=client-builder /app/client/dist ./client/dist

RUN mkdir -p /data/media

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "start"]
