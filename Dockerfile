# Stage 1: Build
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci --legacy-peer-deps

COPY . .

# Injected at docker build time by CI/CD
ARG VITE_API_URL
ARG VITE_OHIF_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_OHIF_URL=$VITE_OHIF_URL

RUN npx vite build

# Stage 2: Serve with Nginx on port 8080 (Cloud Run default)
FROM nginx:1.27-alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
