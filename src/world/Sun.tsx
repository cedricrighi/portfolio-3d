import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import { type DirectionalLight, type Group, Object3D, Vector3 } from "three";

const position = new Vector3();

/** Soleil dont la zone d'ombre suit la voiture, pour garder des ombres nettes. */
export default function Sun({ car }: { car: RefObject<Group | null> }) {
	const light = useRef<DirectionalLight>(null);
	const target = useMemo(() => new Object3D(), []);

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
		light.current.position.copy(position).add({ x: -20, y: 36, z: -24 });
	});

	return (
		<>
			<hemisphereLight args={["#e6f6ff", "#c9b98a", 2.1]} />
			<primitive object={target} />
			<directionalLight
				ref={light}
				target={target}
				color="#fff2d8"
				intensity={2.2}
				castShadow
				shadow-mapSize={[1024, 1024]}
				shadow-camera-left={-34}
				shadow-camera-right={34}
				shadow-camera-top={34}
				shadow-camera-bottom={-34}
				shadow-camera-far={110}
				shadow-normalBias={0.05}
			/>
		</>
	);
}
