FROM node:22-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY index.html tsconfig.json vite.config.ts ./
COPY public/ public/
COPY src/ src/
RUN npm run build && npm prune --omit=dev --offline --no-audit --no-fund

FROM nginx:alpine
RUN apk add --no-cache nodejs bash su-exec
WORKDIR /app
ENV NODE_ENV=production
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /build/node_modules/ node_modules/
COPY --from=build /build/dist-ssr/ dist-ssr/
COPY --from=build /build/dist/ dist/
COPY package.json server.mjs start.sh ./
EXPOSE 80
CMD ["bash", "start.sh"]
