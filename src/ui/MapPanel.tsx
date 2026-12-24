import {
	type MouseEvent,
	type RefObject,
	useEffect,
	useRef,
	useState,
} from "react";
import type { Group } from "three";
import type { SecretId } from "../secrets";
import {
	DESTINATIONS,
	type Destination,
	guideTo,
	joinRoute,
} from "../world/routes";
import { carOnMap, metres } from "./MiniMap";
import { drawMap, sizeCanvas } from "./mapDrawing";
import { goTo, useGuide } from "./navigation";

const GROUPS: { kinds: Destination["kind"][]; name: string }[] = [
	{ kinds: ["project"], name: "Projets" },
	{ kinds: ["garage", "place"], name: "Lieux" },
];
/** Cadre de la grande carte, en mètres : l'île et un peu de mer. */
const FRAME = { x: 0, z: -8, width: 262, depth: 296 };
const scaleFor = (width: number, height: number) =>
	Math.min(width / FRAME.width, height / FRAME.depth);
/** Rayon de clic autour d'un repère, en pixels. */
const GRAB = 26;

/** L'île entière : on y choisit une destination, au clic ou dans la liste. */
export default function MapPanel({
	car,
	found,
}: { car: RefObject<Group | null>; found: SecretId[] }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const guide = useGuide();
	const [distances, setDistances] = useState<Record<string, string>>({});

	useEffect(() => {
		if (!car.current) return;
		const { x, z } = carOnMap(car.current);
		setDistances(
			Object.fromEntries(
				DESTINATIONS.map((destination) => [
					destination.id,
					metres(joinRoute(guideTo(destination), x, z).distance),
				]),
			),
		);
	}, [car]);

	useEffect(() => {
		const draw = () => {
			if (!car.current || !canvas.current) return;
			const spot = carOnMap(car.current);
			const { c, width, height } = sizeCanvas(canvas.current);
			if (!c) return;
			drawMap(c, {
				x: FRAME.x,
				z: FRAME.z,
				scale: scaleFor(width, height),
				width,
				height,
				car: spot,
				guide,
				join: guide ? joinRoute(guide, spot.x, spot.z).node : -1,
				found,
				mark: width < 420 ? 1 : 1.25,
			});
		};
		draw();
		const timer = setInterval(draw, 200);
		return () => clearInterval(timer);
	}, [car, guide, found]);

	const pick = (event: MouseEvent<HTMLCanvasElement>) => {
		const box = event.currentTarget.getBoundingClientRect();
		const scale = scaleFor(box.width, box.height);
		const x = (event.clientX - box.left - box.width / 2) / scale;
		const z = (event.clientY - box.top - box.height / 2) / scale;
		const away = (d: Destination) =>
			Math.hypot(d.x - FRAME.x - x, d.z - FRAME.z - z);
		const nearest = DESTINATIONS.reduce((a, b) => (away(a) < away(b) ? a : b));
		if (away(nearest) * scale < GRAB) goTo(nearest);
	};

	return (
		<div className="map-panel">
			<h2 id="map-title">Carte de l'île</h2>
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: la liste à côté offre les mêmes choix au clavier */}
			<canvas ref={canvas} onClick={pick} />
			<div className="map-list">
				{GROUPS.map(({ kinds, name }) => (
					<section key={name}>
						<h3>{name}</h3>
						<ul>
							{DESTINATIONS.filter(({ kind }) => kinds.includes(kind)).map(
								(destination) => {
									const chosen = guide?.destination.id === destination.id;
									return (
										<li key={destination.id}>
											<button
												type="button"
												aria-pressed={chosen}
												onClick={() => goTo(chosen ? null : destination)}
											>
												<i className={`mark mark-${destination.kind}`} />
												{destination.name}
												<small>{distances[destination.id]}</small>
											</button>
										</li>
									);
								},
							)}
						</ul>
					</section>
				))}
			</div>
		</div>
	);
}
