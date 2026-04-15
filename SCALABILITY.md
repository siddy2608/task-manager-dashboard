# Scalability notes

Some thoughts on what I'd do to scale this beyond a single node.

## Horizontal scaling

The API is stateless (JWT, no sessions), so it's safe to run multiple instances behind a load balancer. Nginx or an AWS ALB in front, PM2 cluster mode (`pm2 start server.js -i max`) to use all CPU cores on each box.

## Splitting into services

If things got large enough to justify it, reasonable seams:
- auth service (register/login, issues JWTs)
- tasks service (CRUD)
- notification service (email/push, behind a queue like RabbitMQ)
- gateway in front for routing + global rate-limit

Honestly for a single-entity app the monolith is fine — this is only worth doing when teams start stepping on each other.

## Caching

Redis in front of the tasks query is the obvious win, especially if we add read-heavy endpoints like dashboards:

```js
const cacheKey = `tasks:${userId}:${JSON.stringify(filters)}`;
const cached = await redis.get(cacheKey);
if (cached) return JSON.parse(cached);

const tasks = await Task.find(query);
await redis.setex(cacheKey, 300, JSON.stringify(tasks));
```

Invalidate on create/update/delete for that user.

## Database

Already have compound indexes on `{ user, status }` and `{ user, createdAt: -1 }` since those match the common query patterns. Further:
- replica set for read scaling
- bump Mongoose `maxPoolSize` if concurrency gets high
- shard on `user` if the collection gets huge

## Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --only=production
COPY backend/ .
COPY frontend/ ../frontend/
EXPOSE 5000
CMD ["node", "server.js"]
```

docker-compose with mongo + redis for local dev.

## Prod checklist

- HTTPS only
- real logger (winston / pino) instead of console.log
- monitoring (Prometheus/Grafana or Datadog), error tracking (Sentry)
- strong random JWT secret, rotate if leaked
- shorter access-token TTL + refresh tokens if this grew
