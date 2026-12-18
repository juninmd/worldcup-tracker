FROM oven/bun:1.4.4-alpine

WORKDIR /app

# Install deps first for better layer caching; fail when the lockfile is out of sync.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY . .

# executa app sem privilegio (DS-0002); data/ precisa ser gravavel pelo app
RUN addgroup -g 10001 app && adduser -u 10001 -D -G app -s /bin/sh app \
    && mkdir -p /app/data && chown app:app /app/data

ENV NODE_ENV=production
ENV TZ=America/Sao_Paulo

# Long-running live tracker (minute-by-minute). Override CMD for menu/scorers jobs.
CMD ["bun", "run", "src/cli.ts", "track"]
USER app
