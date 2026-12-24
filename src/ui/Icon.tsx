const PATHS = {
	download: "M12 4v11m0 0 5-5m-5 5-5-5M5 20h14",
	mail: "M4 6h16v12H4zM4 7l8 6 8-6",
	external: "M8 16 17 7m0 0h-7m7 0v7",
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
