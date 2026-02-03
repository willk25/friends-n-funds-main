import { Redis } from "@upstash/redis";
import { APP_NAME } from "./constants";

// In-memory fallback storage
const localStore = new Map<string, any>();

// Use Redis if KV env vars are present, otherwise use in-memory
const useRedis = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN;
const redis = useRedis ? new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
}) : null;

function getUserNotificationDetailsKey(userId: string): string {
  return `${APP_NAME}:user:${userId}`;
}

export async function getUserNotificationDetails(
  userId: string
): Promise<any | null> {
  const key = getUserNotificationDetailsKey(userId);
  if (redis) {
    return await redis.get(key);
  }
  return localStore.get(key) || null;
}

export async function setUserNotificationDetails(
  userId: string,
  notificationDetails: any
): Promise<void> {
  const key = getUserNotificationDetailsKey(userId);
  if (redis) {
    await redis.set(key, notificationDetails);
  } else {
    localStore.set(key, notificationDetails);
  }
}

export async function deleteUserNotificationDetails(
  userId: string
): Promise<void> {
  const key = getUserNotificationDetailsKey(userId);
  if (redis) {
    await redis.del(key);
  } else {
    localStore.delete(key);
  }
}
