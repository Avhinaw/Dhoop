FROM node:20-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY api/package.json ./api/package.json
COPY packages/codegen/package.json ./packages/codegen/package.json
COPY packages/schema/package.json ./packages/schema/package.json
RUN pnpm install --frozen-lockfile --filter dhoop-api...
COPY api ./api
COPY packages ./packages
RUN pnpm --filter dhoop-api build

FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY api/package.json ./api/package.json
COPY packages/codegen/package.json ./packages/codegen/package.json
COPY packages/schema/package.json ./packages/schema/package.json
RUN pnpm install --prod --frozen-lockfile --filter dhoop-api
COPY --from=build /workspace/api/dist ./api/dist
WORKDIR /workspace/api
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
