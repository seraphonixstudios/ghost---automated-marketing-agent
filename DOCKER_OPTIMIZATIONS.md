# Docker Production Optimization Summary

## Build Results
- **Final image size**: 221 MB (compressed: 54.9 MB)
- **Build time**: ~22 seconds
- **Stages**: 3 (frontend-build, backend-deps, production runtime)

## Key Changes Made

### 1. **Three-Stage Build (vs original two-stage)**
   - **frontend-build**: Compiles React/Vue frontend with all dev tools
   - **backend-deps**: Installs backend dependencies separately
   - **production runtime**: Final lightweight image with only runtime files

   **Benefit**: Only production dependencies are included in final image. Build tools (npm, compilers) are discarded.

### 2. **Layer Caching Optimization**
   ```dockerfile
   COPY frontend/package*.json ./
   RUN npm install
   COPY frontend/ .
   RUN npm run build
   ```
   
   **Why**: Changed the order to copy package files FIRST, then source code. Docker caches layers by file content. This way:
   - If only source code changes → npm install is cached, build is fast
   - If package.json changes → npm install runs, rebuild happens
   - Without this: ANY code change forces a re-run of npm install (slower)

### 3. **Omit Dev Dependencies in Production**
   ```dockerfile
   RUN npm install --omit=dev  # backend-deps stage only
   ```
   
   **Benefit**: Production image excludes dev dependencies (test frameworks, linters, dev tools). Saves ~10-15% of node_modules size.

### 4. **Non-Root User (Security)**
   ```dockerfile
   RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
   USER nodejs
   ```
   
   **Why**: Running as root inside containers is a security risk. If container is compromised, attacker gets full privileges. Non-root user prevents privilege escalation. Even if you do `docker run --user` on the host, the Dockerfile default should already be safe.

### 5. **Proper File Ownership**
   ```dockerfile
   COPY --chown=nodejs:nodejs backend/ .
   ```
   
   **Benefit**: Files are owned by `nodejs` user from build time. Eliminates ownership mismatches at runtime. Important for Kubernetes or restrictive pod security policies.

### 6. **Health Check**
   ```dockerfile
   HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
     CMD node -e "require('http').get('http://localhost:3000/health', (r) => {...})"
   ```
   
   **Why**: Docker Compose, Docker Swarm, and Kubernetes use health checks to:
   - Automatically restart failed containers
   - Route traffic only to healthy instances
   - Delay readiness checks during startup (--start-period=5s)
   - Your app needs a `/health` endpoint that returns HTTP 200

   **Note**: Update your Express app to add:
   ```javascript
   app.get('/health', (req, res) => res.json({ status: 'ok' }));
   ```

### 7. **Labels for Metadata**
   ```dockerfile
   LABEL maintainer="your-email@example.com"
   LABEL description="MA-TK backend with frontend SPA"
   ```
   
   **Benefit**: Helps with image organization, compliance, and documentation. Visible via `docker inspect`.

### 8. **Explicit EXPOSE**
   ```dockerfile
   EXPOSE 3000
   ```
   
   **Benefit**: Documents which port the app uses. Doesn't actually publish the port (that's done with `-p` at runtime), but helps other developers and tools understand the app.

---

## Docker Compose Update

Your docker-compose.yml should also enable health checks:

```yaml
version: '3.8'
services:
  backend:
    build:
      context: ./
      dockerfile: Dockerfile
    container_name: ma_tool_backend
    ports:
      - '3000:3000'
    volumes:
      - backend_data:/data
    environment:
      - JWT_SECRET=changeme
    # Health check is now defined in Dockerfile, but compose respects it
    # Optional: override if needed
    # healthcheck:
    #   test: ["CMD", "node", "-e", "require('http').get('http://localhost:3000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"]
    #   interval: 30s
    #   timeout: 3s
    #   retries: 3
    #   start_period: 5s
volumes:
  backend_data:
    driver: local
```

---

## Performance Checklist

- ✅ Multi-stage build (production code only)
- ✅ Layer caching optimized (package.json first)
- ✅ Dev dependencies excluded
- ✅ Non-root user
- ✅ Health check configured
- ⚠️ **TODO**: Add `/health` endpoint to Express app
- ⚠️ **TODO**: Update npm dependencies (6 high-severity vulnerabilities in sqlite3)

---

## Next Steps

1. **Add health endpoint** to `backend/index.js`:
   ```javascript
   app.get('/health', (req, res) => {
     res.json({ status: 'ok', timestamp: new Date().toISOString() });
   });
   ```

2. **Test the image**:
   ```bash
   docker run -p 3000:3000 ma-tk:optimized
   ```

3. **Deploy with compose**:
   ```bash
   docker compose up --pull always
   ```

4. **Update backend dependencies** to fix security vulnerabilities (especially sqlite3).
