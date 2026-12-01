import { createHash } from "node:crypto";

import { Redis } from "@upstash/redis";

import { MAX_LIKES } from "./likes-max";

/**
 * Likes on blog posts: anonymous, no login, up to 16 from each visitor.
 *
 * Stored in Upstash Redis, connected through Vercel's Storage tab (it adds
 * KV_REST_API_URL and KV_REST_API_TOKEN). Two keys per post:
 * - `likes:<slug>`: the post's total;
 * - `likes:<slug>:<visitor>`: one visitor's own count.
 *
 * A visitor is a hash of their IP, the post and a secret, never the IP itself.
 * In development without those variables, an in-memory store stands in.
 */

export { MAX_LIKES };

export type Likes = { total: number; mine: number };

type Store = {
	get(key: string): Promise<number>;
	/** Several keys in one command (Upstash counts commands, so this halves a post view's cost). */
	getMany(...keys: string[]): Promise<number[]>;
	incrBy(key: string, by: number): Promise<number>;
};

const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

function redisStore(redis: Redis): Store {
	return {
		get: async (key) => Number((await redis.get<number>(key)) ?? 0),
		getMany: async (...keys) => (await redis.mget<(number | null)[]>(...keys)).map((n) => Number(n ?? 0)),
		incrBy: (key, by) => redis.incrby(key, by),
	};
}

function memoryStore(): Store {
	const counts = new Map<string, number>();
	return {
		get: async (key) => counts.get(key) ?? 0,
		getMany: async (...keys) => keys.map((key) => counts.get(key) ?? 0),
		incrBy: async (key, by) => {
			const next = (counts.get(key) ?? 0) + by;
			counts.set(key, next);
			return next;
		},
	};
}

// Kept on globalThis so the dev server's hot reloads don't forget the counts.
const cached = globalThis as unknown as { likesStore?: Store | null };
function store(): Store | null {
	if (cached.likesStore !== undefined) return cached.likesStore;
	if (url && token) cached.likesStore = redisStore(new Redis({ url, token }));
	else cached.likesStore = process.env.NODE_ENV === "development" ? memoryStore() : null;
	return cached.likesStore;
}

export const likesReady = () => store() !== null;

/** Who's asking, as a hash: the same visitor on the same post always gets the same one. */
export function visitorId(ip: string, slug: string) {
	return createHash("sha256")
		.update(`${ip}|${slug}|${token ?? "dev"}`)
		.digest("hex")
		.slice(0, 32);
}

export async function getLikes(slug: string, visitor: string): Promise<Likes> {
	const db = store();
	if (!db) return { total: 0, mine: 0 };
	const [total, mine] = await db.getMany(`likes:${slug}`, `likes:${slug}:${visitor}`);
	return { total, mine: Math.min(mine, MAX_LIKES) };
}

/** Adds up to `count` likes, never letting one visitor past MAX_LIKES. */
export async function addLikes(slug: string, visitor: string, count: number): Promise<Likes> {
	const db = store();
	if (!db) return { total: 0, mine: 0 };
	const mineKey = `likes:${slug}:${visitor}`;
	// Each increment is atomic, so two requests at once can't both slip past the cap:
	// whatever lands over it is taken back off, and only the rest reaches the total.
	// A request only ever takes back what it added itself; another request landing
	// at the same moment takes back its own share.
	const after = await db.incrBy(mineKey, count);
	const over = Math.min(count, Math.max(0, after - MAX_LIKES));
	if (over > 0) await db.incrBy(mineKey, -over);
	const accepted = Math.max(0, count - over);
	const total = accepted > 0 ? await db.incrBy(`likes:${slug}`, accepted) : await db.get(`likes:${slug}`);
	return { total, mine: Math.min(after, MAX_LIKES) };
}
