FROM oven/bun:1.5-slim AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY tsconfig.json ./
COPY shared shared
COPY client client
COPY server server
COPY tools/build.ts tools/build.ts
COPY public public
RUN bun tools/build.ts && bun build --compile --aot --outfile=orbita ./server/index.ts

FROM oven/bun:1.5-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 TRUST_PROXY=1 DATA_DIR=/data
COPY --from=build /app/orbita ./orbita
COPY --from=build /app/dist ./dist
RUN mkdir -p /data && chown bun:bun /data
USER bun
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s CMD ["bun", "-e", "const r = await fetch('http://127.0.0.1:3000/health'); process.exit(r.ok ? 0 : 1)"]
ENTRYPOINT []
CMD ["./orbita"]
