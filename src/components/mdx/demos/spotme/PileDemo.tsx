"use client";

import { useMemo, useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";

import { DemoFrame } from "../../DemoFrame";
import { Face, byId, people, seeded, type PersonId } from "./people";

type Photo = {
	id: number;
	who: PersonId[];
	/** Where it lies in the pile, as a share of the pile's width and height. */
	x: number;
	y: number;
	turn: number;
	tint: [string, string];
};

const tints: [string, string][] = [
	["#f6d9a8", "#e9a86a"],
	["#f3c4c4", "#d97b7b"],
	["#cfe3c0", "#8fb57a"],
	["#c9d7ef", "#7f9fd1"],
	["#efd7f0", "#c08ac4"],
	["#f7e7b4", "#d9b44a"],
];

/** A made-up album: 26 photos of one to three of the five relatives. */
function album(): Photo[] {
	const rand = seeded(7);
	const ids = people.map((p) => p.id);
	return Array.from({ length: 26 }, (_, i) => {
		const count = 1 + Math.floor(rand() * 3);
		const who = new Set<PersonId>();
		while (who.size < count) who.add(ids[Math.floor(rand() * ids.length)]);
		return {
			id: i,
			who: [...who],
			x: 0.04 + rand() * 0.72,
			y: 0.05 + rand() * 0.62,
			turn: (rand() - 0.5) * 34,
			tint: tints[Math.floor(rand() * tints.length)],
		};
	});
}

function Card({ photo }: { photo: Photo }) {
	return (
		<div
			className="flex h-full w-full items-end justify-center gap-0.5 rounded-[3px] border-[3px] border-white pb-1 shadow-[0_6px_14px_-6px_rgb(0_0_0/0.55)]"
			style={{ background: `linear-gradient(160deg, ${photo.tint[0]}, ${photo.tint[1]})` }}
		>
			{photo.who.map((id) => (
				<Face key={id} person={byId[id]} size={photo.who.length > 2 ? 20 : 24} />
			))}
		</div>
	);
}

/**
 * The guest page in miniature: a messy pile of photos and a row of faces. Tap
 * a face and that person's photos fly out of the pile into a grid.
 */
export function PileDemo() {
	const photos = useMemo(album, []);
	const [picked, setPicked] = useState<PersonId[]>([]);
	const [mode, setMode] = useState<"any" | "all">("any");
	const still = useReducedMotion();

	const matches = (p: Photo) =>
		picked.length > 0 && (mode === "all" ? picked.every((id) => p.who.includes(id)) : picked.some((id) => p.who.includes(id)));
	const out = photos.filter(matches);
	const pile = photos.filter((p) => !matches(p));

	const toggle = (id: PersonId) =>
		setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));

	const fly = still ? { duration: 0 } : { type: "spring" as const, stiffness: 260, damping: 26, mass: 0.8 };
	const names = picked.map((id) => byId[id].name).join(mode === "all" ? " & " : " + ");

	return (
		<DemoFrame tag="Try it" title="Tap a face" description="A made-up album of 26 photos. Tap someone, then tap more people.">
			<div className="space-y-4 p-4">
				<div className="flex flex-wrap items-center gap-2">
					{people.map((p) => {
						const on = picked.includes(p.id);
						return (
							<motion.button
								key={p.id}
								type="button"
								onClick={() => toggle(p.id)}
								whileTap={still ? undefined : { scale: 0.9 }}
								aria-pressed={on}
								className={`flex flex-col items-center gap-1 rounded-full p-1 font-mono text-[11px] uppercase tracking-wider transition-colors ${
									on ? "text-foreground" : "text-muted-foreground hover:text-foreground"
								}`}
							>
								<span
									className={`block rounded-full ring-offset-2 ring-offset-background transition-shadow ${
										on ? "ring-[3px] ring-[var(--lime,var(--primary))]" : "ring-1 ring-border"
									}`}
								>
									<Face person={p} size={44} />
								</span>
								{p.name}
							</motion.button>
						);
					})}
					{picked.length > 1 && (
						<div className="ml-auto flex overflow-hidden rounded-full border border-foreground font-mono text-[11px] uppercase tracking-wider">
							{(["any", "all"] as const).map((m) => (
								<button
									key={m}
									type="button"
									onClick={() => setMode(m)}
									className={`px-3 py-1.5 ${mode === m ? "bg-foreground text-background" : "text-muted-foreground"}`}
								>
									{m === "any" ? "Any of us" : "All together"}
								</button>
							))}
						</div>
					)}
				</div>

				<LayoutGroup>
					<div className="relative h-56 overflow-hidden rounded-md bg-muted/40 sm:h-64" aria-label="The pile">
						{pile.map((p) => (
							<motion.div
								key={p.id}
								layoutId={`photo-${p.id}`}
								transition={fly}
								className="absolute h-[58px] w-[78px]"
								style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
								initial={false}
								animate={{ opacity: picked.length ? 0.45 : 1, rotate: p.turn }}
							>
								<Card photo={p} />
							</motion.div>
						))}
						{pile.length === 0 && (
							<p className="absolute inset-0 grid place-items-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
								Every photo is out
							</p>
						)}
					</div>

					<div>
						<p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
							{picked.length === 0
								? "Your photos land here"
								: `${out.length} photo${out.length === 1 ? "" : "s"} · ${names}`}
						</p>
						<div className="grid min-h-[58px] grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-2">
							{out.map((p) => (
								<motion.div
									key={p.id}
									layoutId={`photo-${p.id}`}
									transition={fly}
									className="h-[58px]"
									initial={false}
									animate={{ rotate: 0 }}
								>
									<Card photo={p} />
								</motion.div>
							))}
						</div>
					</div>
				</LayoutGroup>
			</div>
		</DemoFrame>
	);
}
