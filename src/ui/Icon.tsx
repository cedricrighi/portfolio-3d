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
	settings:
		"M4 7h9m5 0h2M4 17h3m5 0h8M15.5 9.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4M9.5 19.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4",
	camera:
		"M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.2a3.1 3.1 0 1 0 0-6.2 3.1 3.1 0 0 0 0 6.2",
	reset: "M5 5v5h5M5.6 10A7.3 7.3 0 1 1 4.8 14",
	close: "m6 6 12 12M18 6 6 18",
	drift: "M8 4c0 4 5 4 5 8s-5 4-5 8M14 4c0 4 5 4 5 8s-5 4-5 8",
	moon: "M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z",
	sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4",
	eye: "M3 12s3.3-5.5 9-5.5 9 5.5 9 5.5-3.3 5.5-9 5.5S3 12 3 12zM12 14.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8",
	map: "m4 6 5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14m6-12v14",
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
			strokeWidth="1.7"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d={PATHS[name]} />
		</svg>
	);
}
