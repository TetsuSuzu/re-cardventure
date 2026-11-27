FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# Run as non-root (the standard node user of the node image)
USER node

EXPOSE 3001
CMD ["node", "index.js"]
