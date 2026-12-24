import { useFrame } from "@react-three/fiber";
import {
	CuboidCollider,
	CylinderCollider,
	RigidBody,
} from "@react-three/rapier";
import { useMemo, useRef } from "react";
import type { Mesh } from "three";
import { Triangles, type Vec3 } from "./geometry";
import { COAST_STEPS, HILL, coastRadius, seededRandom } from "./layout";

const angleOf = (i: number) => (i / COAST_STEPS) * Math.PI * 2 - Math.PI;

function ring(
	triangles: Triangles,
	inner: (angle: number) => [number, number],
	outer: (angle: number) => [number, number],
	color: string,
) {
	const at = (i: number, edge: typeof inner): Vec3 => {
		const angle = angleOf(i);
		const [radius, height] = edge(angle);
		return [Math.cos(angle) * radius, height, Math.sin(angle) * radius];
	};
	for (let i = 0; i < COAST_STEPS; i++)
		triangles.quad(
			at(i, inner),
			at(i + 1, inner),
			at(i + 1, outer),
			at(i, outer),
			color,
		);
}

const beach = (angle: number) => 9 + Math.sin(angle * 7) * 2.5;

function landGeometry() {
	const land = new Triangles();
	const grass = (angle: number): [number, number] => [
		coastRadius(angle) - beach(angle),
		0,
	];
	const shore = (angle: number): [number, number] => [coastRadius(angle), 0];
	const seabed = (angle: number): [number, number] => [
		coastRadius(angle) + 9,
		-2.4,
	];
	ring(land, () => [0, 0], grass, "#93c95f");
	ring(land, grass, shore, "#f3dda6");
	ring(land, shore, seabed, "#e6cb8d");
	return land.build();
}

function shallowsGeometry(from: number, to: number, color: string) {
	const water = new Triangles();
	ring(
		water,
		(angle) => [coastRadius(angle) + from + Math.sin(angle * 23) * 0.5, 0],
		(angle) => [coastRadius(angle) + to + Math.sin(angle * 17) * 0.7, 0],
		color,
	);
	return water.build();
}

function hillGeometry() {
	const hill = new Triangles();
	const random = seededRandom(5);
	const sides = 18;
	const levels = [
		[1, 0],
		[0.84, 4.5],
		[0.62, 10.5],
		[0.4, 17],
		[0.2, 22],
		[0, 25],
	];
	const colors = ["#7fb653", "#74aa4c", "#a89a78", "#b9ab88", "#c9bd9c"];
	const points = levels.map(([scale, height]) =>
		Array.from({ length: sides }, (_, i): Vec3 => {
			const angle = (i / sides) * Math.PI * 2;
			const jitter = scale === 1 || scale === 0 ? 1 : 0.88 + random() * 0.24;
			const radius = HILL.radius * scale * jitter;
			return [
				Math.cos(angle) * radius,
				height + (scale > 0 && scale < 1 ? (random() - 0.5) * 2.4 : 0),
				Math.sin(angle) * radius,
			];
		}),
	);
	for (let level = 0; level < levels.length - 1; level++)
		for (let i = 0; i < sides; i++) {
			const next = (i + 1) % sides;
			hill.quad(
				points[level][i],
				points[level + 1][i],
				points[level + 1][next],
				points[level][next],
				colors[level],
			);
		}
	return hill.build();
}

export default function Ground() {
	const land = useMemo(landGeometry, []);
	const hill = useMemo(hillGeometry, []);
	const shallows = useMemo(() => shallowsGeometry(2, 17, "#63d3d6"), []);
	const foam = useMemo(() => shallowsGeometry(4.2, 5.3, "#f4fcfa"), []);
	const foamMesh = useRef<Mesh>(null);

	useFrame(({ clock }) => {
		const wave = Math.sin(clock.elapsedTime * 0.8);
		foamMesh.current?.scale.set(1 + wave * 0.006, 1, 1 + wave * 0.006);
	});

	return (
		<>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.95, 0]}>
				<circleGeometry args={[900, 48]} />
				<meshLambertMaterial color="#2fb9cc" />
			</mesh>
			<mesh geometry={shallows} position={[0, -0.88, 0]}>
				<meshLambertMaterial vertexColors side={2} />
			</mesh>
			<mesh geometry={foam} position={[0, -0.8, 0]} ref={foamMesh}>
				<meshLambertMaterial vertexColors side={2} />
			</mesh>
			<mesh geometry={land} receiveShadow>
				<meshLambertMaterial vertexColors side={2} />
			</mesh>
			<mesh
				geometry={hill}
				position={[HILL.x, 0, HILL.z]}
				castShadow
				receiveShadow
			>
				<meshLambertMaterial vertexColors side={2} />
			</mesh>
			<RigidBody type="fixed" colliders={false}>
				<CuboidCollider args={[200, 0.5, 200]} position={[0, -0.5, 0]} />
				<CylinderCollider
					args={[2, HILL.radius - 1.4]}
					position={[HILL.x, 2, HILL.z]}
				/>
			</RigidBody>
		</>
	);
}
