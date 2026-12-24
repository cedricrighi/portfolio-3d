import { clamp } from "../world/noise";
import type { CarDynamics } from "./handling";

// Ce qui se passe quand la carrosserie touche un mur, un rocher ou une falaise.
// De biais, on glisse le long et la voiture se redresse ; de face, elle rebondit
// un peu, comme un pare-chocs qui se comprime.

/** Vitesse d'approche sous laquelle on ne rebondit pas (m/s). */
const SOFT = 1.4;
const BOUNCE = 0.22;
const MAX_BOUNCE = 3;
/** Au-delà de cet angle avec le mur, le choc est frontal (rad). */
const GLANCING = 0.95;

export interface Touch {
	/** Rotation donnée par le choc, qui s'éteint en une fraction de seconde. */
	turn: number;
}

/** Retire de la vitesse ce qui va dans le mur, puis ajoute glisse et rebond. */
export function hitWall(
	velocity: { x: number; z: number },
	normal: { x: number; z: number },
	/** Vitesse d'approche, perpendiculaire au mur. */
	closing: number,
	yaw: number,
	state: CarDynamics,
	touch: Touch,
) {
	const into = velocity.x * normal.x + velocity.z * normal.z;
	const bounce = clamp((closing - SOFT) * BOUNCE, 0, MAX_BOUNCE);
	const away = Math.max(into, 0, bounce) - into;
	velocity.x += normal.x * away;
	velocity.z += normal.z * away;
	// La tôle frotte : un choc franc coûte de l'élan, un effleurement presque rien.
	const scrape = 1 - Math.min(0.2, closing * 0.013);
	velocity.x *= scrape;
	velocity.z *= scrape;

	// Le long du mur, dans le sens où l'on allait.
	const backwards = state.forward < -0.5 ? -1 : 1;
	const [ahead, beside] = [
		Math.sin(yaw) * backwards,
		Math.cos(yaw) * backwards,
	];
	const way = ahead * -normal.z + beside * normal.x >= 0 ? 1 : -1;
	const target = Math.atan2(
		-normal.z * way * backwards,
		normal.x * way * backwards,
	);
	const off = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw));
	if (Math.abs(off) < GLANCING) {
		const wanted = off * 9.5 * Math.min(1, 0.55 + closing / 6);
		if (Math.abs(wanted) > Math.abs(touch.turn)) touch.turn = wanted;
		// Les pneus lâchent un instant, le temps de se remettre dans l'axe.
		state.hold = Math.min(state.hold, 0.02);
	}
	state.driftSide = 0;
	if (closing > SOFT) state.impact = Math.max(state.impact, closing);
}
