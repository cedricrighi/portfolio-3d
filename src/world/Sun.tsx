import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import {
	type DirectionalLight,
	type Group,
	type HemisphereLight,
	Object3D,
	Vector3,
} from "three";
import { useDaylight } from "./Daylight";
import { daylight } from "./light";
import { SUNLIGHT } from "./palette";

const position = new Vector3();

/** Soleil dont la zone d'ombre suit la voiture, pour garder des ombres nettes. */
export default function Sun({
	car,
	shadow,
}: { car: RefObject<Group | null>; shadow: number }) {
	const light = useRef<DirectionalLight>(null);
	const target = useMemo(() => new Object3D(), []);

	const ambient = useRef<HemisphereLight>(null);
	useDaylight(() => {
		light.current?.color.copy(daylight.color);
		if (light.current) light.current.intensity = daylight.intensity;
		if (!ambient.current) return;
		ambient.current.color.copy(daylight.ambient.sky);
		ambient.current.groundColor.copy(daylight.ambient.ground);
		ambient.current.intensity = daylight.ambient.intensity;
	});

	useFrame(() => {
		if (!car.current || !light.current) return;
		car.current.getWorldPosition(position);
		// Par pas de 2 m, sinon les ombres scintillent en roulant.
		position.set(
			Math.round(position.x / 2) * 2,
			0,
			Math.round(position.z / 2) * 2,
		);
		target.position.copy(position);
		light.current.position
			.copy(position)
			.addScaledVector(daylight.direction, 56);
	});

	return (
		<>
			<hemisphereLight ref={ambient} args={["#b9d3ea", "#b39a72", 2.05]} />
			<primitive object={target} />
			<directionalLight
				ref={light}
				target={target}
				color={SUNLIGHT}
				intensity={4.4}
				key={shadow}
				castShadow={shadow > 0}
				shadow-mapSize={[shadow || 1, shadow || 1]}
				shadow-radius={shadow > 1024 ? 3.2 : 1.8}
				shadow-intensity={0.92}
				shadow-camera-left={-42}
				shadow-camera-right={42}
				shadow-camera-top={42}
				shadow-camera-bottom={-42}
				shadow-camera-far={110}
				shadow-normalBias={0.09}
				shadow-bias={-0.0004}
			/>
		</>
	);
}
