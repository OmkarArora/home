import { NextResponse, type NextRequest } from "next/server";

import { addLikes, getLikes, likesReady, MAX_LIKES, visitorId } from "@/lib/likes";
import { getBlogPosts } from "@/lib/posts";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

const noStore = { "Cache-Control": "no-store" };

// Posts only change with a deploy, so read the list once per server instance.
let slugs: Promise<Set<string>> | undefined;
async function known(slug: string) {
	slugs ??= getBlogPosts().then((posts) => new Set(posts.map((post) => post.slug)));
	return (await slugs).has(slug);
}

function ip(request: NextRequest) {
	return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

export async function GET(request: NextRequest, { params }: Context) {
	const { slug } = await params;
	if (!(await known(slug))) return NextResponse.json({ error: "No such post" }, { status: 404 });
	if (!likesReady()) return NextResponse.json({ error: "Likes aren't set up" }, { status: 503 });
	return NextResponse.json(await getLikes(slug, visitorId(ip(request), slug)), { headers: noStore });
}

export async function POST(request: NextRequest, { params }: Context) {
	const { slug } = await params;
	if (!(await known(slug))) return NextResponse.json({ error: "No such post" }, { status: 404 });
	if (!likesReady()) return NextResponse.json({ error: "Likes aren't set up" }, { status: 503 });

	const body = (await request.json().catch(() => null)) as { count?: unknown } | null;
	const count = Math.floor(Number(body?.count));
	if (!Number.isFinite(count) || count < 1) return NextResponse.json({ error: "Bad count" }, { status: 400 });

	const likes = await addLikes(slug, visitorId(ip(request), slug), Math.min(count, MAX_LIKES));
	return NextResponse.json(likes, { headers: noStore });
}
