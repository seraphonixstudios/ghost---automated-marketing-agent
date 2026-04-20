# Stage 1: Build frontend
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend

# Copy only package files first for layer caching
COPY frontend/package*.json ./
RUN npm ci && npm cache clean --force

# Copy source and build
COPY frontend/ .
RUN npm run build && npm prune --omit=dev

# Remove cache artifacts to reduce layer size
RUN rm -rf ~/.npm ~/.cache /tmp/* && \
    find /app/frontend/node_modules -type d -name ".bin" -exec rm -rf {} + 2>/dev/null || true

# Stage 2: Build backend dependencies
FROM node:20-alpine AS backend-deps
WORKDIR /app/backend

# Copy only package files for layer caching
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Remove cache artifacts to reduce layer size
RUN rm -rf ~/.npm ~/.cache /tmp/*

# Stage 3: Production runtime
FROM node:20-alpine
LABEL maintainer="your-email@example.com"
LABEL description="MA-TK backend with frontend SPA"

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

WORKDIR /app/backend

# Copy built dependencies from backend-deps stage
COPY --from=backend-deps --chown=nodejs:nodejs /app/backend/node_modules ./node_modules

# Copy package files for runtime reference
COPY --from=backend-deps --chown=nodejs:nodejs /app/backend/package*.json ./

# Copy frontend built assets from frontend-build stage
COPY --from=frontend-build --chown=nodejs:nodejs /app/frontend/dist ./frontend/dist

# Copy application code
COPY --chown=nodejs:nodejs backend/ .

# Create data directory with proper permissions
RUN mkdir -p /data && chown nodejs:nodejs /data && chmod 755 /data

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Switch to non-root user
USER nodejs

# Health check for container orchestration
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})" || exit 1

# Document exposed port
EXPOSE 3000

# Start application with dumb-init for proper PID 1 handling
ENTRYPOINT ["/usr/sbin/dumb-init", "--"]
CMD ["node", "index.js"]
