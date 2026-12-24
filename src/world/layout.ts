import { CatmullRomCurve3, Vector3 } from "three";
import type { SectionId } from "../content";

// Plan de l'île, vu de dessus. x vers la droite, z vers le bas.

const curve = (points: [number, number][], closed = false) =>
	new CatmullRomCurve3(
		points.map(([x, z]) => new Vector3(x, 0, z)),
		closed,
		"centripetal",
	);

/** Le circuit, qui longe la mer. */
export const CIRCUIT_WIDTH = 9;
export const circuit = curve(
	[
		[-45, 89],
		[0, 91],
		[45, 89],
		[84, 72],
		[103, 38],
		[91, 6],
		[102, -26],
		[90, -62],
		[56, -82],
		[20, -90],
		[-18, -88],
		[-52, -100],
		[-86, -86],
		[-99, -56],
		[-80, -32],
		[-84, -6],
		[-105, 18],
		[-99, 54],
		[-78, 78],
	],
	true,
);

/** La route intérieure : elle fait le tour de la colline et passe par tous les lieux. */
export const LANE_WIDTH = 6.5;
export const lane = curve([
	[-40, 66],
	[-54, 50],
	[-55, 18],
	[-47, -14],
	[-36, -48],
	[0, -66],
	[36, -48],
	[47, -14],
	[55, 18],
	[54, 50],
	[40, 66],
]);

/** L'accès au phare, depuis la route intérieure jusqu'au bout de l'île. */
export const lighthouseLane = curve([
	[0, -64],
	[1, -90],
	[-1, -112],
	[0, -126],
]);

export const HILL = { x: 0, z: -22, radius: 29 };
export const PADDOCK = { x: 0, z: 62, width: 88, depth: 30 };
export const GARAGE = { x: -76, z: 24 };
export const HANDBALL = { x: 75, z: 40, width: 25, depth: 14 };
export const TENNIS = { x: 73, z: 21, width: 24, depth: 12 };
export const VILLAGE = { x: -57, z: -66 };
export const LIGHTHOUSE = { x: 0, z: -141 };

export const START = { x: 0, z: 70, yaw: Math.PI };

const circuitSamples = circuit.getSpacedPoints(500);
const laneSamples = [
	...lane.getSpacedPoints(220),
	...lighthouseLane.getSpacedPoints(50),
];
const nearest = (samples: Vector3[], x: number, z: number) => {
	let best = 0;
	let distance = Number.POSITIVE_INFINITY;
	samples.forEach((point, i) => {
		const d = Math.hypot(point.x - x, point.z - z);
		if (d < distance) {
			distance = d;
			best = i;
		}
	});
	return { index: best, distance };
};

export const distanceToRoads = (x: number, z: number) =>
	Math.min(
		nearest(circuitSamples, x, z).distance,
		nearest(laneSamples, x, z).distance,
	);

/** Bitume : circuit, paddock et cour du garage. Ailleurs, herbe, sable ou terre. */
export const isPaved = (x: number, z: number) =>
	(Math.abs(x - PADDOCK.x) < PADDOCK.width / 2 &&
		Math.abs(z - PADDOCK.z) < PADDOCK.depth / 2) ||
	(Math.abs(x - GARAGE.x - 11) < 9 && Math.abs(z - GARAGE.z) < 12) ||
	nearest(circuitSamples, x, z).distance < CIRCUIT_WIDTH / 2 + 0.5;

/** Où remettre la voiture : au point du circuit le plus proche. */
export function backOnTrack(x: number, z: number) {
	const { index } = nearest(circuitSamples, x, z);
	const u = (index / 500) % 1;
	const point = circuit.getPointAt(u);
	const tangent = circuit.getTangentAt(u);
	return { x: point.x, z: point.z, yaw: Math.atan2(tangent.x, tangent.z) };
}

/** Hasard reproductible : l'île est la même à chaque visite. */
export function seededRandom(seed: number) {
	let state = seed;
	return () => {
		state = (state * 16807) % 2147483647;
		return state / 2147483647;
	};
}

// La côte suit le circuit à distance, avec une avancée pour le phare.
export const COAST_STEPS = 160;
const coast = (() => {
	const raw = Array.from({ length: COAST_STEPS }, (_, i) => {
		const angle = (i / COAST_STEPS) * Math.PI * 2 - Math.PI;
		let reach = 0;
		for (const { x, z } of circuitSamples) {
			const gap = Math.abs(
				Math.atan2(
					Math.sin(Math.atan2(z, x) - angle),
					Math.cos(Math.atan2(z, x) - angle),
				),
			);
			if (gap < 0.16) reach = Math.max(reach, Math.hypot(x, z));
		}
		const wobble = Math.sin(angle * 5 + 1) * 2.6 + Math.sin(angle * 11) * 1.6;
		return reach + 21 + wobble;
	});
	const smooth = raw.map((_, i) => {
		let sum = 0;
		let weight = 0;
		for (let k = -6; k <= 6; k++) {
			const w = Math.exp(-(k * k) / 12);
			sum += raw[(i + k + COAST_STEPS) % COAST_STEPS] * w;
			weight += w;
		}
		return sum / weight;
	});
	return smooth.map((radius, i) => {
		const angle = (i / COAST_STEPS) * Math.PI * 2 - Math.PI;
		const cape = Math.exp(-(((angle + Math.PI / 2) / 0.13) ** 2));
		return radius + (156 - radius) * cape;
	});
})();

export function coastRadius(angle: number) {
	const at =
		(((((angle + Math.PI) / (Math.PI * 2)) % 1) + 1) % 1) * COAST_STEPS;
	const i = Math.floor(at);
	const mix = at - i;
	return (
		coast[i % COAST_STEPS] * (1 - mix) + coast[(i + 1) % COAST_STEPS] * mix
	);
}

export const isInWater = (x: number, z: number) =>
	Math.hypot(x, z) > coastRadius(Math.atan2(z, x)) + 2;

interface Zone {
	name: string;
	x: number;
	z: number;
	halfWidth: number;
	halfDepth: number;
}

/** Les lieux nommés, aussi gardés libres d'arbres. */
export const ZONES: Zone[] = [
	{ name: "Paddock", x: 0, z: 61, halfWidth: 46, halfDepth: 25 },
	{ name: "Garage", x: -73, z: 24, halfWidth: 17, halfDepth: 15 },
	{ name: "Terrains de sport", x: 74, z: 31, halfWidth: 16, halfDepth: 20 },
	{ name: "Village", x: -57, z: -66, halfWidth: 21, halfDepth: 17 },
	{ name: "Phare", x: 0, z: -137, halfWidth: 17, halfDepth: 19 },
];

export const zoneAt = (x: number, z: number) =>
	ZONES.find(
		(zone) =>
			Math.abs(x - zone.x) < zone.halfWidth &&
			Math.abs(z - zone.z) < zone.halfDepth,
	);

/** Les stands du paddock : Noctalis au centre, les projets perso de chaque côté. */
export const STANDS: {
	id: SectionId;
	name: string;
	color: string;
	x: number;
	z: number;
	turn: number;
	width: number;
}[] = [
	{
		id: "noctalis",
		name: "Noctalis",
		color: "#2f5f93",
		x: 0,
		z: 45,
		turn: 0,
		width: 15,
	},
	{
		id: "desktop-polo",
		name: "Desktop Polo",
		color: "#5f84a6",
		x: -16.5,
		z: 46.5,
		turn: 0.18,
		width: 10,
	},
	{
		id: "geocode",
		name: "Géocode",
		color: "#5b8a74",
		x: 16.5,
		z: 46.5,
		turn: -0.18,
		width: 10,
	},
	{
		id: "carfinder",
		name: "CarFinder",
		color: "#9c3f31",
		x: -29.5,
		z: 50.5,
		turn: 0.42,
		width: 10,
	},
	{
		id: "systeme-solaire",
		name: "Système solaire",
		color: "#b08a48",
		x: 29.5,
		z: 50.5,
		turn: -0.42,
		width: 10,
	},
];

/** Distance entre le centre d'un stand et sa place de parking. */
export const SPOT_DISTANCE = 7.6;
export const LIGHTHOUSE_SPOT = { x: 0, z: -129 };

export const GARAGE_SPOT = { x: -66, z: 24 };
/** Où sont exposées les deux voitures qu'on ne conduit pas. */
export const SHOWROOM = [
	{ x: -70.5, z: 17.5 },
	{ x: -70.5, z: 30.5 },
];

export type StationId = SectionId | "garage";

/** Les places où s'arrêter pour ouvrir une fiche. */
export const STATIONS: {
	id: StationId;
	name: string;
	x: number;
	z: number;
	reach: number;
}[] = [
	...STANDS.map(({ id, name, x, z, turn }) => ({
		id,
		name,
		x: x + Math.sin(turn) * SPOT_DISTANCE,
		z: z + Math.cos(turn) * SPOT_DISTANCE,
		reach: 3.6,
	})),
	{ id: "contact", name: "CV et contact", ...LIGHTHOUSE_SPOT, reach: 4.5 },
	{ id: "garage", name: "Garage", ...GARAGE_SPOT, reach: 3.6 },
];
