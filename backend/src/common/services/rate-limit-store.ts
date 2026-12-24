 import {
  memoryStore,
  type HitLimitStore,
  type StoreResult,
} from "@joint-ops/hitlimit-bun";
import { redisStore } from "@joint-ops/hitlimit-bun/stores/redis";
import { isIP } from "node:net";
import { env } from "@/config/env";

function localStore(): HitLimitStore {
  const store = memoryStore();
  const hit = store.hit.bind(store);
  // The synchronous store reuses its result object, which the Hono adapter awaits.
  store.hit = (key, window, limit) => {
    const result = hit(key, window, limit);
    return result instanceof Promise ? result : { ...result };
  };
  return store;
}

function productionStore(): HitLimitStore {
  const host =
    isIP(env.REDIS_HOST) === 6 ? `[${env.REDIS_HOST}]` : env.REDIS_HOST;
  const url = new URL(`redis://${host}:${env.REDIS_PORT}`);
  url.password = encodeURIComponent(env.REDIS_PASSWORD);
  const store = redisStore({
    url: url.href,
    keyPrefix: "assetflow:rate-limit:",
  });

  return {
    async hit(key, window, limit) {
      // Bound request latency while the package's Redis client reconnects.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const deadline = new Promise<StoreResult>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Rate limit store timed out")),
          750,
        );
      });
      try {
        return await Promise.race([store.hit(key, window, limit), deadline]);
      } finally {
        clearTimeout(timer);
      }
    },
    reset: (key) => store.reset(key),
  };
}

export const rateLimitStore =
  env.NODE_ENV === "production" ? productionStore() : localStore();
