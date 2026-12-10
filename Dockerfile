# Stage 1: Build the application
FROM node:22-slim AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies (including devDependencies)
RUN npm ci

# Copy the rest of the application files
COPY . .

# Build the frontend (Vite to dist) and verify TypeScript types
RUN npm run build

# Stage 2: Run the application
FROM node:22-slim AS runner

WORKDIR /app

# Install ffmpeg for audio processing and duration probing
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

# Set Node environment to production
ENV NODE_ENV=production
ENV PORT=3000

# Copy package files
COPY package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev

# Copy the compiled frontend and runtime server entry files
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json

# Create uploads directory with appropriate permissions
RUN mkdir -p uploads/telegram uploads/chunks && chmod -R 777 uploads

# Expose port 3000
EXPOSE 3000

# Command to start the application
CMD ["npm", "start"]
