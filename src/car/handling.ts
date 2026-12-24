import type { CarInput } from "../input";

// Tous les réglages de conduite sont ici. Unités : mètres, secondes, radians.
export const HANDLING = {
	maxSpeed: 22.3,
	maxReverse: 8,
	acceleration: 5,
	braking: 30,
	reverseAcceleration: 5,
	coasting: 5,
	/** Rotation (rad/s) à basse puis à haute vitesse. */
	turnSlow: 2.5,
	turnFast: 1.55,
	/** Vitesse à partir de laquelle la voiture tourne à plein. */
	fullTurnSpeed: 6,
	/** Vitesse à laquelle la glisse latérale s'éteint, en temps normal puis en sortie de dérapage. */
	grip: 9,
	exitGrip: 4,
	gripRecovery: 4,
	/** Part de la glisse rendue en vitesse à la sortie du dérapage. */
	driftBoost: 0.9,
	/** Dérapage : il se tient tout seul, la direction ne fait que serrer ou élargir. */
	driftMinSpeed: 5,
	driftMaxSpeed: 19,
	driftAcceleration: 4,
	driftAngle: 0.52,
	driftTurnWide: 0.35,
	driftTurnNeutral: 1.05,
	driftTurnTight: 1.9,
};

export interface CarDynamics {
	/** Vitesse vers l'avant et vers la gauche de la voiture. */
	forward: number;
	lateral: number;
	yawRate: number;
	steer: number;
	grip: number;
	/** Sens du dérapage en cours : 1 à droite, -1 à gauche, 0 sinon. */
	driftSide: number;
	slip: number;
	acceleration: number;
}

export const restingCar = (): CarDynamics => ({
	forward: 0,
	lateral: 0,
	yawRate: 0,
	steer: 0,
	grip: HANDLING.grip,
	driftSide: 0,
	slip: 0,
	acceleration: 0,
});

const approach = (value: number, target: number, step: number) =>
	value < target
		? Math.min(target, value + step)
		: Math.max(target, value - step);

/** Lance, garde ou termine le dérapage. */
function updateDriftSide(car: CarDynamics, input: CarInput) {
	const possible =
		input.drift &&
		input.throttle >= 0 &&
		car.forward > (car.driftSide ? 4 : HANDLING.driftMinSpeed);
	if (!possible) {
		if (car.driftSide) car.grip = HANDLING.exitGrip;
		car.driftSide = 0;
	} else if (!car.driftSide && Math.abs(input.steer) > 0.15) {
		car.driftSide = Math.sign(input.steer);
		car.slip = Math.atan2(car.lateral, car.forward) * car.driftSide;
	}
}

/** Pendant le dérapage, l'angle et la trajectoire sont guidés : pas de tête-à-queue. */
function stepDrift(car: CarDynamics, input: CarInput, dt: number) {
	const h = HANDLING;
	const side = car.driftSide;
	let speed = Math.hypot(car.forward, car.lateral);
	speed =
		input.throttle > 0
			? approach(speed, h.driftMaxSpeed, h.driftAcceleration * dt)
			: approach(speed, 0, h.coasting * dt);

	const slipBefore = car.slip;
	car.slip += (h.driftAngle - car.slip) * (1 - Math.exp(-5 * dt));
	const lean = car.steer * side;
	const turn =
		lean > 0
			? h.driftTurnNeutral + (h.driftTurnTight - h.driftTurnNeutral) * lean
			: h.driftTurnNeutral + (h.driftTurnNeutral - h.driftTurnWide) * lean;

	car.yawRate = -side * (turn + (car.slip - slipBefore) / dt);
	car.forward = Math.cos(car.slip) * speed;
	car.lateral = side * Math.sin(car.slip) * speed;
}

export function stepCar(car: CarDynamics, input: CarInput, dt: number) {
	const before = car.forward;
	car.steer += (input.steer - car.steer) * (1 - Math.exp(-9 * dt));
	updateDriftSide(car, input);
	if (car.driftSide) stepDrift(car, input, dt);
	else stepGrip(car, input.throttle, dt);
	car.acceleration +=
		((car.forward - before) / dt - car.acceleration) * (1 - Math.exp(-8 * dt));
}

function stepGrip(car: CarDynamics, throttle: number, dt: number) {
	const h = HANDLING;

	if (throttle > 0) {
		if (car.forward < 0) car.forward += h.braking * throttle * dt;
		else {
			const ratio = car.forward / h.maxSpeed;
			car.forward +=
				h.acceleration * throttle * Math.max(0, 1 - ratio * ratio) * dt;
		}
	} else if (throttle < 0) {
		if (car.forward > 0.3)
			car.forward = Math.max(0, car.forward + h.braking * throttle * dt);
		else
			car.forward = Math.max(
				-h.maxReverse,
				car.forward + h.reverseAcceleration * throttle * dt,
			);
	} else car.forward = approach(car.forward, 0, h.coasting * dt);

	const speed = Math.abs(car.forward);
	const pace = Math.min(1, speed / h.maxSpeed);
	const turn = h.turnSlow + (h.turnFast - h.turnSlow) * pace;
	const target =
		-car.steer *
		Math.sign(car.forward) *
		Math.min(1, speed / h.fullTurnSpeed) *
		turn;
	car.yawRate += (target - car.yawRate) * (1 - Math.exp(-10 * dt));

	car.grip += (h.grip - car.grip) * (1 - Math.exp(-h.gripRecovery * dt));
	const lateral = car.lateral * Math.exp(-car.grip * dt);
	if (throttle > 0 && car.forward > 0)
		car.forward = Math.min(
			h.maxSpeed,
			car.forward + (Math.abs(car.lateral) - Math.abs(lateral)) * h.driftBoost,
		);
	car.lateral = lateral;
}

export const isSliding = (car: CarDynamics) => Math.abs(car.lateral) > 2.6;
