import Redis, { type RedisOptions } from "ioredis";
import { env } from "@/config/env";

export const redisOptions: RedisOptions = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null, // Required by BullMQ
  enableReadyCheck: false,
};

class RedisService {
  private client: Redis | null = null;

  public getClient(): Redis {
    if (!this.client) {
      this.client = new Redis(redisOptions);

      this.client.on("connect", () => {
        console.log(
          `⚡ Connected to Redis at ${env.REDIS_HOST}:${env.REDIS_PORT}`,
        );
      });

      this.client.on("error", (err) => {
        console.error("❌ Redis connection error:", err.message);
      });
    }
    return this.client;
  }

  public async get(key: string): Promise<string | null> {
    try {
      return await this.getClient().get(key);
    } catch (err: any) {
      console.error(`Redis GET error for key [${key}]:`, err.message);
      return null;
    }
  }

  public async set(
    key: string,
    value: string,
    ttlSeconds?: number,
  ): Promise<boolean> {
    try {
      if (ttlSeconds) {
        await this.getClient().set(key, value, "EX", ttlSeconds);
      } else {
        await this.getClient().set(key, value);
      }
      return true;
    } catch (err: any) {
      console.error(`Redis SET error for key [${key}]:`, err.message);
      return false;
    }
  }

  public async del(key: string): Promise<boolean> {
    try {
      await this.getClient().del(key);
      return true;
    } catch (err: any) {
      console.error(`Redis DEL error for key [${key}]:`, err.message);
      return false;
    }
  }

  public async exists(key: string): Promise<boolean> {
    try {
      const res = await this.getClient().exists(key);
      return res === 1;
    } catch (err: any) {
      console.error(`Redis EXISTS error for key [${key}]:`, err.message);
      return false;
    }
  }
}

export const redisService = new RedisService();
export const redis = redisService.getClient();
