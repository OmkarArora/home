import Link from "next/link";

import { mono } from "./ui";

/**
 * The home page's call to action: the work first, the résumé one click away
 * (in a new tab, so the site stays open behind it).
 */
export function HeroActions({ resume }: { resume: string }) {
	// On phones: stacked, each the full width and a size up, for thumbs (a little shorter on short phones).
	const phone = "max-md:py-4 max-md:text-center max-md:text-sm short:py-3";
	return (
		<div className={`${mono} flex flex-wrap gap-3 text-xs uppercase tracking-wider max-md:grid`}>
			<Link
				href="/work"
				className={`${phone} bg-[var(--ink)] px-4 py-3 font-bold text-[var(--bg)] transition-transform hover:-translate-y-0.5`}
			>
				▶ See the work
			</Link>
			<a
				href={resume}
				target="_blank"
				rel="noopener noreferrer"
				className={`${phone} border border-[var(--ink)] px-4 py-3 font-bold transition-colors hover:bg-[var(--ink)] hover:text-[var(--bg)]`}
			>
				Resume ↗
			</a>
		</div>
	);
}
