import { createHash } from "node:crypto";

import { Redis } from "@upstash/redis";

import { MAX_LIKES } from "./likes-max";

/**
 * Likes on blog posts: anonymous, no login, up to 16 from each visitor.
 *
 * Stored in Upstash Redis, connected through Vercel's Storage tab (it adds
 * KV_REST_API_URL and KV_REST_API_TOKEN). Two keys per post:
 * - `likes:{<slug>}`: the post's total;
 * - `likes:{<slug>}:<visitor>`: one visitor's own count.
 * The braces are a Redis "hash tag": both keys are placed by the slug alone,
 * so they always sit together and the multi-key MGET and script keep working
 * even on a clustered Redis.
 *
 * A visitor is a hash of their IP, the post and a secret, never the IP itself.
 * In development without those variables, an in-memory store stands in.
 */

export { MAX_LIKES };

export type Likes = { total: number; mine: number };

type Store = {
	/** Reads one or more counts in a single MGET. At least one key: Redis rejects an empty MGET. */
	getMany(first: string, ...rest: string[]): Promise<number[]>;
	/**
	 * Adds up to `count` to a visitor's key without passing `max`, adds the same
	 * amount to the total, and returns both: one atomic step, one command.
	 */
	addCapped(mineKey: string, totalKey: string, count: number, max: number): Promise<Likes>;
};

const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

/** A stored count as a whole number; anything else (missing, hand-edited, not a number) reads as 0. */
function asCount(value: unknown) {
	const n = Number(value);
	return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * The capped add, as a Lua script. Redis runs a script start to finish with
 * nothing in between, so two saves from one visitor landing together can't
 * both slip past the cap.
 * KEYS: mine, total. ARGV: count, max. Returns { mine, total }.
 */
const addCappedLua = `
local mine = tonumber(redis.call("GET", KEYS[1])) or 0
local add = math.min(tonumber(ARGV[1]), tonumber(ARGV[2]) - mine)
local total
if add > 0 then
	mine = redis.call("INCRBY", KEYS[1], add)
	total = redis.call("INCRBY", KEYS[2], add)
else
	total = tonumber(redis.call("GET", KEYS[2])) or 0
end
return { mine, total }
`;

function redisStore(redis: Redis): Store {
	const addCapped = redis.createScript<[number, number]>(addCappedLua);
	return {
		getMany: async (...keys) => (await redis.mget<unknown[]>(...keys)).map(asCount),
		// `eval`, not `exec`: exec tries a cached copy first and costs two commands when it misses.
		addCapped: async (mineKey, totalKey, count, max) => {
			const [mine, total] = await addCapped.eval([mineKey, totalKey], [String(count), String(max)]);
			return { mine: asCount(mine), total: asCount(total) };
		},
	};
}

function memoryStore(): Store {
	const counts = new Map<string, number>();
	return {
		getMany: async (...keys) => keys.map((key) => asCount(counts.get(key))),
		addCapped: async (mineKey, totalKey, count, max) => {
			const before = asCount(counts.get(mineKey));
			const add = Math.min(count, max - before);
			if (add > 0) {
				counts.set(mineKey, before + add);
				counts.set(totalKey, asCount(counts.get(totalKey)) + add);
			}
			return { mine: asCount(counts.get(mineKey)), total: asCount(counts.get(totalKey)) };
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

const totalKey = (slug: string) => `likes:{${slug}}`;
const mineKey = (slug: string, visitor: string) => `likes:{${slug}}:${visitor}`;

export async function getLikes(slug: string, visitor: string): Promise<Likes> {
	const db = store();
	if (!db) return { total: 0, mine: 0 };
	const [total, mine] = await db.getMany(totalKey(slug), mineKey(slug, visitor));
	return { total, mine: Math.min(mine, MAX_LIKES) };
}

/** Adds up to `count` likes, never letting one visitor past MAX_LIKES. */
export async function addLikes(slug: string, visitor: string, count: number): Promise<Likes> {
	const db = store();
	if (!db) return { total: 0, mine: 0 };
	const likes = await db.addCapped(mineKey(slug, visitor), totalKey(slug), count, MAX_LIKES);
	return { total: likes.total, mine: Math.min(likes.mine, MAX_LIKES) };
}
