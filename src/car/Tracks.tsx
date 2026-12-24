import { useFrame } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DynamicDrawUsage,
	type Group,
	type InstancedMesh,
	Object3D,
	Vector3,
} from "three";
import { drawTexture } from "../world/geometry";
import type { Surface } from "../world/layout";
import { footingAt } from "../world/terrain";
import type { wheelsOf } from "./cars";
import { type CarDynamics, isSliding } from "./handling";

const SEGMENTS = 520;
const PUFFS = 44;
/** Durée de vie d'une trace, en secondes. */
const LIFE = 26;

/** Bouffée floue sur les bords : fumée de pneu, poussière ou sable. */
const puffTexture = drawTexture(64, 64, (c) => {
	const fade = c.createRadialGradient(32, 32, 2, 32, 32, 31);
	fade.addColorStop(0, "rgb(255 255 255 / 100%)");
	fade.addColorStop(0.5, "rgb(255 255 255 / 46%)");
	fade.addColorStop(1, "rgb(255 255 255 / 0%)");
	c.fillStyle = fade;
	c.fillRect(0, 0, 64, 64);
});

const DUST: Record<Surface, Color> = {
	asphalt: new Color("#d9d6d0"),
	cobble: new Color("#cfc6b6"),
	dirt: new Color("#bfa379"),
	grass: new Color("#a39a68"),
	sand: new Color("#dcc79c"),
};
const MARKS: Record<Surface, { color: Color; alpha: number }> = {
	asphalt: { color: new Color("#101215"), alpha: 0.62 },
	cobble: { color: new Color("#1c1a18"), alpha: 0.42 },
	dirt: { color: new Color("#5d4a31"), alpha: 0.5 },
	grass: { color: new Color("#4a4526"), alpha: 0.5 },
	sand: { color: new Color("#8c7650"), alpha: 0.5 },
};

const point = new Vector3();
const across = new Vector3();
const dummy = new Object3D();

/** Traces de pneus qui s'estompent, et particules selon la surface. */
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
		const colors = new BufferAttribute(new Float32Array(SEGMENTS * 24), 4);
		positions.setUsage(DynamicDrawUsage);
		colors.setUsage(DynamicDrawUsage);
		geometry.setAttribute("position", positions);
		geometry.setAttribute("color", colors);
		return {
			geometry,
			positions,
			colors,
			next: 0,
			ages: new Float32Array(SEGMENTS).fill(LIFE),
			alphas: new Float32Array(SEGMENTS),
			last: [0, 1].map(() => ({
				used: false,
				left: new Vector3(),
				right: new Vector3(),
				center: new Vector3(),
			})),
			puffs: Array.from({ length: PUFFS }, () => ({
				position: new Vector3(0, -50, 0),
				age: 1,
				size: 1,
			})),
			nextPuff: 0,
			timer: 0,
			fade: 0,
		};
	}, []);
	useEffect(() => () => store.geometry.dispose(), [store]);

	useFrame(({ camera }, delta) => {
		const group = car.current;
		if (!group || !smoke.current) return;
		const state = dynamics.current;
		const sliding = isSliding(state);
		const braking = state.throttle < -0.7 && state.forward > 9;
		const marking = (sliding || braking) && !state.airborne;
		const strength = sliding
			? Math.min(1, Math.abs(state.lateral) / 5)
			: braking
				? 0.4
				: 0;
		const mark = MARKS[state.surface];
		const altitude = group.getWorldPosition(point).y;

		for (const [index, side] of [1, -1].entries()) {
			const last = store.last[index];
			if (!marking) {
				last.used = false;
				continue;
			}
			group.localToWorld(point.set(side * wheels.side, 0, wheels.rear));
			point.y = footingAt(point.x, point.z, altitude).y + 0.018;
			if (last.used && last.center.distanceTo(point) < 0.3) continue;
			if (last.used && last.center.distanceTo(point) < 4) {
				across
					.set(point.z - last.center.z, 0, last.center.x - point.x)
					.setLength(0.105);
				const a = last.left;
				const b = last.right;
				const cx = point.x + across.x;
				const cz = point.z + across.z;
				const dx = point.x - across.x;
				const dz = point.z - across.z;
				const i = store.next * 6;
				store.positions.setXYZ(i, a.x, a.y, a.z);
				store.positions.setXYZ(i + 1, b.x, b.y, b.z);
				store.positions.setXYZ(i + 2, cx, point.y, cz);
				store.positions.setXYZ(i + 3, b.x, b.y, b.z);
				store.positions.setXYZ(i + 4, dx, point.y, dz);
				store.positions.setXYZ(i + 5, cx, point.y, cz);
				store.ages[store.next] = 0;
				store.alphas[store.next] = mark.alpha * strength;
				for (let k = 0; k < 6; k++)
					store.colors.setXYZW(
						i + k,
						mark.color.r,
						mark.color.g,
						mark.color.b,
						mark.alpha * strength,
					);
				store.positions.needsUpdate = true;
				store.colors.needsUpdate = true;
				store.next = (store.next + 1) % SEGMENTS;
				last.left.set(cx, point.y, cz);
				last.right.set(dx, point.y, dz);
			} else {
				last.left.copy(point);
				last.right.copy(point);
			}
			last.center.copy(point);
			last.used = true;
		}

		// Les traces s'effacent doucement : dix fois par seconde suffit.
		store.fade += delta;
		if (store.fade > 0.1) {
			let changed = false;
			for (let s = 0; s < SEGMENTS; s++) {
				if (store.ages[s] >= LIFE) continue;
				store.ages[s] += store.fade;
				const left = Math.max(0, 1 - store.ages[s] / LIFE);
				for (let k = 0; k < 6; k++)
					store.colors.setW(s * 6 + k, store.alphas[s] * Math.min(1, left * 2));
				changed = true;
			}
			if (changed) store.colors.needsUpdate = true;
			store.fade = 0;
		}

		const loose = state.surface !== "asphalt" && state.surface !== "cobble";
		const speed = Math.abs(state.forward);
		const wanted = !state.airborne && (sliding || (loose && speed > 6));
		store.timer += delta;
		if (wanted && store.timer > (sliding ? 0.035 : 0.09)) {
			store.timer = 0;
			const puff = store.puffs[store.nextPuff];
			const side = store.nextPuff % 2 ? 1 : -1;
			puff.age = 0;
			puff.size = sliding ? 1.9 : 1.2;
			group.localToWorld(
				puff.position.set(side * wheels.side, 0.22, wheels.rear - 0.25),
			);
			smoke.current.setColorAt(store.nextPuff, DUST[state.surface]);
			if (smoke.current.instanceColor)
				smoke.current.instanceColor.needsUpdate = true;
			store.nextPuff = (store.nextPuff + 1) % PUFFS;
		}
		store.puffs.forEach((puff, i) => {
			puff.age = Math.min(1, puff.age + delta * 1.4);
			puff.position.y += delta * 0.75;
			// Le disque fait face à la caméra, grossit, puis se referme.
			dummy.position.copy(puff.position);
			dummy.quaternion.copy(camera.quaternion);
			dummy.scale.setScalar(
				puff.age >= 1 ? 0 : Math.sin(Math.PI * puff.age ** 0.7) * puff.size,
			);
			dummy.updateMatrix();
			smoke.current?.setMatrixAt(i, dummy.matrix);
		});
		smoke.current.instanceMatrix.needsUpdate = true;
	});

	return (
		<>
			<mesh geometry={store.geometry} frustumCulled={false} renderOrder={1}>
				<meshBasicMaterial
					vertexColors
					transparent
					depthWrite={false}
					side={2}
					polygonOffset
					polygonOffsetFactor={-2}
				/>
			</mesh>
			<instancedMesh
				ref={smoke}
				args={[undefined, undefined, PUFFS]}
				frustumCulled={false}
				renderOrder={3}
			>
				<planeGeometry />
				<meshBasicMaterial
					map={puffTexture}
					transparent
					opacity={0.3}
					depthWrite={false}
				/>
			</instancedMesh>
		</>
	);
}
