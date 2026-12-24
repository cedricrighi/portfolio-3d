import {
	CuboidCollider,
	CylinderCollider,
	RigidBody,
} from "@react-three/rapier";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
	BufferAttribute,
	BufferGeometry,
	type InstancedMesh,
	Object3D,
} from "three";
import Road from "./Road";
import { ISLAND_RADIUS, distanceToRoad, seededRandom } from "./layout";

interface Palm {
	x: number;
	z: number;
	scale: number;
	turn: number;
}

function placePalms(): Palm[] {
	const random = seededRandom(11);
	const palms: Palm[] = [];
	for (let tries = 0; palms.length < 42 && tries < 800; tries++) {
		const angle = random() * Math.PI * 2;
		const radius = Math.sqrt(random()) * (ISLAND_RADIUS - 6);
		const x = Math.cos(angle) * radius;
		const z = Math.sin(angle) * radius;
		if (distanceToRoad(x, z) < 8.5) continue;
		// La zone des cônes reste dégagée.
		if (Math.hypot(x + 10, z + 15) < 24) continue;
		if (palms.some((p) => Math.hypot(p.x - x, p.z - z) < 7)) continue;
		palms.push({ x, z, scale: 0.85 + random() * 0.5, turn: random() * 6 });
	}
	return palms;
}

/** Couronne de sept palmes pliées, en un seul maillage. */
function crownGeometry() {
	const positions: number[] = [];
	for (let i = 0; i < 7; i++) {
		const a = (i / 7) * Math.PI * 2;
		const at = (r: number, side: number, y: number) => [
			Math.cos(a) * r - Math.sin(a) * side,
			y,
			Math.sin(a) * r + Math.cos(a) * side,
		];
		const base = at(0, 0, 0);
		const ridge = at(1.35, 0, 0.42);
		const tip = at(2.6, 0, -0.65);
		for (const side of [-0.42, 0.42]) {
			const edge = at(1.3, side, 0.12);
			positions.push(...base, ...edge, ...ridge, ...ridge, ...edge, ...tip);
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(positions), 3),
	);
	geometry.computeVertexNormals();
	return geometry;
}

function Palms() {
	const palms = useMemo(placePalms, []);
	const crown = useMemo(crownGeometry, []);
	const trunks = useRef<InstancedMesh>(null);
	const crowns = useRef<InstancedMesh>(null);

	useLayoutEffect(() => {
		const dummy = new Object3D();
		palms.forEach(({ x, z, scale, turn }, i) => {
			dummy.rotation.set(0, turn, 0);
			dummy.scale.setScalar(scale);
			dummy.position.set(x, 2 * scale, z);
			dummy.updateMatrix();
			trunks.current?.setMatrixAt(i, dummy.matrix);
			dummy.position.y = 4 * scale;
			dummy.updateMatrix();
			crowns.current?.setMatrixAt(i, dummy.matrix);
		});
		for (const mesh of [trunks.current, crowns.current]) {
			if (!mesh) continue;
			mesh.instanceMatrix.needsUpdate = true;
			mesh.computeBoundingSphere();
		}
	}, [palms]);

	return (
		<>
			<instancedMesh
				ref={trunks}
				args={[undefined, undefined, palms.length]}
				castShadow
			>
				<cylinderGeometry args={[0.14, 0.24, 4, 6]} />
				<meshLambertMaterial color="#a9774b" flatShading />
			</instancedMesh>
			<instancedMesh
				ref={crowns}
				args={[crown, undefined, palms.length]}
				castShadow
			>
				<meshLambertMaterial color="#3f9d55" flatShading side={2} />
			</instancedMesh>
			<RigidBody type="fixed" colliders={false}>
				{palms.map(({ x, z, scale }) => (
					<CylinderCollider
						key={`${x}${z}`}
						args={[1.5, 0.28 * scale]}
						position={[x, 1.5, z]}
					/>
				))}
			</RigidBody>
		</>
	);
}

/** Slalom et cercle, pour tester la maniabilité et les dérapages. */
function conePositions() {
	const cones: [number, number][] = [];
	for (let i = 0; i < 7; i++) cones.push([-28 + i * 7, -34]);
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		cones.push([-10 + Math.cos(a) * 5, -10 + Math.sin(a) * 5]);
	}
	return cones;
}

function Cones() {
	const cones = useMemo(conePositions, []);
	return cones.map(([x, z]) => (
		<RigidBody
			key={`${x}${z}`}
			colliders={false}
			position={[x, 0.02, z]}
			linearDamping={0.6}
			angularDamping={0.8}
		>
			<CuboidCollider
				args={[0.28, 0.04, 0.28]}
				position={[0, 0.04, 0]}
				mass={3}
			/>
			<CuboidCollider
				args={[0.12, 0.34, 0.12]}
				position={[0, 0.42, 0]}
				mass={1}
			/>
			<mesh position={[0, 0.04, 0]} castShadow>
				<boxGeometry args={[0.56, 0.08, 0.56]} />
				<meshLambertMaterial color="#e8622c" />
			</mesh>
			<mesh position={[0, 0.43, 0]} castShadow>
				<cylinderGeometry args={[0.05, 0.22, 0.7, 8]} />
				<meshLambertMaterial color="#f0702f" flatShading />
			</mesh>
			<mesh position={[0, 0.46, 0]}>
				<cylinderGeometry args={[0.112, 0.168, 0.2, 8]} />
				<meshLambertMaterial color="#fff7ea" flatShading />
			</mesh>
		</RigidBody>
	));
}

export default function TestField({ resets }: { resets: number }) {
	return (
		<>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]}>
				<circleGeometry args={[600, 48]} />
				<meshLambertMaterial color="#2fb9cc" />
			</mesh>
			<mesh position={[0, -1, 0]}>
				<cylinderGeometry
					args={[ISLAND_RADIUS + 1, ISLAND_RADIUS + 7, 1.98, 56]}
				/>
				<meshLambertMaterial color="#f3dda6" flatShading />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<circleGeometry args={[ISLAND_RADIUS - 5, 56]} />
				<meshLambertMaterial color="#93c95f" />
			</mesh>
			<RigidBody type="fixed" colliders={false}>
				<CuboidCollider args={[120, 0.5, 120]} position={[0, -0.5, 0]} />
			</RigidBody>
			<Road />
			<Palms />
			<Cones key={resets} />
		</>
	);
}
