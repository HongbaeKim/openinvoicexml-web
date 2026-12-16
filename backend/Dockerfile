FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
# Served at /api/docs (src/100-middleware/docs.ts reads it from next to dist/).
COPY openapi.yaml ./
# Private ticket admin page (21), served only by the admin instance (src/950-admin/server.ts).
COPY admin-static ./admin-static
EXPOSE 3000
CMD ["node", "dist/index.js"]
