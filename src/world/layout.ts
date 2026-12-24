import { CatmullRomCurve3, Vector3 } from "three";
import type { SectionId } from "../content";
import { clamp } from "./noise";

// Plan de l'île, vu de dessus. x vers la droite, z vers le bas, y en altitude.

export type Surface = "asphalt" | "cobble" | "dirt" | "grass" | "sand";

export type RoadId =
	| "circuit"
	| "lane"
	| "lighthouse"
	| "tunnel"
	| "pass"
	| "street";

export interface Road {
	id: RoadId;
	curve: CatmullRomCurve3;
	width: number;
	surface: Surface;
	/** Inclinaison maximale dans les virages, en radians. */
	banking: number;
	/** Relief posé au-dessus des routes déjà présentes, pour les croisements. */
	lift: number;
}

const curve = (points: [number, number, number][], closed = false) =>
	new CatmullRomCurve3(
		points.map(([x, z, y]) => new Vector3(x, y, z)),
		closed,
		"centripetal",
	);

export const CIRCUIT_WIDTH = 9;

/** Du plus discret au plus important : au croisement, la dernière passe devant. */
export const ROADS: Road[] = [
	{
		// La route intérieure : elle fait le tour du massif et dessert les lieux.
		id: "lane",
		curve: curve([
			[-40, 66, 0],
			[-54, 50, 0.4],
			[-55, 18, 1.8],
			[-49, -14, 4],
			[-37, -50, 6.4],
			[0, -67, 5.4],
			[37, -50, 5],
			[49, -14, 4.2],
			[55, 18, 2.8],
			[54, 50, 0.8],
			[40, 66, 0],
		]),
		width: 6.5,
		surface: "dirt",
		banking: 0.03,
		lift: 0.06,
	},
	{
		// L'accès au phare, sur sa pointe rocheuse.
		id: "lighthouse",
		curve: curve([
			[0, -66, 5.4],
			[1, -88, 5.3],
			[-1, -112, 6.6],
			[0, -130, 7.4],
		]),
		width: 6.5,
		surface: "dirt",
		banking: 0,
		lift: 0.065,
	},
	{
		// La traversée du massif : tout droit, sous la montagne.
		id: "tunnel",
		curve: curve([
			[-49.5, -12, 4],
			[-40, -12.5, 4],
			[-24, -13, 4],
			[0, -13, 4],
			[24, -13, 4],
			[40, -12.5, 4.1],
			[49.5, -12, 4.2],
		]),
		width: 7,
		surface: "asphalt",
		banking: 0,
		lift: 0.03,
	},
	{
		// La route du col : elle monte, tourne en épingle et finit au belvédère.
		id: "pass",
		curve: curve([
			[-40, -44, 6.1],
			[-28, -47.5, 6.7],
			[-8, -53, 8],
			[12, -51, 9.5],
			[26, -43, 11],
			[31.5, -35.5, 12],
			[27, -30.5, 12.8],
			[19, -33.5, 13.5],
			[5, -39.5, 14.8],
			[-8, -38, 16],
			[-19, -31, 17],
		]),
		width: 5.6,
		surface: "asphalt",
		banking: 0.03,
		lift: 0.035,
	},
	{
		// La rue pavée du village, de la route intérieure au circuit.
		id: "street",
		curve: curve([
			[-38, -48, 6.3],
			[-47, -57, 7.3],
			[-57, -66, 7.6],
			[-69, -73, 7.6],
			[-84, -84, 7.2],
		]),
		width: 5.6,
		surface: "cobble",
		banking: 0,
		lift: 0.04,
	},
	{
		// Le circuit, qui longe la mer.
		id: "circuit",
		curve: curve(
			[
				[-45, 89, 0],
				[0, 91, 0],
				[45, 89, 0],
				[84, 72, 1],
				[103, 38, 3.2],
				[91, 6, 5.6],
				[102, -26, 8.2],
				[90, -62, 9],
				[56, -82, 7.4],
				[20, -90, 5.6],
				[-18, -88, 5.3],
				[-52, -100, 6.2],
				[-86, -86, 7.2],
				[-99, -56, 6.8],
				[-80, -32, 6],
				[-84, -6, 5.2],
				[-105, 18, 3],
				[-99, 54, 0.9],
				[-78, 78, 0],
			],
			true,
		),
		width: CIRCUIT_WIDTH,
		surface: "asphalt",
		banking: 0.07,
		lift: 0.08,
	},
];

export const roadById = (id: RoadId) =>
	ROADS.find((road) => road.id === id) as Road;

export const HILL = { x: 0, z: -20, radius: 41 };
export const PADDOCK = { x: 0, z: 62, width: 88, depth: 30, y: 0 };
export const GARAGE = { x: -76, z: 24, y: 1.6 };
export const HANDBALL = { x: 75, z: 40, width: 25, depth: 14, y: 2.6 };
export const TENNIS = { x: 73, z: 21, width: 24, depth: 12, y: 2.6 };
export const VILLAGE = { x: -57, z: -66, y: 7.5 };
export const LIGHTHOUSE = { x: 0, z: -141, y: 7.4 };
export const VIEWPOINT = { x: -23, z: -26, y: 17.1 };
/** Le quai du port de plaisance, au sud, derrière la ligne droite. */
export const HARBOUR = { x: 42, z: 106, halfWidth: 21, halfDepth: 4, y: 0.3 };

export const START = { x: 0, z: 70, yaw: Math.PI };

/** La calanque : un bras de mer qui passe sous le circuit, d'où le pont. */
export const COVE = {
	from: { x: -118, z: -21 },
	to: { x: -70, z: -18 },
	width: 8.5,
};

/** Tronçons particuliers du réseau, donnés par une zone du plan. */
export const isBridge = (road: RoadId, x: number, z: number) =>
	road === "circuit" && x < -60 && z > -33 && z < -6;
export const isTunnel = (road: RoadId, x: number) =>
	road === "tunnel" && Math.abs(x) < 31;

// La côte suit le circuit à distance, avec une avancée pour le phare.
export const COAST_STEPS = 160;
const coast = (() => {
	const samples = roadById("circuit").curve.getSpacedPoints(500);
	const raw = Array.from({ length: COAST_STEPS }, (_, i) => {
		const angle = (i / COAST_STEPS) * Math.PI * 2 - Math.PI;
		let reach = 0;
		for (const { x, z } of samples) {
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

/** Falaises au nord et à l'est, plages ailleurs. 0 : plage, 1 : falaise. */
export function cliffAt(angle: number) {
	const bump = (center: number, width: number) => {
		const gap = Math.atan2(Math.sin(angle - center), Math.cos(angle - center));
		return Math.exp(-((gap / width) ** 4));
	};
	return clamp(
		bump(-0.62, 0.52) + bump(-Math.PI / 2, 0.24) + bump(-2.42, 0.42),
	);
}

export interface Zone {
	name: string;
	x: number;
	z: number;
	halfWidth: number;
	halfDepth: number;
	/** Altitude du terrain aplani, s'il l'est. */
	pad?: { y: number; halfWidth: number; halfDepth: number };
}

/** Les lieux nommés, aussi gardés libres d'arbres. */
export const ZONES: Zone[] = [
	{
		name: "Paddock",
		x: 0,
		z: 61,
		halfWidth: 46,
		halfDepth: 25,
		pad: { y: PADDOCK.y, halfWidth: 46, halfDepth: 25 },
	},
	{
		name: "Garage",
		x: -73,
		z: 24,
		halfWidth: 17,
		halfDepth: 15,
		pad: { y: GARAGE.y, halfWidth: 15.5, halfDepth: 13 },
	},
	{
		name: "Terrains de sport",
		x: 74,
		z: 31,
		halfWidth: 16,
		halfDepth: 20,
		pad: { y: TENNIS.y, halfWidth: 13.5, halfDepth: 17 },
	},
	{
		name: "Village",
		x: -57,
		z: -68,
		halfWidth: 24,
		halfDepth: 22,
		pad: { y: VILLAGE.y, halfWidth: 19, halfDepth: 16 },
	},
	{
		name: "Phare",
		x: 0,
		z: -137,
		halfWidth: 17,
		halfDepth: 19,
		pad: { y: LIGHTHOUSE.y, halfWidth: 6, halfDepth: 9 },
	},
	{
		name: "Belvédère",
		x: VIEWPOINT.x,
		z: VIEWPOINT.z,
		halfWidth: 9,
		halfDepth: 8,
		pad: { y: VIEWPOINT.y, halfWidth: 5, halfDepth: 5 },
	},
	{
		name: "Port",
		x: HARBOUR.x,
		z: 107,
		halfWidth: 25,
		halfDepth: 10,
	},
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
export const LIGHTHOUSE_SPOT = { x: 0, z: -131 };

export const GARAGE_SPOT = { x: -66, z: 24 };
/** Où sont exposées les deux voitures qu'on ne conduit pas. */
export const SHOWROOM = [
	{ x: -70.5, z: 17.5 },
	{ x: -70.5, z: 30.5 },
];

export type StationId = SectionId | "garage";

export interface Station {
	id: StationId;
	name: string;
	x: number;
	z: number;
	reach: number;
	/** Orientation de la place, pour la dessiner au sol. */
	turn: number;
	color: string;
}

/** Les places où s'arrêter pour ouvrir une fiche. */
export const STATIONS: Station[] = [
	...STANDS.map(({ id, name, x, z, turn, color }) => ({
		id,
		name,
		x: x + Math.sin(turn) * SPOT_DISTANCE,
		z: z + Math.cos(turn) * SPOT_DISTANCE,
		reach: 3.6,
		turn,
		color,
	})),
	{
		id: "contact",
		name: "CV et contact",
		...LIGHTHOUSE_SPOT,
		reach: 4.5,
		turn: 0,
		color: "#9c3f31",
	},
	{
		id: "garage",
		name: "Garage",
		...GARAGE_SPOT,
		reach: 3.6,
		turn: Math.PI / 2,
		color: "#343b40",
	},
];
