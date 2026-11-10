FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# 非 root で実行する（node イメージ標準の node ユーザー）
USER node

EXPOSE 3001
CMD ["node", "index.js"]
