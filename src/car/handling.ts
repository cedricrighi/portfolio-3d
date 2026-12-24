import type { CarInput } from "../input";

// Tous les réglages de conduite sont ici. Unités : mètres, secondes, radians.
export const HANDLING = {
	maxSpeed: 25,
	maxReverse: 8,
	acceleration: 15,
	braking: 30,
	reverseAcceleration: 9,
	coasting: 5,
	/** Rotation (rad/s) à basse puis à haute vitesse. */
	turnSlow: 2.5,
	turnFast: 1.55,
	/** Vitesse à partir de laquelle la voiture tourne à plein. */
	fullTurnSpeed: 6,
	/** Vitesse à laquelle la glisse latérale s'éteint. */
	grip: 9,
	driftGrip: 1.7,
	/** Retour de l'adhérence après un dérapage. */
	gripRecovery: 2.6,
	driftTurn: 1.5,
	/** Angle de glisse (rad) au-delà duquel la voiture ne pivote plus : évite le tête-à-queue. */
	maxSlip: 0.8,
	driftBraking: 2.5,
	/** Part de la glisse rendue en vitesse à la sortie du dérapage. */
	driftBoost: 0.8,
};

export interface CarDynamics {
	/** Vitesse vers l'avant et vers la gauche de la voiture. */
	forward: number;
	lateral: number;
	yawRate: number;
	steer: number;
	grip: number;
	acceleration: number;
}

export const restingCar = (): CarDynamics => ({
	forward: 0,
	lateral: 0,
	yawRate: 0,
	steer: 0,
	grip: HANDLING.grip,
	acceleration: 0,
});

const approach = (value: number, target: number, step: number) =>
	value < target
		? Math.min(target, value + step)
		: Math.max(target, value - step);

export function stepCar(car: CarDynamics, input: CarInput, dt: number) {
	const h = HANDLING;
	const before = car.forward;
	const beforeTotal = Math.hypot(car.forward, car.lateral);
	const { throttle, drift } = input;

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

	if (drift) car.forward = approach(car.forward, 0, h.driftBraking * dt);

	car.steer += (input.steer - car.steer) * (1 - Math.exp(-9 * dt));

	const speed = Math.abs(car.forward);
	const pace = Math.min(1, speed / h.maxSpeed);
	const turn = h.turnSlow + (h.turnFast - h.turnSlow) * pace;
	// Vitesse vers la gauche = la voiture a pivoté à droite (yawRate négatif).
	const slip = Math.atan2(car.lateral, speed) * Math.sign(-car.steer) * -1;
	const hold = Math.min(1, Math.max(0, (h.maxSlip - slip) / 0.45));
	const target =
		-car.steer *
		Math.sign(car.forward) *
		Math.min(1, speed / h.fullTurnSpeed) *
		turn *
		(drift ? h.driftTurn * hold : 1);
	car.yawRate += (target - car.yawRate) * (1 - Math.exp(-10 * dt));

	car.grip =
		drift && speed > 4
			? h.driftGrip
			: car.grip + (h.grip - car.grip) * (1 - Math.exp(-h.gripRecovery * dt));
	const lateral = car.lateral * Math.exp(-car.grip * dt);
	if (throttle > 0 && car.forward > 0)
		car.forward = Math.min(
			h.maxSpeed,
			car.forward + (Math.abs(car.lateral) - Math.abs(lateral)) * h.driftBoost,
		);
	car.lateral = lateral;
	// La glisse conserve l'élan, elle n'en crée pas.
	if (drift && beforeTotal > 4) {
		const excess = beforeTotal / Math.hypot(car.forward, car.lateral);
		if (excess < 1) {
			car.forward *= excess;
			car.lateral *= excess;
		}
	}

	car.acceleration +=
		((car.forward - before) / dt - car.acceleration) * (1 - Math.exp(-8 * dt));
}

export const isSliding = (car: CarDynamics) => Math.abs(car.lateral) > 2.6;
