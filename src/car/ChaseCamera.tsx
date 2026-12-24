import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useRef } from "react";
import { type Group, type PerspectiveCamera, Vector3 } from "three";
import { type CarDynamics, HANDLING } from "./handling";

const position = new Vector3();
const direction = new Vector3();
const target = new Vector3();
const heading = new Vector3();

/** Caméra derrière la voiture : elle suit le cap avec un peu de retard. */
export default function ChaseCamera({
	car,
	dynamics,
}: { car: RefObject<Group | null>; dynamics: RefObject<CarDynamics> }) {
	const camera = useThree((state) => state.camera) as PerspectiveCamera;
	const portrait = useThree((state) => state.size.width < state.size.height);
	const smooth = useRef({ ready: false, yaw: 0 });

	useFrame((_, delta) => {
		if (!car.current) return;
		car.current.getWorldPosition(position);
		car.current.getWorldDirection(direction);

		const state = smooth.current;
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
