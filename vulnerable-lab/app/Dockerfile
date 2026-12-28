FROM node:24.24.0-slim AS build
WORKDIR /app
# Toolchain de respaldo por si libxmljs2 (nativo) no tiene prebuild para la plataforma.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24.24.0-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
# Reusa node_modules ya compilado en la etapa build (incluye el binding nativo
# de libxmljs2), asi el runtime no necesita toolchain.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY data ./data
# Marca para demostrar path traversal (V06): un archivo "secreto" fuera de CV_DIR.
RUN echo "SECRETO-INTERNO-DEL-SERVIDOR (lab): token=ABC123" > /app/secret.txt
EXPOSE 4000
CMD ["node", "dist/main.js"]
