import { clamp } from "../world/noise";

// La caisse repose sur quatre ressorts amortis, un par roue. Le sol pousse les
// roues, les ressorts poussent la caisse : un rebord se sent sans la projeter.

const GRAVITY = 9.81;
/** En l'air, on retombe un peu plus vite : l'île n'est pas un tremplin. */
const FALL = 15;
/** Raideur et amortissement, par unité de masse (environ 1,9 Hz). */
const STIFFNESS = 145;
const DAMPING = 15.5;
/** Débattement avant la butée, à la compression puis à la détente (m). */
const BUMP = 0.11;
const DROOP = 0.12;
/** Vitesse verticale d'un choc que l'amortisseur transmet à la caisse (m/s). */
const HARSHNESS = 1.6;
/** Élan vertical gardé en quittant le sol (m/s). */
const MAX_LEAP = 2;
const SUBSTEPS = 4;
/** Un sol plus haut que ça sous une roue est un mur, pas une marche (m). */
const WALL = 0.9;

/** Le pneu touche une arête avant son centre : son rayon arrondit la marche. */
const ENVELOPE = [-0.28, -0.2, -0.1, 0, 0.1, 0.2, 0.28];

export interface Chassis {
	ready: boolean;
	y: number;
	speed: number;
	/** Pentes de la caisse, vers l'avant et vers la gauche, et leurs vitesses. */
	pitch: number;
	pitchSpeed: number;
	roll: number;
	rollSpeed: number;
	/** Vitesse verticale moyenne du sol qui défile sous la voiture. */
	climb: number;
	/** Sol sous chaque roue : avant gauche, avant droite, arrière gauche, droite. */
	ground: number[];
	/** Position de chaque roue par rapport à la caisse. */
	travel: number[];
	/** Pente du terrain, lissée, pour la conduite. */
	slope: { forward: number; side: number };
	/** Temps passé sans qu'aucune roue ne porte. */
	air: number;
}

export const restingChassis = (): Chassis => ({
	ready: false,
	y: 0,
	speed: 0,
	pitch: 0,
	pitchSpeed: 0,
	roll: 0,
	rollSpeed: 0,
	climb: 0,
	ground: [0, 0, 0, 0],
	travel: [0, 0, 0, 0],
	slope: { forward: 0, side: 0 },
	air: 0,
});

/** Hauteur à laquelle le sol porte un pneu de rayon donné. */
export function tyreHeight(
	heightAt: (ahead: number) => number,
	radius: number,
) {
	let height = Number.NEGATIVE_INFINITY;
	for (const share of ENVELOPE) {
		const reach = share * (radius / 0.31);
		const lift = Math.sqrt(radius * radius - reach * reach) - radius;
		height = Math.max(height, heightAt(reach) + lift);
	}
	return height;
}

/**
 * Avance la caisse d'un pas.
 * @param contacts hauteur du sol sous chaque roue
 * @param places position des roues : vers l'avant et vers la gauche
 * @returns vitesse de l'atterrissage, 0 sinon
 */
export function stepChassis(
	car: Chassis,
	contacts: number[],
	places: [number, number][],
	dt: number,
) {
	const [[front, side], , [rear]] = places;
	const base = front - rear;
	const under = (i: number) =>
		car.y + car.pitch * places[i][0] + car.roll * places[i][1];
	// Un mur sous une roue ne la soulève pas : la carrosserie s'en occupe.
	const next = contacts.map((height, i) =>
		car.ready && height - under(i) > WALL ? car.ground[i] : height,
	);
	const [fl, fr, rl, rr] = next;
	const pitch = (fl + fr - rl - rr) / 2 / base;
	const roll = (fl + rl - fr - rr) / 4 / side;
	if (!car.ready) {
		Object.assign(car, restingChassis(), {
			ready: true,
			y: (rl + rr) / 2 - pitch * rear,
			pitch,
			roll,
			ground: next,
			slope: { forward: pitch, side: roll },
		});
		return 0;
	}

	const rising = next.map((height, i) =>
		clamp((height - car.ground[i]) / dt, -14, 14),
	);
	const mean = rising.reduce((sum, value) => sum + value, 0) / 4;
	car.climb += (mean - car.climb) * (1 - Math.exp(-11 * dt));
	const settle = 1 - Math.exp(-12 * dt);
	car.slope.forward += (pitch - car.slope.forward) * settle;
	car.slope.side += (roll - car.slope.side) * settle;

	const flying = car.air > 0.05;
	const h = dt / SUBSTEPS;
	const spreadFront = (2 * front * front + 2 * rear * rear) / 4;
	const spreadSide = side * side;
	let touching = false;
	for (let n = 1; n <= SUBSTEPS; n++) {
		let [lift, nose, lean] = [0, 0, 0];
		for (let i = 0; i < 4; i++) {
			const [ahead, across] = places[i];
			const height = car.ground[i] + ((next[i] - car.ground[i]) * n) / SUBSTEPS;
			const gap = height - under(i);
			let push = -FALL;
			if (gap > -DROOP) {
				touching = true;
				const wheel =
					car.climb + clamp(rising[i] - car.climb, -HARSHNESS, HARSHNESS);
				const body =
					car.speed + car.pitchSpeed * ahead + car.rollSpeed * across;
				// Un pneu pousse, il ne tire jamais.
				push = Math.max(
					-GRAVITY,
					Math.min(gap, BUMP) * STIFFNESS + (wheel - body) * DAMPING,
				);
			}
			lift += push / 4;
			nose += (push * ahead) / 4 / spreadFront;
			lean += (push * across) / 4 / spreadSide;
		}
		car.speed += lift * h;
		car.pitchSpeed += nose * h;
		car.rollSpeed += lean * h;
		if (!touching) {
			car.speed = Math.min(car.speed, MAX_LEAP);
			// Sans appui, la caisse garde à peu près son assiette.
			car.pitchSpeed *= Math.exp(-3 * h);
			car.rollSpeed *= Math.exp(-5 * h);
		}
		car.y += car.speed * h;
		car.pitch += car.pitchSpeed * h;
		car.roll += car.rollSpeed * h;
	}

	// Butée : on remonte la caisse sans lui donner d'élan.
	const gaps = next.map((height, i) => height - under(i));
	const soft = 1 - Math.exp(-24 * dt);
	const [a, b, c, d] = gaps.map((gap) => Math.max(0, gap - BUMP) * soft);
	const worst = Math.max(a, b, c, d);
	if (worst > 0) {
		car.y += (a + b + c + d) / 4;
		car.pitch += (a + b - c - d) / 2 / base;
		car.roll += (a + c - b - d) / 4 / side;
		car.speed = Math.max(car.speed, Math.min(car.climb, 9));
	}
	car.ground = next;
	car.travel = next.map((height, i) => clamp(height - under(i), -DROOP, BUMP));
	car.air = touching ? 0 : car.air + dt;
	return flying && touching ? Math.max(0, car.climb - car.speed) : 0;
}
