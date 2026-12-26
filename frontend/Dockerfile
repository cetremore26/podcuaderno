# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12.18.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
# Contact email shown on the privacy policy page; empty until it is published.
ARG VITE_PRIVACY_CONTACT_EMAIL=""
# Voice engine: empty for the real voice; "synthetic" builds the fast test voice used by the E2E tests.
ARG VITE_VOICE_ENGINE=""
RUN pnpm build

# Runs as the unprivileged "nginx" user (uid 101), so it listens on 8080 instead of 80.
FROM nginxinc/nginx-unprivileged:1.31-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
