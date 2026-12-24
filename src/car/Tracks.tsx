import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import {
	BufferAttribute,
	BufferGeometry,
	type Group,
	type InstancedMesh,
	Object3D,
	Vector3,
} from "three";
import { drawTexture } from "../world/geometry";
import type { wheelsOf } from "./cars";
import { type CarDynamics, isSliding } from "./handling";

const SEGMENTS = 500;
const PUFFS = 36;

/** Bouffée de fumée, floue sur les bords. */
const smokeTexture = drawTexture(64, 64, (c) => {
	const fade = c.createRadialGradient(32, 32, 2, 32, 32, 31);
	fade.addColorStop(0, "rgb(226 222 214 / 100%)");
	fade.addColorStop(0.5, "rgb(226 222 214 / 50%)");
	fade.addColorStop(1, "rgb(226 222 214 / 0%)");
	c.fillStyle = fade;
	c.fillRect(0, 0, 64, 64);
});

/** Traces de pneus et fumée pendant les dérapages. */
export default function Tracks({
	car,
	dynamics,
	wheels,
}: {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	wheels: ReturnType<typeof wheelsOf>;
}) {
	const smoke = useRef<InstancedMesh>(null);
	const store = useMemo(() => {
		const geometry = new BufferGeometry();
		const positions = new BufferAttribute(new Float32Array(SEGMENTS * 18), 3);
		geometry.setAttribute("position", positions);
		return {
			geometry,
			positions,
			next: 0,
			last: [null, null] as (Vector3 | null)[],
			puffs: Array.from({ length: PUFFS }, () => ({
				position: new Vector3(0, -10, 0),
				age: 1,
			})),
			nextPuff: 0,
			timer: 0,
			dummy: new Object3D(),
		};
	}, []);

	useFrame(({ camera }, delta) => {
		const group = car.current;
		if (!group || !smoke.current) return;
		const sliding = isSliding(dynamics.current);

		for (const [index, side] of [-1, 1].entries()) {
			const point = group.localToWorld(
				new Vector3(side * wheels.side, 0, wheels.rear),
			);
			point.y = 0.045;
			const last = store.last[index];
			if (!sliding) {
				store.last[index] = null;
				continue;
			}
			if (!last) store.last[index] = point;
			else if (last.distanceTo(point) > 0.35) {
				if (last.distanceTo(point) < 4) {
					const across = new Vector3(0, 1, 0)
						.cross(point.clone().sub(last))
						.setLength(0.1);
					const a = last.clone().add(across);
					const b = last.clone().sub(across);
					const c = point.clone().add(across);
					const d = point.clone().sub(across);
					[a, b, c, b, d, c].forEach((v, i) =>
						store.positions.setXYZ(store.next * 6 + i, v.x, v.y, v.z),
					);
					store.positions.needsUpdate = true;
					store.next = (store.next + 1) % SEGMENTS;
				}
				store.last[index] = point;
			}
		}

		store.timer += delta;
		if (sliding && store.timer > 0.04) {
			store.timer = 0;
			const puff = store.puffs[store.nextPuff];
			const side = store.nextPuff % 2 ? 1 : -1;
			store.nextPuff = (store.nextPuff + 1) % PUFFS;
			puff.age = 0;
			group.localToWorld(
				puff.position.set(side * wheels.side, 0.2, wheels.rear - 0.2),
			);
		}
		store.puffs.forEach((puff, i) => {
			puff.age = Math.min(1, puff.age + delta * 1.5);
			puff.position.y += delta * 0.7;
			store.dummy.position.copy(puff.position);
			// Le disque fait face à la caméra, grossit, puis se referme.
			store.dummy.quaternion.copy(camera.quaternion);
			store.dummy.scale.setScalar(
				puff.age >= 1 ? 0 : Math.sin(Math.PI * puff.age ** 0.7) * 2.1,
			);
			store.dummy.updateMatrix();
			smoke.current?.setMatrixAt(i, store.dummy.matrix);
		});
		smoke.current.instanceMatrix.needsUpdate = true;
	});

	return (
		<>
			<mesh geometry={store.geometry} frustumCulled={false}>
				<meshBasicMaterial
					color="#15171b"
					transparent
					opacity={0.45}
					depthWrite={false}
					side={2}
				/>
			</mesh>
			<instancedMesh
				ref={smoke}
				args={[undefined, undefined, PUFFS]}
				frustumCulled={false}
			>
				<planeGeometry />
				<meshBasicMaterial
					map={smokeTexture}
					transparent
					opacity={0.32}
					depthWrite={false}
				/>
			</instancedMesh>
		</>
	);
}
