"use client";

import { Component, type ReactNode, useEffect, useState } from "react";

import { pixel } from "./pixelFont";

/** How long a wait may last before it offers a way out. */
const patience = 25000;

function Reload({ children }: { children: ReactNode }) {
	return (
		<button
			type="button"
			onClick={() => window.location.reload()}
			className={`${pixel.className} border border-[rgb(237_237_230/0.3)] px-4 py-2 text-[10px] text-[#ededE6] hover:border-[#c6f03a] hover:text-[#c6f03a]`}
		>
			{children}
		</button>
	);
}

/**
 * What a loading screen says. A download that stalls (a dropped connection) would leave it there for
 * good, so after a while it offers a reload.
 */
export function Waiting({ children, done = false }: { children: ReactNode; done?: boolean }) {
	const [slow, setSlow] = useState(false);
	useEffect(() => {
		if (done) return;
		const timer = window.setTimeout(() => setSlow(true), patience);
		return () => window.clearTimeout(timer);
	}, [done]);
	return (
		<div className="flex flex-col items-center gap-5 px-4 text-center">
			<p className={`${pixel.className} text-xs text-[#c6f03a]`}>{children}</p>
			{slow && !done && <Reload>Taking a while? Reload</Reload>}
		</div>
	);
}

/**
 * Round the 3D scene: if its code or a model fails to download (or the scene itself throws), this
 * says so and offers a reload, instead of the error taking the whole page down.
 */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	render() {
		if (!this.state.failed) return this.props.children;
		return (
			<div role="alert" className="grid aspect-[3/4] w-full place-items-center bg-[#08080a] sm:aspect-[16/10] in-[.fixed]:aspect-auto in-[.fixed]:h-full">
				<div className="flex flex-col items-center gap-5 px-4 text-center">
					<p className={`${pixel.className} text-xs leading-relaxed text-[#c6f03a]`}>The Arcade didn&apos;t load</p>
					<Reload>Try again</Reload>
				</div>
			</div>
		);
	}
}
