# Один образ: збирає фронтенд і бекенд, а сервер віддає і API, і сторінки.

# 1) збірка фронтенду
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2) збірка бекенду (TypeScript -> JavaScript)
FROM node:20-alpine AS backend-build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# 3) фінальний образ: лише потрібне для роботи
FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY backend/package*.json ./backend/
RUN cd backend && npm ci --omit=dev
COPY --from=backend-build /app/backend/dist ./backend/dist
COPY --from=frontend-build /app/frontend/dist ./frontend/dist
COPY db ./db
WORKDIR /app/backend
EXPOSE 3000
# При старті застосовуємо міграції, потім запускаємо сервер
CMD ["sh", "-c", "node dist/scripts/migrate.js && node dist/index.js"]
