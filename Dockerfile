FROM node:20-alpine AS builder

WORKDIR /app

# Instala ferramentas necessárias pro Prisma no Alpine
RUN apk add --no-cache openssl

COPY package*.json ./
COPY prisma ./prisma/

# Instala todas as dependências (inclusive de Dev pra rodar o build)
RUN npm install

COPY . .

# Generate do prisma client
RUN npx prisma generate

# Roda o Build do NestJS
RUN npm run build


# --- Etapa de Produção ---
FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache openssl

COPY package*.json ./
COPY prisma ./prisma/

# Instala APENAS dependências finais
RUN npm install --only=production

# Copia os compilados do motor lá do builder e do prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/dist ./dist

# Roda migrations e dá start no Nest
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start:prod"]

EXPOSE 3000
