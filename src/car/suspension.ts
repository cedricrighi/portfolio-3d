import { clamp } from "../world/noise";
import type { CarDynamics } from "./handling";
import { GROUND, type Tuning } from "./tuning";

// Suspensions visuelles : ressorts et amortisseurs, à pas fixe pour donner le
// même mouvement à 30 comme à 120 images par seconde.

interface Spring {
	value: number;
	speed: number;
}

export interface Pose {
	pitch: Spring;
	roll: Spring;
	heave: Spring;
	/** Débattement de chaque roue par rapport à la caisse. */
	wheels: Spring[];
	left: number;
	distance: number;
}

const still = (): Spring => ({ value: 0, speed: 0 });
export const restingPose = (): Pose => ({
	pitch: still(),
	roll: still(),
	heave: still(),
	wheels: [still(), still(), still(), still()],
	left: 0,
	distance: 0,
});

const STEP = 1 / 240;

function pull(
	spring: Spring,
	target: number,
	stiffness: number,
	damping: number,
) {
	spring.speed +=
		((target - spring.value) * stiffness - spring.speed * damping) * STEP;
	spring.value += spring.speed * STEP;
}

/**
 * @param travel écart du sol sous chaque roue avec le plan de la voiture
 * @param landing vitesse verticale encaissée au dernier contact
 */
export function stepSuspension(
	pose: Pose,
	car: CarDynamics,
	tuning: Tuning,
	travel: number[],
	landing: number,
	delta: number,
) {
	const { body } = tuning;
	const speed = Math.abs(car.forward);
	pose.distance += speed * delta;
	const { rough } = GROUND[car.surface];
	const shake = car.airborne ? 0 : rough * clamp(speed / 9);
	pose.heave.speed -= landing * 0.28;
	pose.pitch.speed += car.impact * 0.02;

	const wantedPitch = clamp(-car.acceleration * body.pitch, -0.085, 0.085);
	const wantedRoll = clamp(car.cornering * body.roll, -0.095, 0.095);
	pose.left = Math.min(pose.left + delta, 0.1);
	while (pose.left >= STEP) {
		pose.left -= STEP;
		const at = pose.distance * 2.1;
		pull(pose.pitch, wantedPitch, body.stiffness, body.damping);
		pull(pose.roll, wantedRoll, body.stiffness, body.damping);
		pull(
			pose.heave,
			-Math.abs(wantedRoll) * 0.12 + Math.sin(at) * shake * 0.6,
			body.stiffness * 1.7,
			body.damping * 1.5,
		);
		pose.wheels.forEach((wheel, i) => {
			const bump = Math.sin(at * 1.7 + i * 2.1) * shake;
			const target = car.airborne ? -0.07 : clamp(travel[i], -0.09, 0.09);
			pull(wheel, target + bump, 900, 46);
		});
	}
	pose.heave.value = clamp(pose.heave.value, -0.1, 0.07);
}
