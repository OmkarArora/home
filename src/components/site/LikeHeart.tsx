"use client";

import { useEffect, useRef, useState } from "react";

import { MAX_LIKES } from "@/lib/likes-max";

import { like, useLikes } from "./likes-store";
import { heartNote } from "./sound";
import { mono } from "./ui";

import "./like-heart.css";

/**
 * "Like" a post, up to 16 times (after Josh Comeau's heart): a round floating
 * button in the bottom-right corner holding a heart sticker. Each like fills
 * it a sixteenth and plays a little higher note; the 16th bursts into
 * confetti. Anonymous: no login, no cookie.
 */

// The heart outline, in a 24 × 22 box.
const path =
	"M12 20.5C12 20.5 2 14.6 2 7.9 2 4.6 4.6 2 7.8 2c1.9 0 3.3.9 4.2 2.3C12.9 2.9 14.3 2 16.2 2 19.4 2 22 4.6 22 7.9 22 14.6 12 20.5 12 20.5Z";
const TOP = 2;
const BOTTOM = 20.5;

const colors = ["#ff2d55", "#ffffff", "#ff6fb5", "#ffd23f", "#ff2d55"];
const confetti = Array.from({ length: 16 }, (_, i) => {
	// Up and to the left: the button sits in the bottom-right corner.
	const angle = Math.PI * (0.55 + (i / 15) * 0.95) + (i % 2 ? 0.08 : -0.05);
	const distance = 52 + (i % 3) * 18;
	return {
		dx: Math.cos(angle) * distance,
		dy: -Math.abs(Math.sin(angle)) * distance - 6,
		spin: (i % 2 ? 1 : -1) * (180 + i * 25),
		size: i % 3 === 0 ? 7 : 5,
		round: i % 4 === 1,
		delay: (i % 4) * 25,
	};
});

/** The badge's count, short: 999, then 1.2K, 12.3K, 1.2M. The exact number is in the label and tooltip. */
const short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const exact = new Intl.NumberFormat("en");

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Sticker({ id, level, full }: { id: string; level: number; full: boolean }) {
	const y = BOTTOM - (BOTTOM - TOP) * level;
	return (
		<g transform="rotate(-7 12 11)">
			{/* The die-cut white border, then the heart on it. */}
			<path d={path} fill="#fff" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" />
			<path d={path} fill="#ffd9e3" />
			<clipPath id={`${id}-clip`}>
				<path d={path} />
			</clipPath>
			<g clipPath={`url(#${id}-clip)`}>
				<rect className="like-heart-level" x="0" y={y} width="24" height="22" fill="#ff3b6b" />
			</g>
			<ellipse cx="6.6" cy="6.3" rx="1.7" ry="1" fill="#fff" opacity="0.8" transform="rotate(-35 6.6 6.3)" />
			<g className="like-heart-face" fill="#3a1020">
				<ellipse className="like-heart-eye" cx="8.6" cy="9.6" rx="0.95" ry="1.15" />
				<ellipse className="like-heart-eye" cx="15.4" cy="9.6" rx="0.95" ry="1.15" />
				<path d="M10.3 12.3c.9 1 2.5 1 3.4 0" fill="none" stroke="#3a1020" strokeWidth="0.9" strokeLinecap="round" />
				{(full || level > 0.5) && (
					<>
						<ellipse cx="6.6" cy="12" rx="1.3" ry="0.8" fill="#ffb3c7" opacity="0.9" />
						<ellipse cx="17.4" cy="12" rx="1.3" ry="0.8" fill="#ffb3c7" opacity="0.9" />
					</>
				)}
			</g>
		</g>
	);
}

/**
 * Shown once you've scrolled past the post's header, or straight away on a
 * post too short to scroll that far.
 */
function useShown() {
	const [shown, setShown] = useState(false);
	useEffect(() => {
		const update = () => {
			const canScroll = document.documentElement.scrollHeight - window.innerHeight;
			setShown(window.scrollY > 400 || canScroll < 400);
		};
		update();
		window.addEventListener("scroll", update, { passive: true });
		window.addEventListener("resize", update);
		return () => {
			window.removeEventListener("scroll", update);
			window.removeEventListener("resize", update);
		};
	}, []);
	return shown;
}

export function LikeHeart({ slug }: { slug: string }) {
	const { status, total, mine } = useLikes(slug);
	const shown = useShown();
	const heart = useRef<HTMLSpanElement>(null);
	const [bursts, setBursts] = useState(0);
	const [plusOnes, setPlusOnes] = useState<number[]>([]);
	const plusId = useRef(0);
	// While you're liking, the badge shows the exact count so you see it tick
	// up; two seconds after your last like it goes back to the short form.
	const [exactFor, setExactFor] = useState(false);
	const exactTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(exactTimer.current), []);

	if (status === "off") return null;

	const full = mine >= MAX_LIKES;

	function bounce(frames: Keyframe[], duration: number) {
		if (!reduced()) heart.current?.animate(frames, { duration, easing: "cubic-bezier(.3,1.6,.5,1)" });
	}

	function showExact() {
		setExactFor(true);
		clearTimeout(exactTimer.current);
		exactTimer.current = setTimeout(() => setExactFor(false), 2000);
	}

	function onClick() {
		showExact();
		const now = like(slug);
		if (now === null) {
			// Already full: a little "that's enough" wiggle.
			bounce([{ rotate: "0deg" }, { rotate: "-9deg" }, { rotate: "7deg" }, { rotate: "-4deg" }, { rotate: "0deg" }], 380);
			return;
		}
		const isFull = now >= MAX_LIKES;
		heartNote(now, isFull);
		bounce([{ scale: "1" }, { scale: "0.82" }, { scale: isFull ? "1.28" : "1.12" }, { scale: "1" }], isFull ? 520 : 300);
		if (reduced()) return;
		const key = ++plusId.current;
		setPlusOnes((list) => [...list.slice(-5), key]);
		if (isFull) setBursts((n) => n + 1);
	}

	return (
		<div
			className={`like-heart fixed right-4 bottom-4 z-40 transition-[opacity,translate] duration-300 md:right-8 md:bottom-8 ${
				shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
			}`}
		>
			<button
				type="button"
				data-sfx="none"
				onClick={onClick}
				disabled={status !== "ready"}
				tabIndex={shown ? undefined : -1}
				aria-label={`${full ? "You love this post" : "Like this post"} (${mine} of ${MAX_LIKES}). ${exact.format(total)} likes`}
				title={status === "ready" ? `${exact.format(total)} likes` : undefined}
				className="like-heart-button relative grid size-16 cursor-pointer place-items-center rounded-full border border-[var(--ink)] bg-[var(--card)] shadow-[3px_3px_0_var(--ink)] transition-[translate,box-shadow] duration-150 active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--ink)] disabled:cursor-default"
				data-full={full || undefined}
			>
				<span ref={heart} className="like-heart-bob block">
					<svg width="38" height="35" viewBox="-1 -1 26 24" aria-hidden className="block overflow-visible">
						<Sticker id="like-heart" level={mine / MAX_LIKES} full={full} />
					</svg>
				</span>

				{/* The count, as a badge on the button's corner. */}
				<span
					aria-hidden
					className={`${mono} absolute -top-2 -right-2 min-w-6 rounded-full border border-[var(--ink)] bg-[#ff3b6b] px-1.5 text-center text-xs leading-5 font-bold text-white tabular-nums`}
				>
					{status === "ready" ? (
						<span key={exactFor ? total : "short"} className={exactFor ? "like-heart-tick inline-block" : undefined}>
							{exactFor ? exact.format(total) : short.format(total)}
						</span>
					) : (
						"·"
					)}
				</span>

				{plusOnes.map((key) => (
					<span
						key={key}
						aria-hidden
						className={`${mono} like-heart-plus pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-bold`}
						onAnimationEnd={() => setPlusOnes((list) => list.filter((k) => k !== key))}
					>
						+1
					</span>
				))}

				{bursts > 0 && (
					<span key={bursts} aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
						{confetti.map((bit, i) => (
							<span
								key={i}
								className="like-heart-confetti absolute"
								style={
									{
										width: bit.size,
										height: bit.size,
										borderRadius: bit.round ? "50%" : 1,
										background: colors[i % colors.length],
										"--dx": `${bit.dx}px`,
										"--dy": `${bit.dy}px`,
										"--spin": `${bit.spin}deg`,
										animationDelay: `${bit.delay}ms`,
									} as React.CSSProperties
								}
							/>
						))}
					</span>
				)}
			</button>
			<span aria-live="polite" className="sr-only">
				{status === "ready" ? `${exact.format(total)} likes` : ""}
			</span>
		</div>
	);
}
