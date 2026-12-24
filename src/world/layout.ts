import { CatmullRomCurve3, Vector3 } from "three";

export const ISLAND_RADIUS = 92;
export const ROAD_WIDTH = 9;

/** Boucle d'essai : ligne droite, courbes rapides et épingle. */
export const road = new CatmullRomCurve3(
	[
		[-38, -58],
		[0, -62],
		[40, -56],
		[66, -30],
		[56, 0],
		[26, 8],
		[20, 30],
		[44, 48],
		[24, 68],
		[-14, 62],
		[-30, 38],
		[-62, 26],
		[-68, -20],
	].map(([x, z]) => new Vector3(x, 0, z)),
	true,
	"centripetal",
);

const start = road.getPointAt(0.03);
const ahead = road.getTangentAt(0.03);
export const START = {
	x: start.x,
	z: start.z,
	yaw: Math.atan2(ahead.x, ahead.z),
};

const samples = road.getSpacedPoints(300);
export const distanceToRoad = (x: number, z: number) =>
	Math.min(...samples.map((p) => Math.hypot(p.x - x, p.z - z)));

/** Hasard reproductible : le décor est le même à chaque visite. */
export function seededRandom(seed: number) {
	let state = seed;
	return () => {
		state = (state * 16807) % 2147483647;
		return state / 2147483647;
	};
}
