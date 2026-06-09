# --- build aşaması: tüm workspace'i kur, client'ı derle ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci
COPY . .
RUN npm run build   # client/dist üretir (Express bunu serve eder)

# --- runtime aşaması: yalnız prod bağımlılıkları + derlenmiş çıktı ---
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
# App varsayılanı yerelde 3003; container her zaman 3000 dinlesin (EXPOSE 3000 ile uyumlu).
ENV PORT=3000
COPY package*.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci --omit=dev
# Kaynak + derlenmiş client/dist'i build aşamasından al
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
COPY --from=build /app/client/dist ./client/dist
USER node
EXPOSE 3000
CMD ["npm", "--workspace", "server", "run", "start"]
