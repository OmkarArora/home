/**
 * The cast of the spotme demos: five drawn relatives, two pairs of them
 * look-alikes (as in the real wedding). Drawn, not photographed, so no real
 * guest appears on the blog.
 */

export type PersonId = "me" | "dad" | "uncle" | "mom" | "aunt";

export type Person = {
	id: PersonId;
	name: string;
	skin: string;
	hair: string;
	/** Long hair falls past the ears. */
	long?: true;
	mustache?: true;
	glasses?: true;
	bindi?: true;
};

export const people: Person[] = [
	{ id: "me", name: "Me", skin: "#e2b089", hair: "#1d1a17" },
	{ id: "dad", name: "Dad", skin: "#c68a5f", hair: "#4a4540", mustache: true, glasses: true },
	{ id: "uncle", name: "Uncle", skin: "#bf825a", hair: "#3b3631", mustache: true },
	{ id: "mom", name: "Mom", skin: "#d9a27a", hair: "#2a1d16", long: true, bindi: true },
	{ id: "aunt", name: "Aunt", skin: "#d39b72", hair: "#3a2619", long: true, bindi: true },
];

export const byId = Object.fromEntries(people.map((p) => [p.id, p])) as Record<PersonId, Person>;

/** A small seeded random generator, so every visit draws the same demo. */
export function seeded(seed: number) {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** One drawn face. `size` is its width in pixels. */
export function Face({ person, size = 40, className = "" }: { person: Person; size?: number; className?: string }) {
	const { skin, hair, long, mustache, glasses, bindi } = person;
	return (
		<svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden="true">
			{long && <path d="M7 20 Q6 36 12 38 L28 38 Q34 36 33 20 Z" fill={hair} />}
			<ellipse cx="20" cy="21" rx="11" ry="12.5" fill={skin} />
			<path
				d={long ? "M8.5 19 Q9 7 20 7 Q31 7 31.5 19 Q26 12 20 12 Q14 12 8.5 19 Z" : "M9 17 Q9.5 7 20 7.5 Q30.5 7 31 17 Q27 11.5 20 12 Q13 11.5 9 17 Z"}
				fill={hair}
			/>
			<circle cx="15.5" cy="21" r="1.4" fill="#1d1a17" />
			<circle cx="24.5" cy="21" r="1.4" fill="#1d1a17" />
			{glasses && (
				<g fill="none" stroke="#1d1a17" strokeWidth="1.2">
					<circle cx="15.5" cy="21" r="3.6" />
					<circle cx="24.5" cy="21" r="3.6" />
					<path d="M19.1 21 H20.9" />
				</g>
			)}
			{bindi && <circle cx="20" cy="15.5" r="1" fill="#d4432a" />}
			{mustache ? (
				<path d="M15 28.2 Q17.5 26.2 20 27.6 Q22.5 26.2 25 28.2 Q22.5 29.2 20 28.4 Q17.5 29.2 15 28.2 Z" fill={hair} />
			) : null}
			<path d={mustache ? "M17.5 30.6 Q20 32 22.5 30.6" : "M16.5 28.5 Q20 31.5 23.5 28.5"} fill="none" stroke="#1d1a17" strokeWidth="1.2" strokeLinecap="round" />
		</svg>
	);
}
