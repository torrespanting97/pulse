# Etapa 1: compilar (necesita devDependencies: typescript).
# Antes era una sola etapa con `npm install --omit=dev` y `npm run build`
# fallaba en Render con "tsc: not found" (exit 127).
FROM node:22-alpine AS build
WORKDIR /app
COPY backend/package.json ./
RUN npm install
COPY backend/ ./
COPY config/ ./config/
RUN npm run build

# Etapa 2: runtime (solo dependencias de producción, imagen más ligera).
FROM node:22-alpine
WORKDIR /app
COPY backend/package.json ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist
COPY config/ ./config/
ENV PORT=3000
EXPOSE 3000
CMD ["node", "dist/server.js"]
