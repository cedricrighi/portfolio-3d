import { type RefObject, useEffect, useState } from "react";
import { type Group, Vector3 } from "three";
import type { CarDynamics } from "../car/handling";
import { viewer } from "../car/viewer";
import { sectionById } from "../content";
import { STATIONS, type Station, type StationId } from "../world/layout";

/** Distance (m) au bord de la place à partir de laquelle un lieu se présente. */
const HINT_MARGIN = 7;
/** Pas de la boucle, en millisecondes. */
const TICK = 100;
/** Un autre lieu doit s'imposer aussi longtemps avant de remplacer le premier. */
const SETTLE = 4;
/** Et être nettement plus pertinent, en équivalent mètres. */
const LEAD = 1.8;

const summaryOf = (id: StationId) =>
	id === "garage"
		? "Trois voitures, peintures, jantes et phares"
		: (sectionById(id).activity ?? sectionById(id).summary);
const purposeOf = (id: StationId) => {
	if (id === "garage") return "changer de voiture";
	return id === "contact" ? "récupérer mon CV" : "découvrir le projet";
};

const position = new Vector3();
const heading = new Vector3();

/**
 * Pertinence d'un lieu, en mètres équivalents : plus c'est bas, mieux c'est.
 * La distance compte, puis ce que montre la caméra et ce que vise la voiture.
 * Infini quand on lui tourne le dos ou qu'il est trop loin.
 */
function relevance(station: Station, reversing: boolean) {
	const [dx, dz] = [station.x - position.x, station.z - position.z];
	const distance = Math.hypot(dx, dz);
	if (distance > station.reach + HINT_MARGIN) return Number.POSITIVE_INFINITY;
	// Sur la place, plus de doute possible.
	if (distance < station.reach * 0.75) return distance - 20;
	const aim =
		((dx * heading.x + dz * heading.z) / distance) * (reversing ? -1 : 1);
	const [vx, vz] = [station.x - viewer.x, station.z - viewer.z];
	const seen =
		(vx * viewer.dx + vz * viewer.dz) / Math.max(0.1, Math.hypot(vx, vz));
	if (seen < 0.45 || aim < -0.2) return Number.POSITIVE_INFINITY;
	return distance + (1 - seen) * 16 + (1 - aim) * 4;
}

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
		let stoppedFor = 0;
		// Place déjà visitée : elle se réactive quand on la quitte.
		let visited: StationId | null = null;
		let shown: Station | null = null;
		let rival: Station | null = null;
		let waited = 0;

		const timer = setInterval(() => {
			if (!car.current) return;
			car.current.getWorldPosition(position);
			car.current.getWorldDirection(heading);
			const { forward, lateral } = dynamics.current;
			const speed = Math.hypot(forward, lateral);
			const away = ({ x, z }: Station) =>
				Math.hypot(x - position.x, z - position.z);

			const here = STATIONS.find((station) => away(station) < station.reach);
			const left = STATIONS.find(({ id }) => id === visited);
			if (left && away(left) > left.reach + 1.5) visited = null;
			const parked = here && here.id !== visited ? here : null;
			stoppedFor = parked && speed < 1.2 ? stoppedFor + 1 : 0;
			if (parked && stoppedFor >= 4) {
				visited = parked.id;
				stoppedFor = 0;
				onPark(parked.id);
			}

			let best: Station | null = null;
			let score = Number.POSITIVE_INFINITY;
			for (const station of STATIONS) {
				if (station.id === visited) continue;
				const value =
					relevance(station, forward < -0.8) - (station === shown ? LEAD : 0);
				if (value < score) [best, score] = [station, value];
			}
			if (best === shown) waited = 0;
			else {
				waited = best === rival ? waited + 1 : 0;
				rival = best;
				// Une place occupée s'affiche tout de suite, le reste patiente un peu.
				if (waited >= SETTLE || best === parked) {
					shown = best;
					waited = 0;
				}
			}
			if (shown && shown.id === visited) shown = null;
			setNear(shown);
			setOnSpot(shown !== null && shown === parked);
		}, TICK);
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
							? "Arrêtez-vous ici."
							: `Garez-vous sur la zone pour ${purposeOf(near.id)}.`}
					</em>
				</>
			)}
		</output>
	);
}
