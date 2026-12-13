FROM node:20-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 build-essential \
    && ln -s /usr/bin/python3 /usr/local/bin/python \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY backend/package*.json ./backend/
RUN npm ci --prefix backend --omit=dev

COPY . .
RUN chmod +x start.sh

ENV PORT=3000 \
    AI_SERVICE_HOST=127.0.0.1 \
    AI_SERVICE_PORT=5000 \
    AI_SERVICE_URL=http://127.0.0.1:5000

EXPOSE 3000

CMD ["./start.sh"]
