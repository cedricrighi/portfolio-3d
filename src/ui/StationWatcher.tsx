import { type RefObject, useEffect, useState } from "react";
import { type Group, Vector3 } from "three";
import type { CarDynamics } from "../car/handling";
import type { SectionId } from "../content";
import { STATIONS, zoneAt } from "../world/layout";

/** Le message apparaît à cette distance (en mètres) du bord de la place. */
const HINT_MARGIN = 1.8;

interface StationWatcherProps {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	onPark: (id: SectionId) => void;
}

/** Ouvre la fiche quand la voiture s'arrête sur une place, et affiche le lieu. */
export default function StationWatcher({
	car,
	dynamics,
	onPark,
}: StationWatcherProps) {
	const [place, setPlace] = useState("");
	const [hint, setHint] = useState("");

	useEffect(() => {
		const position = new Vector3();
		let stoppedFor = 0;
		// Place déjà visitée : elle se réactive quand on la quitte.
		let visited: SectionId | null = null;

		const timer = setInterval(() => {
			if (!car.current) return;
			car.current.getWorldPosition(position);
			const { forward, lateral } = dynamics.current;
			const speed = Math.hypot(forward, lateral);

			const near = STATIONS.map((station) => ({
				...station,
				distance: Math.hypot(station.x - position.x, station.z - position.z),
			})).reduce((a, b) => (a.distance < b.distance ? a : b));

			if (near.id !== visited || near.distance > near.reach + 1.5)
				visited = null;
			const onSpot = near.distance < near.reach && visited !== near.id;
			stoppedFor = onSpot && speed < 1.2 ? stoppedFor + 1 : 0;
			if (stoppedFor >= 3) {
				visited = near.id;
				stoppedFor = 0;
				onPark(near.id);
			}

			setPlace(zoneAt(position.x, position.z)?.name ?? "");
			setHint(
				near.distance < near.reach + HINT_MARGIN && visited !== near.id
					? `${near.name} : arrête-toi sur la place`
					: "",
			);
		}, 120);
		return () => clearInterval(timer);
	}, [car, dynamics, onPark]);

	return (
		<>
			<output className="place">{place}</output>
			{hint && <p className="hint">{hint}</p>}
		</>
	);
}
