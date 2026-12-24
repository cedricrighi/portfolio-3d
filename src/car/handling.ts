import type { CarInput } from "../input";
import type { Surface } from "../world/layout";
import { clamp, lerp } from "../world/noise";
import { GROUND, TUNING, type Tuning } from "./tuning";

// Une conduite arcade qui garde les sensations d'une vraie voiture : couple qui
// baisse avec la vitesse, boîte automatique, limite d'adhérence, transferts de
// charge. Le dérapage est assisté : il se tient, se contre-braque et se referme.

const GRAVITY = 9.81;
export const IDLE = 850;
export const REDLINE = 5600;
const SHIFT_UP = 4900;
const SHIFT_DOWN = 2150;
/** Pause à l'arrêt avant de passer la marche arrière en freinant. */
const REVERSE_DELAY = 0.22;
/** Sous cette vitesse, pas de dérapage. */
const DRIFT_MIN = 5.5;

export interface CarDynamics {
	/** Vitesse vers l'avant et vers la gauche de la voiture. */
	forward: number;
	lateral: number;
	yawRate: number;
	/** Commandes adoucies : pédales et volant ne bougent pas d'un coup. */
	steer: number;
	throttle: number;
	/** Angle réel des roues avant. */
	wheelAngle: number;
	/** Sens du dérapage en cours : 1 à droite, -1 à gauche, 0 sinon. */
	driftSide: number;
	slip: number;
	/** Adhérence retrouvée après un dérapage, de 0 à 1. */
	hold: number;
	/** Accélérations ressenties, pour les suspensions et la caméra. */
	acceleration: number;
	cornering: number;
	/** 0 pour la marche arrière, puis 1, 2, 3… */
	gear: number;
	rpm: number;
	shift: number;
	/** Temps passé à l'arrêt, frein appuyé. */
	stopped: number;
	surface: Surface;
	/** Pente sous la voiture, vers l'avant et vers la gauche. */
	slope: { forward: number; side: number };
	airborne: boolean;
	/** Force du dernier choc, qui s'efface en une fraction de seconde. */
	impact: number;
}

export const restingCar = (): CarDynamics => ({
	forward: 0,
	lateral: 0,
	yawRate: 0,
	steer: 0,
	throttle: 0,
	wheelAngle: 0,
	driftSide: 0,
	slip: 0,
	hold: 1,
	acceleration: 0,
	cornering: 0,
	gear: 1,
	rpm: IDLE,
	shift: 0,
	stopped: 0,
	surface: "asphalt",
	slope: { forward: 0, side: 0 },
	airborne: false,
	impact: 0,
});

const approach = (value: number, target: number, step: number) =>
	value < target
		? Math.min(target, value + step)
		: Math.max(target, value - step);
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Pédales et volant progressifs, même avec un clavier. */
function smoothInput(
	car: CarDynamics,
	input: CarInput,
	sensitivity: number,
	response: number,
	dt: number,
) {
	const same = input.throttle * car.throttle >= 0;
	const pedal = input.throttle === 0 || !same ? 9 : 3.6;
	car.throttle = approach(car.throttle, input.throttle, pedal * dt);

	const pace = clamp(Math.abs(car.forward) / 26);
	const returning = Math.abs(input.steer) < Math.abs(car.steer);
	// Vif au parking, plus posé à haute vitesse ; le retour au centre est rapide.
	const rate = returning
		? lerp(5.2, 4.2, pace)
		: lerp(3.7, 2.3, pace) * sensitivity * (response / 9);
	car.steer = approach(car.steer, input.steer, rate * dt);
}

const rpmIn = (tuning: Tuning, gear: number, speed: number) =>
	IDLE +
	(speed / (gear === 0 ? tuning.gears[0] : tuning.gears[gear - 1])) *
		(REDLINE - IDLE);

/** Boîte automatique : choisit le rapport et fait suivre le régime. */
function stepGearbox(car: CarDynamics, tuning: Tuning, dt: number) {
	const speed = Math.abs(car.forward);
	car.shift = Math.max(0, car.shift - dt);
	if (car.forward < -0.3) car.gear = 0;
	else if (car.gear === 0) car.gear = 1;
	else {
		const now = rpmIn(tuning, car.gear, speed);
		if (now > SHIFT_UP && car.gear < tuning.gears.length) {
			car.gear += 1;
			car.shift = tuning.shiftTime;
		} else if (now < SHIFT_DOWN && car.gear > 1) car.gear -= 1;
	}
	const push = Math.abs(car.throttle);
	// Au démarrage le moteur monte avant la voiture, et en glisse il s'emballe.
	const launch = push * clamp(1 - speed / 3.5) * 1300;
	const flare = car.driftSide && car.throttle > 0 ? 700 : 0;
	const free = car.airborne && car.throttle > 0 ? 1500 : 0;
	const target = Math.min(
		REDLINE,
		rpmIn(tuning, car.gear, speed) + launch + flare + free,
	);
	car.rpm += (target - car.rpm) * ease(car.shift > 0 ? 8 : 13, dt);
}

/** Accélération du moteur : franche en bas, puis de plus en plus courte. */
function drive(car: CarDynamics, tuning: Tuning, grip: number) {
	const ratio = Math.max(0, car.forward) / tuning.maxSpeed;
	const punch = tuning.acceleration * (1 - 0.62 * ratio ** 0.8);
	// Près de la vitesse maximale, l'air mange ce qui reste.
	const fade = ratio >= 1 ? 0 : 1 - ratio ** 7;
	// Couple coupé pendant le passage, puis rendu progressivement.
	const cut = car.shift > 0 ? 0.18 : 1;
	return Math.min(punch * fade * cut, GRAVITY * grip * 0.92) * car.throttle;
}

function stepSpeed(car: CarDynamics, tuning: Tuning, dt: number) {
	const ground = GROUND[car.surface];
	const slope = -GRAVITY * car.slope.forward * 0.72;
	const { throttle } = car;
	let force = slope;

	if (throttle > 0) {
		car.stopped = 0;
		force +=
			car.forward < -0.2
				? tuning.braking * ground.grip * throttle
				: drive(car, tuning, ground.grip);
	} else if (throttle < 0) {
		if (car.forward > 0.25) {
			const stop = tuning.braking * (0.35 + 0.65 * ground.grip) * throttle * dt;
			car.forward = Math.max(0, car.forward + stop);
			car.stopped = 0;
		} else {
			// Frein tenu à l'arrêt : la marche arrière s'enclenche après un temps.
			car.stopped += dt;
			if (car.stopped < REVERSE_DELAY) {
				car.forward = 0;
				return;
			}
			const ratio = -car.forward / tuning.maxReverse;
			force += 3.6 * throttle * Math.max(0, 1 - ratio * ratio) * ground.grip;
		}
	} else car.stopped = 0;

	car.forward += force * dt;

	// Frein moteur, roulement et sol meuble, toujours opposés au mouvement.
	const speed = Math.abs(car.forward);
	const engine =
		throttle === 0 ? 0.6 + 1.15 * clamp((car.rpm - IDLE) / 3500) : 0;
	const drag = ground.drag + engine + ground.churn * speed;
	const parked = throttle === 0 && speed < 0.6;
	car.forward = approach(car.forward, 0, (parked ? 6 : drag) * dt);
}

/** Lance, garde ou termine le dérapage. */
function updateDriftSide(car: CarDynamics, input: CarInput) {
	const speed = Math.hypot(car.forward, car.lateral);
	const possible =
		input.drift &&
		input.throttle >= 0 &&
		!car.airborne &&
		car.forward > 0 &&
		speed > (car.driftSide ? 4 : DRIFT_MIN);
	if (!possible) {
		if (car.driftSide) car.hold = 0;
		car.driftSide = 0;
	} else if (!car.driftSide && Math.abs(input.steer) > 0.15) {
		car.driftSide = Math.sign(input.steer);
		car.slip = Math.atan2(car.lateral, car.forward) * car.driftSide;
	}
}

/**
 * L'arrière glisse jusqu'à l'angle voulu, puis la direction serre ou élargit la
 * trajectoire. Contre-braquer referme l'angle : pas de tête-à-queue.
 */
function stepDrift(car: CarDynamics, tuning: Tuning, dt: number) {
	const side = car.driftSide;
	const ground = GROUND[car.surface];
	let speed = Math.hypot(car.forward, car.lateral);
	// Les roues arrière poussent encore, mais la glisse coûte de la vitesse.
	const push =
		car.throttle > 0
			? tuning.acceleration * 0.62 * car.throttle * ground.grip
			: 0;
	const scrub =
		1.2 + 7.4 * Math.sin(Math.max(0, car.slip)) * (speed / 18) ** 1.4;
	const slope = -GRAVITY * car.slope.forward * 0.6;
	speed = Math.max(
		0,
		speed + (push - scrub - ground.churn * speed * 0.5 + slope) * dt,
	);

	const lean = car.steer * side;
	const wanted = tuning.driftAngle * (1 + (lean > 0 ? 0.12 : 0.75) * lean);
	const before = car.slip;
	car.slip += (wanted - car.slip) * ease(tuning.driftEntry, dt);
	const opening = (car.slip - before) / dt;

	// Le rayon dépend de la vitesse et de l'adhérence, comme en virage normal.
	const tight = lerp(0.34, 1.08, clamp((lean + 1) / 2));
	const limit = (tuning.cornering * lerp(0.72, 1, ground.grip)) / speed;
	const turn = Math.min(limit * tight, 1.9);
	car.yawRate = -side * (turn + opening);
	car.forward = Math.cos(car.slip) * speed;
	// La voiture pivote autour de son train avant, pas de son centre.
	car.lateral =
		side * (Math.sin(car.slip) * speed + opening * tuning.axle * 0.55);
	car.wheelAngle +=
		(clamp(-side * -car.slip * 0.8 + car.steer * 0.25, -0.6, 0.6) -
			car.wheelAngle) *
		ease(9, dt);
	car.hold = 0;
}

function stepGrip(car: CarDynamics, tuning: Tuning, dt: number) {
	const ground = GROUND[car.surface];
	const speed = Math.abs(car.forward);
	stepSpeed(car, tuning, dt);

	// Braquage réduit avec la vitesse, puis limité par ce que tiennent les pneus.
	const lock = tuning.lock / (1 + (speed / 13) ** 1.6);
	const angle = car.steer * lock;
	car.wheelAngle += (angle - car.wheelAngle) * ease(20, dt);
	const ideal = (car.forward * Math.tan(car.wheelAngle)) / (tuning.axle * 2);
	const holdable =
		(tuning.cornering * lerp(0.35, 1, ground.grip)) / Math.max(speed, 2);
	// Au-delà de la limite, les pneus avant saturent en douceur : sous-virage.
	const wanted = -holdable * Math.tanh(ideal / holdable);
	car.yawRate += (wanted - car.yawRate) * ease(tuning.response, dt);

	car.hold += (1 - car.hold) * ease(2.6, dt);
	const grip = tuning.grip * ground.grip * lerp(0.3, 1, car.hold);
	// En roulant sans glisser, c'est l'essieu arrière qui suit la trajectoire.
	const tracking = car.yawRate * tuning.axle * clamp(1 - speed / 16);
	const lateral = tracking + (car.lateral - tracking) * Math.exp(-grip * dt);
	// La glisse qui se résorbe redonne de l'élan.
	if (car.throttle > 0 && car.forward > 0 && car.forward < tuning.maxSpeed)
		car.forward +=
			Math.max(0, Math.abs(car.lateral) - Math.abs(lateral)) * 0.55;
	car.lateral =
		lateral - GRAVITY * car.slope.side * (1 - ground.grip * 0.9) * dt;
}

export function stepCar(
	car: CarDynamics,
	input: CarInput,
	tuning: Tuning,
	sensitivity: number,
	dt: number,
) {
	const before = car.forward;
	smoothInput(car, input, sensitivity, tuning.response, dt);
	stepGearbox(car, tuning, dt);
	updateDriftSide(car, input);
	if (car.airborne) {
		// En l'air, plus rien ne pousse ni ne tourne : l'élan seul.
		car.yawRate *= Math.exp(-0.6 * dt);
		car.driftSide = 0;
	} else if (car.driftSide) stepDrift(car, tuning, dt);
	else stepGrip(car, tuning, dt);

	car.acceleration +=
		((car.forward - before) / dt - car.acceleration) * ease(14, dt);
	car.cornering += (car.yawRate * car.forward - car.cornering) * ease(12, dt);
	car.impact *= Math.exp(-5 * dt);
}

export const isSliding = (car: CarDynamics) =>
	!car.airborne &&
	(car.driftSide !== 0 || Math.abs(car.lateral) > 2.4) &&
	Math.abs(car.forward) > 2;

/** Vitesse affichée, en km/h. */
export const speedOf = (car: CarDynamics) =>
	Math.hypot(car.forward, car.lateral) * 3.6;

export const tuningOf = (id: keyof typeof TUNING) => TUNING[id];
