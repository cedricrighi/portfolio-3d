const PATHS = {
	download: "M12 4v11m0 0 5-5m-5 5-5-5M5 20h14",
	mail: "M4 6h16v12H4zM4 7l8 6 8-6",
	external: "M8 16 17 7m0 0h-7m7 0v7",
	check: "m5 13 4.5 4.5L19 7",
	question: "M8.5 9a3.5 3.5 0 1 1 5.2 3c-1.2.7-1.7 1.3-1.7 2.5M12 18.5v.1",
	star: "m12 4 2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z",
	sound:
		"M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.5a8 8 0 0 1 0 11",
	muted: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5m0-5-5 5",
	list: "M5 7h14M5 12h14M5 17h14",
};

export type IconName = keyof typeof PATHS;

export default function Icon({ name }: { name: IconName }) {
	return (
		<svg
			className="icon"
			viewBox="0 0 24 24"
			width="20"
			height="20"
			fill="none"
			stroke="currentColor"
			strokeWidth="2.4"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d={PATHS[name]} />
		</svg>
	);
}
