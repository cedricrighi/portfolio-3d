import { useFrame, useThree } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import { type RefObject, useRef } from "react";
import { type Group, type PerspectiveCamera, Vector3 } from "three";
import { type CarDynamics, HANDLING } from "./handling";

const position = new Vector3();
const direction = new Vector3();
const target = new Vector3();
const heading = new Vector3();

/** Hauteur de la caméra du garage, au-dessus des voitures garées. */
const ORBIT_HEIGHT = 2.3;
/** Le rayon part de là, une fois sorti de la voiture. */
const CLEARANCE = 2.6;

const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Caméra derrière la voiture : elle suit le cap avec un peu de retard. */
export default function ChaseCamera({
	car,
	dynamics,
	inGarage,
}: {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	/** Tourne autour de la voiture pendant qu'on la modifie. */
	inGarage: boolean;
}) {
	const camera = useThree((state) => state.camera) as PerspectiveCamera;
	const { rapier, world } = useRapier();
	const size = useThree((state) => state.size);
	const portrait = size.width < size.height;
	const smooth = useRef({
		ready: false,
		yaw: 0,
		orbit: null as number | null,
		reach: 7,
	});

	useFrame((_, delta) => {
		if (!car.current) return;
		car.current.getWorldPosition(position);
		car.current.getWorldDirection(direction);

		const state = smooth.current;
		if (inGarage) {
			// Trois quarts avant, puis un tour lent.
			if (state.orbit === null)
				state.orbit = Math.atan2(direction.x, direction.z) + 0.7;
			if (!calm) state.orbit += delta * 0.32;
			const { width, height } = size;
			const sin = Math.sin(state.orbit);
			const cos = Math.cos(state.orbit);
			// Un mur sur le chemin ? La caméra se rapproche au lieu d'y entrer.
			const wanted = portrait ? 8 : 7;
			const ray = new rapier.Ray(
				{
					x: position.x + sin * CLEARANCE,
					y: ORBIT_HEIGHT,
					z: position.z + cos * CLEARANCE,
				},
				{ x: sin, y: 0, z: cos },
			);
			const hit = world.castRay(ray, wanted + 1 - CLEARANCE, true);
			const free = hit
				? Math.min(wanted, CLEARANCE + hit.timeOfImpact - 0.8)
				: wanted;
			state.reach += (free - state.reach) * (1 - Math.exp(-6 * delta));
			state.reach = Math.min(state.reach, free);
			camera.position.set(
				position.x + sin * state.reach,
				ORBIT_HEIGHT,
				position.z + cos * state.reach,
			);
			camera.lookAt(target.copy(position).setY(0.6));
			camera.fov = portrait ? 52 : 44;
			// La voiture reste visible à côté du panneau.
			const [x, y] = portrait ? [0, height * 0.24] : [190, 0];
			camera.setViewOffset(width, height, x, y, width, height);
			return;
		}
		if (state.orbit !== null) {
			state.orbit = null;
			state.ready = false;
			camera.clearViewOffset();
		}
		// En glisse, on regarde plutôt là où va la voiture que là où pointe le nez.
		const { forward, lateral } = dynamics.current;
		const slip = forward > 3 ? Math.atan2(lateral, forward) : 0;
		const yaw = Math.atan2(direction.x, direction.z) + slip * 0.6;
		if (!state.ready) state.yaw = yaw;
		const gap = Math.atan2(
			Math.sin(yaw - state.yaw),
			Math.cos(yaw - state.yaw),
		);
		state.yaw += gap * (1 - Math.exp(-3.6 * delta));
		state.ready = true;

		const pace = Math.min(
			1,
			Math.abs(dynamics.current.forward) / HANDLING.maxSpeed,
		);
		const distance = (portrait ? 9.5 : 7.4) + pace * 1.6;
		heading.set(Math.sin(state.yaw), 0, Math.cos(state.yaw));
		camera.position
			.copy(position)
			.addScaledVector(heading, -distance)
			.setY(portrait ? 4.8 : 3.6);
		target.copy(position).addScaledVector(heading, 3).setY(1);
		camera.lookAt(target);

		camera.fov = (portrait ? 62 : 52) + pace * 12;
		camera.updateProjectionMatrix();
	});

	return null;
}
