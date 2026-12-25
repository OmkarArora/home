"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { DemoFrame } from "../../DemoFrame";
import { Face, byId, seeded, type PersonId } from "./people";

const W = 360;
const H = 230;
/** How close a face must be to a pile's middle to join it. */
const R = 40;
const SIZE = 22;
const colors = ["#c6f03a", "#7dd3fc", "#f9a8d4", "#fcd34d", "#a78bfa", "#fb923c"];

/**
 * Where each relative's faces land, on a made-up map where nearby means
 * alike. Dad and Uncle sit close together; so do Mom and Aunt, a bit less.
 */
const centres: Record<PersonId, [number, number]> = {
	me: [70, 70],
	mom: [262, 62],
	aunt: [316, 140],
	dad: [162, 156],
	uncle: [194, 166],
};

type Dot = { i: number; person: PersonId; x: number; y: number; clarity: number };

function faces(): Dot[] {
	const rand = seeded(3);
	const counts: Record<PersonId, number> = { me: 6, mom: 5, aunt: 5, dad: 6, uncle: 6 };
	const out: Omit<Dot, "i">[] = [];
	for (const person of Object.keys(counts) as PersonId[]) {
		for (let k = 0; k < counts[person]; k++) {
			const a = rand() * Math.PI * 2;
			const d = Math.sqrt(rand()) * 13;
			out.push({ person, x: centres[person][0] + Math.cos(a) * d, y: centres[person][1] + Math.sin(a) * d, clarity: rand() });
		}
	}
	// Clearest first, as spotme places them.
	return out.sort((a, b) => b.clarity - a.clarity).map((d, i) => ({ ...d, i }));
}

type Pile = { id: number; x: number; y: number; members: number[] };

/** The first `n` faces, each joining the nearest pile in reach or starting one. */
function cluster(dots: Dot[], n: number): Pile[] {
	const piles: Pile[] = [];
	for (const d of dots.slice(0, n)) {
		let best: Pile | undefined;
		let bestDist = Infinity;
		for (const p of piles) {
			const dist = Math.hypot(p.x - d.x, p.y - d.y);
			if (dist < bestDist) [best, bestDist] = [p, dist];
		}
		if (best && bestDist < R) {
			const m = best.members.length;
			best.x = (best.x * m + d.x) / (m + 1);
			best.y = (best.y * m + d.y) / (m + 1);
			best.members.push(d.i);
		} else piles.push({ id: piles.length, x: d.x, y: d.y, members: [d.i] });
	}
	return piles;
}

/** Two-means, seeded with one face of each person. */
function split(dots: Dot[], members: number[], seeds: [number, number]): [number[], number[]] {
	let a = { x: dots[seeds[0]].x, y: dots[seeds[0]].y };
	let b = { x: dots[seeds[1]].x, y: dots[seeds[1]].y };
	let sides: [number[], number[]] = [[], []];
	for (let round = 0; round < 8; round++) {
		sides = [[], []];
		for (const i of members) {
			const d = dots[i];
			const side = i === seeds[0] ? 0 : i === seeds[1] ? 1 : Math.hypot(d.x - a.x, d.y - a.y) <= Math.hypot(d.x - b.x, d.y - b.y) ? 0 : 1;
			sides[side].push(i);
		}
		const mean = (ids: number[]) => ({
			x: ids.reduce((s, i) => s + dots[i].x, 0) / ids.length,
			y: ids.reduce((s, i) => s + dots[i].y, 0) / ids.length,
		});
		a = mean(sides[0]);
		b = mean(sides[1]);
	}
	return sides;
}

/**
 * Faces arrive one at a time, clearest first, and join the nearest pile in
 * reach. Dad and Uncle are close enough to share one; then split them.
 */
export function PilesDemo() {
	const dots = useMemo(faces, []);
	const still = useReducedMotion();
	const [shown, setShown] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [seeds, setSeeds] = useState<number[]>([]);
	const [sides, setSides] = useState<[number[], number[]]>();

	useEffect(() => {
		if (!playing) return;
		if (still) {
			setShown(dots.length);
			setPlaying(false);
			return;
		}
		if (shown >= dots.length) {
			setPlaying(false);
			return;
		}
		const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 150 : 170);
		return () => clearTimeout(t);
	}, [playing, shown, dots.length, still]);

	const piles = cluster(dots, shown);
	const done = shown === dots.length;
	const mixed = done ? piles.find((p) => new Set(p.members.map((i) => dots[i].person)).size > 1) : undefined;
	const picking = !!mixed && !sides;

	// Which pile (and so which colour) each face is in, after any split.
	const colourOf = new Map<number, string>();
	piles.forEach((p, k) => p.members.forEach((i) => colourOf.set(i, colors[k % colors.length])));
	if (sides && mixed) sides[1].forEach((i) => colourOf.set(i, colors[(piles.length) % colors.length]));

	// After a split, the two halves step apart so they read as two piles.
	const nudge = new Map<number, { x: number; y: number }>();
	if (sides) {
		const mid = sides.map((ids) => ({
			x: ids.reduce((sum, i) => sum + dots[i].x, 0) / ids.length,
			y: ids.reduce((sum, i) => sum + dots[i].y, 0) / ids.length,
		}));
		const len = Math.hypot(mid[1].x - mid[0].x, mid[1].y - mid[0].y) || 1;
		const ux = (mid[1].x - mid[0].x) / len;
		const uy = (mid[1].y - mid[0].y) / len;
		const push = 30;
		sides[0].forEach((i) => nudge.set(i, { x: -ux * push, y: -uy * push }));
		sides[1].forEach((i) => nudge.set(i, { x: ux * push, y: uy * push }));
	}
	const at = (i: number) => ({ x: dots[i].x + (nudge.get(i)?.x ?? 0), y: dots[i].y + (nudge.get(i)?.y ?? 0) });

	const shownPiles: { key: string; x: number; y: number; colour: string; count: number }[] = piles.flatMap((p, k) => {
		if (sides && mixed && p.id === mixed.id) {
			return sides.map((ids, s) => ({
				key: `${p.id}-${s}`,
				x: ids.reduce((sum, i) => sum + at(i).x, 0) / ids.length,
				y: ids.reduce((sum, i) => sum + at(i).y, 0) / ids.length,
				colour: s === 0 ? colors[k % colors.length] : colors[piles.length % colors.length],
				count: ids.length,
			}));
		}
		return [{ key: String(p.id), x: p.x, y: p.y, colour: colors[k % colors.length], count: p.members.length }];
	});

	const tap = (i: number) => {
		if (!picking || !mixed?.members.includes(i) || seeds.includes(i)) return;
		const next = [...seeds, i];
		setSeeds(next);
		if (next.length === 2) setSides(split(dots, mixed.members, [next[0], next[1]]));
	};
	const pickForMe = () => {
		if (!mixed) return;
		const dad = mixed.members.find((i) => dots[i].person === "dad")!;
		const uncle = mixed.members.find((i) => dots[i].person === "uncle")!;
		setSeeds([dad, uncle]);
		setSides(split(dots, mixed.members, [dad, uncle]));
	};
	const replay = () => {
		setSeeds([]);
		setSides(undefined);
		setShown(0);
		setPlaying(true);
	};
	// Faces on the side of the other person's seed.
	const wrong = sides ? sides.flatMap((ids, s) => ids.filter((i) => dots[i].person !== dots[seeds[s]].person)).length : 0;

	return (
		<DemoFrame tag="Watch" title="Faces become piles" description="28 faces of five people. Each joins the closest pile in reach, or starts a new one.">
			<div className="space-y-3 p-4">
				<svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto w-full max-w-xl rounded-md bg-muted/40" role="img" aria-label={`${shownPiles.length} piles from ${shown} faces`}>
					<AnimatePresence>
						{shownPiles.map((p) => (
							<motion.g key={p.key} initial={still ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, x: p.x, y: p.y }} exit={{ opacity: 0, scale: 0.4 }} transition={still ? { duration: 0 } : { type: "spring", stiffness: 160, damping: 18 }}>
								<circle r={R} fill={p.colour} fillOpacity={0.12} stroke={p.colour} strokeWidth={1.5} strokeDasharray="4 4" />
								<text y={-R - 5} textAnchor="middle" className="fill-muted-foreground font-mono text-[9px] uppercase">
									{p.count} {p.count === 1 ? "face" : "faces"}
								</text>
							</motion.g>
						))}
					</AnimatePresence>
					{dots.slice(0, shown).map((d) => {
						const chosen = seeds.includes(d.i);
						const canTap = picking && mixed?.members.includes(d.i);
						return (
							<motion.g
								key={d.i}
								initial={still ? false : { x: d.x - SIZE / 2, y: -SIZE, opacity: 0 }}
								animate={{ x: at(d.i).x - SIZE / 2, y: at(d.i).y - SIZE / 2, opacity: 1 }}
								transition={still ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 16 }}
								onClick={() => tap(d.i)}
								style={{ cursor: canTap ? "pointer" : "default" }}
							>
								<circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 + 2.5} fill={colourOf.get(d.i)} stroke={chosen ? "var(--foreground)" : "none"} strokeWidth={2} />
								<Face person={byId[d.person]} size={SIZE} />
								{canTap && <circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE} fill="transparent" />}
							</motion.g>
						);
					})}
				</svg>

				<div className="flex min-h-9 flex-wrap items-center gap-3 text-sm">
					{shown === 0 && !playing && (
						<button type="button" onClick={replay} className="bg-foreground px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-background">
							Play ▶
						</button>
					)}
					{playing && <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Placing face {shown} of {dots.length}…</span>}
					{picking && (
						<>
							<span className="text-foreground">
								<b>Dad and Uncle share a pile.</b> {seeds.length === 0 ? "Tap one face of each." : "Now tap the other one."}
							</span>
							<button type="button" onClick={pickForMe} className="font-mono text-xs uppercase tracking-wider text-muted-foreground underline underline-offset-4">
								Pick for me
							</button>
						</>
					)}
					{sides && (
						<span className="text-foreground">
							Split. {wrong === 0 ? "Every face landed on the right side." : `${wrong} face${wrong === 1 ? "" : "s"} on the wrong side: in spotme you'd tap ${wrong === 1 ? "it" : "them"} across.`}
						</span>
					)}
					{(done || sides) && !playing && (
						<button type="button" onClick={replay} className="ml-auto font-mono text-xs uppercase tracking-wider text-muted-foreground underline underline-offset-4">
							Replay
						</button>
					)}
				</div>
			</div>
		</DemoFrame>
	);
}
