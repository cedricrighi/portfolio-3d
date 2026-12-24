import { type RefObject, useEffect, useState } from "react";
import { type Group, Vector3 } from "three";
import type { CarDynamics } from "../car/handling";
import { sectionById } from "../content";
import { STATIONS, type Station, type StationId } from "../world/layout";

/** La carte du lieu apparaît à cette distance (en mètres) du bord de la place. */
const HINT_MARGIN = 7;
const summaryOf = (id: StationId) =>
	id === "garage"
		? "Trois voitures, peintures, jantes et phares"
		: (sectionById(id).activity ?? sectionById(id).summary);
const purposeOf = (id: StationId) => {
	if (id === "garage") return "changer de voiture";
	return id === "contact" ? "récupérer mon CV" : "découvrir le projet";
};

interface StationWatcherProps {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	onPark: (id: StationId) => void;
}

/** Ouvre la fiche quand la voiture s'arrête sur une place, et explique comment. */
export default function StationWatcher({
	car,
	dynamics,
	onPark,
}: StationWatcherProps) {
	const [near, setNear] = useState<Station | null>(null);
	const [onSpot, setOnSpot] = useState(false);

	useEffect(() => {
		const position = new Vector3();
		let stoppedFor = 0;
		// Place déjà visitée : elle se réactive quand on la quitte.
		let visited: StationId | null = null;

		const timer = setInterval(() => {
			if (!car.current) return;
			car.current.getWorldPosition(position);
			const { forward, lateral } = dynamics.current;
			const speed = Math.hypot(forward, lateral);

			let station = STATIONS[0];
			let distance = Number.POSITIVE_INFINITY;
			for (const candidate of STATIONS) {
				const away = Math.hypot(
					candidate.x - position.x,
					candidate.z - position.z,
				);
				if (away >= distance) continue;
				distance = away;
				station = candidate;
			}

			if (station.id !== visited || distance > station.reach + 1.5)
				visited = null;
			const inside = distance < station.reach && visited !== station.id;
			stoppedFor = inside && speed < 1.2 ? stoppedFor + 1 : 0;
			if (stoppedFor >= 3) {
				visited = station.id;
				stoppedFor = 0;
				onPark(station.id);
			}
			setOnSpot(inside);
			setNear(
				distance < station.reach + HINT_MARGIN && visited !== station.id
					? station
					: null,
			);
		}, 120);
		return () => clearInterval(timer);
	}, [car, dynamics, onPark]);

	return (
		<output className="hint" data-ready={onSpot || undefined}>
			{near && (
				<>
					<strong>{near.name}</strong>
					<span>{summaryOf(near.id)}</span>
					<em>
						{onSpot
							? "Arrêtez-vous ici, la fiche s'ouvre toute seule."
							: `Garez-vous sur la zone pour ${purposeOf(near.id)}.`}
					</em>
				</>
			)}
		</output>
	);
}
