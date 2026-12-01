"use client";

import { useEffect } from "react";

import { listenForClicks, setSoundOn, useSoundOn } from "./sound";

/**
 * The speaker in the top bar: sound effects on or off. On by default, so it's
 * also how visitors switch them off; the tooltip says so. It also starts the
 * page-wide click listener that plays them.
 */
export function SoundSwitch() {
	const on = useSoundOn();
	useEffect(() => listenForClicks(), []);

	// Until hydration this shows the default (on); a visitor who switched it off sees it flip once.
	return (
		<button
			type="button"
			role="switch"
			aria-checked={on}
			aria-label="Sound effects"
			title={on ? "Sound on · click to mute" : "Sound off · click to turn on"}
			data-sfx="none"
			onClick={() => setSoundOn(!on)}
			className="flex size-9 items-center justify-center border border-[var(--ink)] text-[var(--ink)] hover:bg-[var(--soft)]"
		>
			<svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden>
				<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
				{on ? (
					<>
						<path d="M16.5 9.5a3.5 3.5 0 0 1 0 5" />
						<path d="M19 7a7 7 0 0 1 0 10" />
					</>
				) : (
					<path d="M17 10l4 4m0-4l-4 4" />
				)}
			</svg>
		</button>
	);
}
