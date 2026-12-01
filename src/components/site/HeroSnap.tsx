"use client";

import { useEffect } from "react";

/**
 * The home page's two phone screens (the intro, then the polaroids): scrolling
 * settles on one or the other, never halfway between. Two jobs:
 *
 * 1. The top bar's height, measured into `--topbar` on <html>, so the intro
 *    fills exactly the rest of the first screen and snaps to the page's top,
 *    whatever the bar's size (it can wrap on narrow screens). CSS falls back
 *    to 69px until this runs.
 * 2. Snapping on (`html.hero-snap`, in globals.css) only while it helps:
 *    - Past the polaroids it turns off, so the rest of the page keeps its
 *      normal momentum (a snap point on a long page makes iOS feel heavy).
 *    - It turns back on only once scrolling stops, so a fling up from far
 *      below runs all the way to the top instead of catching on the polaroids.
 *      If it stops halfway, it glides to the nearer screen.
 *    - Not at page load either, but a moment after: a restored scroll position
 *      (the Back button) lands first, and keeps its place.
 *
 * The snap points are `snap-start` on the intro, the polaroids and Patch notes,
 * in page.tsx. Phones only: on wider screens the scroll listener does nothing.
 */
export function HeroSnap() {
	useEffect(() => {
		const root = document.documentElement;
		const cleanups: Array<() => void> = [];

		const bar = document.querySelector<HTMLElement>("[data-topbar]");
		if (bar) {
			const observer = new ResizeObserver(() => root.style.setProperty("--topbar", `${bar.offsetHeight}px`));
			observer.observe(bar);
			cleanups.push(() => observer.disconnect());
		}

		const cards = document.querySelector<HTMLElement>("[data-hero-cards]");
		if (cards) {
			// The phone layout is on: CSS sets --phone under Tailwind's max-md (globals.css).
			const phone = () => getComputedStyle(root).getPropertyValue("--phone").trim() === "1";
			const reduced = matchMedia("(prefers-reduced-motion: reduce)");
			const snapping = (on: boolean) => root.classList.toggle("hero-snap", on);
			// The polaroids' top, from the top of the screen: 0 when they fill it, below 0 once scrolled past.
			const cardsTop = () => cards.getBoundingClientRect().top;

			// Scrolling stopped: if that's in the hero with snapping off, settle on the nearer screen and snap again.
			const settle = () => {
				if (!phone() || root.classList.contains("hero-snap") || cardsTop() < -1) return;
				const cardsAt = window.scrollY + cardsTop();
				const target = window.scrollY < cardsAt / 2 ? 0 : cardsAt;
				if (Math.abs(target - window.scrollY) > 1) {
					window.scrollTo({ top: target, behavior: reduced.matches ? "instant" : "smooth" });
				}
				snapping(true);
			};

			let stopped: ReturnType<typeof setTimeout> | undefined;
			// Read at load and on resize (rotating the phone, a window narrowing), not on every scroll.
			let isPhone = phone();
			const onScroll = () => {
				if (!isPhone) return;
				if (cardsTop() < -1) snapping(false);
				clearTimeout(stopped);
				stopped = setTimeout(settle, 150);
			};
			const onResize = () => {
				isPhone = phone();
				if (isPhone) settle();
				else snapping(false);
			};

			stopped = setTimeout(settle, 150);
			window.addEventListener("scroll", onScroll, { passive: true });
			window.addEventListener("resize", onResize);
			cleanups.push(() => {
				clearTimeout(stopped);
				window.removeEventListener("scroll", onScroll);
				window.removeEventListener("resize", onResize);
				snapping(false);
			});
		}

		return () => cleanups.forEach((cleanup) => cleanup());
	}, []);
	return null;
}
