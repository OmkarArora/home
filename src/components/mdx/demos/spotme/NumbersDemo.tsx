"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

import { DemoFrame } from "../../DemoFrame";
import { Face, byId, seeded, type PersonId } from "./people";

/** Shown: 48 of the 512 numbers. Made up, but shaped like the real thing. */
const DIMS = 48;

type Shot = { key: string; person: PersonId; label: string };

const shots: Shot[] = [
	{ key: "dad-1", person: "dad", label: "Dad" },
	{ key: "dad-2", person: "dad", label: "Dad, another photo" },
	{ key: "uncle", person: "uncle", label: "Uncle" },
	{ key: "mom", person: "mom", label: "Mom" },
	{ key: "aunt", person: "aunt", label: "Aunt" },
	{ key: "me", person: "me", label: "Me" },
];

function noise(seed: number, scale: number) {
	const rand = seeded(seed);
	return Array.from({ length: DIMS }, () => (rand() * 2 - 1) * scale);
}

/**
 * Look-alikes share most of their numbers; two photos of one person share
 * almost all of them. That's all the model has to go on.
 */
function vectors() {
	const family = { brothers: noise(11, 1), sisters: noise(12, 1), me: noise(13, 1) };
	const own: Record<PersonId, number[]> = {
		dad: noise(21, 0.75),
		uncle: noise(22, 0.75),
		mom: noise(23, 0.75),
		aunt: noise(24, 0.75),
		me: noise(25, 0.3),
	};
	const base: Record<PersonId, number[]> = {
		dad: family.brothers,
		uncle: family.brothers,
		mom: family.sisters,
		aunt: family.sisters,
		me: family.me,
	};
	const out: Record<string, number[]> = {};
	shots.forEach((s, i) => {
		const photo = noise(31 + i, 0.3);
		out[s.key] = base[s.person].map((v, d) => v + own[s.person][d] + photo[d]);
	});
	return out;
}

function cosine(a: number[], b: number[]) {
	let dot = 0,
		na = 0,
		nb = 0;
	for (let i = 0; i < a.length; i++) {
		dot += a[i] * b[i];
		na += a[i] * a[i];
		nb += b[i] * b[i];
	}
	return dot / Math.sqrt(na * nb);
}

function verdict(score: number) {
	if (score > 0.8) return "Same person";
	if (score > 0.45) return "Look-alikes: careful";
	return "Different people";
}

function Bars({ values, still }: { values: number[]; still: boolean | null }) {
	const top = 1.8;
	return (
		<div className="flex h-24 items-center gap-[2px]" aria-hidden="true">
			{values.map((v, i) => (
				<motion.span
					key={i}
					className="block w-full rounded-[1px]"
					initial={false}
					animate={{
						height: `${Math.min(1, Math.abs(v) / top) * 50}%`,
						y: v >= 0 ? "-50%" : "50%",
						backgroundColor: v >= 0 ? "var(--lime, var(--primary))" : "var(--muted-foreground)",
					}}
					transition={still ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 22, delay: i * 0.006 }}
				/>
			))}
		</div>
	);
}

function Side({
	value,
	onChange,
	values,
	still,
}: {
	value: string;
	onChange: (key: string) => void;
	values: number[];
	still: boolean | null;
}) {
	const shot = shots.find((s) => s.key === value)!;
	return (
		<div className="min-w-0 flex-1 space-y-2">
			<div className="flex items-center gap-3">
				<motion.div key={value} initial={still ? false : { scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }}>
					<Face person={byId[shot.person]} size={52} />
				</motion.div>
				<div className="relative min-w-0 flex-1">
					<select
						value={value}
						onChange={(e) => onChange(e.target.value)}
						className="w-full appearance-none rounded-md border border-foreground bg-background py-1.5 pl-2 pr-9 text-sm text-foreground"
					>
						{shots.map((s) => (
							<option key={s.key} value={s.key}>
								{s.label}
							</option>
						))}
					</select>
					<svg
						viewBox="0 0 12 12"
						className="pointer-events-none absolute right-3 top-1/2 h-3 w-3 -translate-y-1/2 text-foreground"
						aria-hidden="true"
					>
						<path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
				</div>
			</div>
			<Bars values={values} still={still} />
		</div>
	);
}

/**
 * A face becomes a list of numbers; two lists are compared by the angle
 * between them. Pick two faces and watch the meter.
 */
export function NumbersDemo() {
	const v = useMemo(vectors, []);
	const [a, setA] = useState("dad-1");
	const [b, setB] = useState("uncle");
	const still = useReducedMotion();
	const score = cosine(v[a], v[b]);
	const shown = Math.max(0, score);

	return (
		<DemoFrame tag="Play" title="Faces as numbers" description="Pick two faces. Each becomes 512 numbers (48 shown); the closer they point, the likelier it's one person.">
			<div className="space-y-5 p-4">
				<div className="flex flex-col gap-5 sm:flex-row">
					<Side value={a} onChange={setA} values={v[a]} still={still} />
					<Side value={b} onChange={setB} values={v[b]} still={still} />
				</div>

				<div className="space-y-2">
					<div className="flex items-baseline justify-between font-mono text-xs uppercase tracking-widest">
						<span className="text-muted-foreground">How alike</span>
						<motion.span key={verdict(score)} initial={still ? false : { y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-bold text-foreground">
							{verdict(score)} · {score.toFixed(2)}
						</motion.span>
					</div>
					<div className="relative h-3 rounded-full bg-muted">
						<motion.div
							className="absolute inset-y-0 left-0 rounded-full bg-[var(--lime,var(--primary))]"
							initial={false}
							animate={{ width: `${shown * 100}%` }}
							transition={still ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 18 }}
						/>
						<span className="absolute inset-y-[-4px] left-[80%] w-0.5 bg-foreground" title="Same-person line" />
					</div>
					<p className="text-xs text-muted-foreground">Past the line, it's one person. Dad and Uncle land closer than anyone else: close enough, in a real album, to end up in one pile.</p>
				</div>
			</div>
		</DemoFrame>
	);
}
