# Debian (glibc) — @tailwindcss/oxide native binding fails on Alpine musl
FROM oven/bun:1.1.33-debian AS build
WORKDIR /app
ARG VITE_API_URL=http://localhost:3001
ENV VITE_API_URL=$VITE_API_URL
COPY package.json bun.lockb tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY packages/ui/package.json packages/ui/
COPY packages/api-types/package.json packages/api-types/
RUN bun install --frozen-lockfile || bun install
COPY packages ./packages
COPY apps/web ./apps/web
WORKDIR /app/apps/web
RUN bun run build

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
