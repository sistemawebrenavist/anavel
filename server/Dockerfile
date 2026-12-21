FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache openssl wget

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src

RUN npm run build

ENV NODE_ENV=production
ENV PORT=3004

EXPOSE 3004

CMD ["sh", "-c", "npx prisma db push --skip-generate && node dist/index.js"]
