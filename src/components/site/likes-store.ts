"use client";

import { useEffect, useSyncExternalStore } from "react";

import { MAX_LIKES } from "@/lib/likes-max";

/**
 * The like counts for each post. Clicks show at once and are sent in one
 * batch a moment later; if sending fails, the count goes back to what the
 * server last said.
 */

type Likes = { total: number; mine: number };
/** "off": the API isn't set up here (no database yet), so the heart stays hidden. */
export type LikesView = { status: "loading" | "ready" | "off"; total: number; mine: number };

type Entry = {
	server: Likes | null;
	status: LikesView["status"];
	pending: number;
	sending: boolean;
	timer?: ReturnType<typeof setTimeout>;
	view: LikesView;
	listeners: Set<() => void>;
	loading: boolean;
	/** Bumped each time a save comes back, so a slower load can't overwrite newer numbers. */
	saves: number;
};

const entries = new Map<string, Entry>();
const loadingView: LikesView = { status: "loading", total: 0, mine: 0 };

function entry(slug: string) {
	let found = entries.get(slug);
	if (!found) {
		found = { server: null, status: "loading", pending: 0, sending: false, view: loadingView, listeners: new Set(), loading: false, saves: 0 };
		entries.set(slug, found);
	}
	return found;
}

function publish(e: Entry) {
	const total = (e.server?.total ?? 0) + e.pending;
	const mine = Math.min(MAX_LIKES, (e.server?.mine ?? 0) + e.pending);
	e.view = { status: e.status, total, mine };
	e.listeners.forEach((listener) => listener());
}

/**
 * Fresh numbers each time a post's heart appears, so coming back to a post
 * shows other people's likes too, and a failed load gets another try. Skipped
 * while this visitor's own likes are still on their way.
 */
async function load(slug: string, e: Entry) {
	if (e.loading || e.sending || e.pending > 0) return;
	e.loading = true;
	const saves = e.saves;
	try {
		const response = await fetch(`/api/likes/${slug}`, { cache: "no-store" });
		if (!response.ok) throw new Error(String(response.status));
		const likes = (await response.json()) as Likes;
		if (e.saves === saves) e.server = likes;
		e.status = "ready";
	} catch {
		// Keep showing what we had; hide the heart only if it never loaded.
		if (!e.server) e.status = "off";
	}
	e.loading = false;
	publish(e);
}

async function send(slug: string, e: Entry) {
	if (e.sending || e.pending === 0) return;
	const count = e.pending;
	e.sending = true;
	try {
		const response = await fetch(`/api/likes/${slug}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ count }),
			// Lets the request finish even if the page is closing.
			keepalive: true,
		});
		if (!response.ok) throw new Error(String(response.status));
		e.server = (await response.json()) as Likes;
		e.saves++;
	} catch {
		// Not saved: drop these clicks and show what the server last said.
	}
	e.pending -= count;
	e.sending = false;
	publish(e);
	if (e.pending > 0) void send(slug, e);
}

// Leaving the page: send any likes still waiting out their 0.4 s, instead of losing them.
if (typeof window !== "undefined") {
	window.addEventListener("pagehide", () => {
		for (const [slug, e] of entries) {
			if (e.pending === 0) continue;
			clearTimeout(e.timer);
			void send(slug, e);
		}
	});
}

/** One more like from this visitor. Returns the visitor's new count, or null if the heart is already full. */
export function like(slug: string): number | null {
	const e = entry(slug);
	if (e.status !== "ready" || e.view.mine >= MAX_LIKES) return null;
	e.pending++;
	publish(e);
	clearTimeout(e.timer);
	e.timer = setTimeout(() => void send(slug, e), 400);
	return e.view.mine;
}

export function useLikes(slug: string): LikesView {
	const e = entry(slug);
	useEffect(() => void load(slug, e), [slug, e]);
	return useSyncExternalStore(
		(listener) => {
			e.listeners.add(listener);
			return () => e.listeners.delete(listener);
		},
		() => e.view,
		() => loadingView,
	);
}
