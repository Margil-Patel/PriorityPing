FROM node:20-alpine

# Install git since some dependencies (like baileys sub-deps) may be git repositories
RUN apk add --no-cache git

WORKDIR /app

# Install deps first (layer cache)
COPY package*.json ./
RUN npm install

# Copy source
COPY . .

# Persist auth_info outside the container via volume
RUN mkdir -p auth_info

EXPOSE 3001

CMD ["node", "src/index.js"]
