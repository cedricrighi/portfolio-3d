import { type RefObject, useEffect, useRef, useState } from "react";
import { type Group, Vector3 } from "three";
import type { SecretId } from "../secrets";
import { zoneAt } from "../world/layout";
import { joinRoute } from "../world/routes";
import Icon from "./Icon";
import { drawMap, sizeCanvas } from "./mapDrawing";
import { goTo, useGuide } from "./navigation";

/** À cette distance, la destination est atteinte. */
const ARRIVAL = 7;
const position = new Vector3();
const heading = new Vector3();

export function carOnMap(car: Group) {
	car.getWorldPosition(position);
	car.getWorldDirection(heading);
	return {
		x: position.x,
		z: position.z,
		yaw: Math.atan2(heading.x, heading.z),
	};
}

export const metres = (distance: number) =>
	`${Math.max(10, Math.round(distance / 10) * 10)} m`;

/** Carte centrée sur la voiture, avec l'itinéraire en cours. */
export default function MiniMap({
	car,
	found,
	onOpen,
}: {
	car: RefObject<Group | null>;
	found: SecretId[];
	onOpen: () => void;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const guide = useGuide();
	const [place, setPlace] = useState("");
	const [left, setLeft] = useState("");

	useEffect(() => {
		let tick = 0;
		let join = { node: -1, distance: 0 };
		const timer = setInterval(() => {
			if (!car.current || !canvas.current || document.hidden) return;
			const spot = carOnMap(car.current);
			if (tick++ % 4 === 0) {
				setPlace(zoneAt(spot.x, spot.z)?.name ?? "");
				if (guide) {
					join = joinRoute(guide, spot.x, spot.z);
					setLeft(metres(join.distance));
					const { x, z } = guide.destination;
					if (Math.hypot(x - spot.x, z - spot.z) < ARRIVAL) goTo(null);
				}
			}
			const { c, width, height } = sizeCanvas(canvas.current);
			if (c)
				drawMap(c, {
					...spot,
					scale: width / 150,
					width,
					height,
					car: spot,
					guide,
					join: join.node,
					found,
					mark: width < 130 ? 0.72 : 0.95,
				});
		}, 50);
		return () => clearInterval(timer);
	}, [car, guide, found]);

	return (
		<section className="minimap" aria-label="Carte">
			<button type="button" onClick={onOpen} aria-label="Agrandir la carte">
				<canvas ref={canvas} />
			</button>
			{guide ? (
				<p className="minimap-goal">
					<span>
						<strong>{guide.destination.name}</strong> {left}
					</span>
					<button
						type="button"
						onClick={() => goTo(null)}
						aria-label="Arrêter le guidage"
					>
						<Icon name="close" />
					</button>
				</p>
			) : (
				place && <p className="minimap-place">{place}</p>
			)}
		</section>
	);
}
