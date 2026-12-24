import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useLayoutEffect, useMemo, useRef } from "react";
import { type BufferGeometry, type InstancedMesh, Object3D } from "three";
import { Triangles, type Vec3 } from "./geometry";
import {
	HILL,
	coastRadius,
	distanceToRoads,
	seededRandom,
	zoneAt,
} from "./layout";

interface Tree {
	x: number;
	z: number;
	scale: number;
	turn: number;
}

type Kind = "palm" | "pine" | "cypress";

/** Palmiers près de la mer, pins parasols et cyprès dans les terres. */
function plant() {
	const random = seededRandom(23);
	const trees: Record<Kind, Tree[]> = { palm: [], pine: [], cypress: [] };
	const placed: Tree[] = [];
	for (let tries = 0; placed.length < 150 && tries < 5000; tries++) {
		const angle = random() * Math.PI * 2 - Math.PI;
		const edge = coastRadius(angle);
		const radius = Math.sqrt(random()) * (edge - 4);
		const x = Math.cos(angle) * radius;
		const z = Math.sin(angle) * radius;
		if (distanceToRoads(x, z) < 7.8 || zoneAt(x, z)) continue;
		if (Math.hypot(x - HILL.x, z - HILL.z) < HILL.radius + 2) continue;
		if (placed.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 5.5))
			continue;
		const tree = { x, z, scale: 0.85 + random() * 0.5, turn: random() * 6 };
		const kind: Kind =
			edge - radius < 17 ? "palm" : random() < 0.7 ? "pine" : "cypress";
		placed.push(tree);
		trees[kind].push(tree);
	}
	return trees;
}

const around = (angle: number, radius: number, y: number): Vec3 => [
	Math.cos(angle) * radius,
	y,
	Math.sin(angle) * radius,
];

function trunk(
	tree: Triangles,
	height: number,
	bottom: number,
	top: number,
	color: string,
) {
	for (let i = 0; i < 6; i++) {
		const a = (i / 6) * Math.PI * 2;
		const b = ((i + 1) / 6) * Math.PI * 2;
		tree.quad(
			around(a, bottom, 0),
			around(a, top, height),
			around(b, top, height),
			around(b, bottom, 0),
			color,
		);
	}
}

/** Volume tourné, défini par des couples rayon et hauteur, de bas en haut. */
function lathe(
	tree: Triangles,
	profile: [number, number][],
	sides: number,
	color: string,
) {
	for (let level = 0; level < profile.length - 1; level++) {
		const [r1, y1] = profile[level];
		const [r2, y2] = profile[level + 1];
		for (let i = 0; i < sides; i++) {
			const a = (i / sides) * Math.PI * 2;
			const b = ((i + 1) / sides) * Math.PI * 2;
			tree.quad(
				around(a, r1, y1),
				around(a, r2, y2),
				around(b, r2, y2),
				around(b, r1, y1),
				color,
			);
		}
	}
}

function palm() {
	const tree = new Triangles();
	trunk(tree, 4.05, 0.24, 0.14, "#a9774b");
	for (let i = 0; i < 7; i++) {
		const a = (i / 7) * Math.PI * 2;
		const at = (r: number, side: number, y: number): Vec3 => [
			Math.cos(a) * r - Math.sin(a) * side,
			4 + y,
			Math.sin(a) * r + Math.cos(a) * side,
		];
		for (const side of [-0.42, 0.42]) {
			tree.add(at(0, 0, 0), at(1.35, 0, 0.42), at(1.3, side, 0.12), "#46a75c");
			tree.add(
				at(1.35, 0, 0.42),
				at(2.6, 0, -0.65),
				at(1.3, side, 0.12),
				"#3f9d55",
			);
		}
	}
	return tree.build();
}

function pine() {
	const tree = new Triangles();
	trunk(tree, 3.8, 0.26, 0.18, "#8d6244");
	lathe(
		tree,
		[
			[0, 3.3],
			[2.1, 3.7],
			[2.5, 4.3],
			[1.6, 5.1],
			[0, 5.4],
		],
		8,
		"#3c8a4e",
	);
	return tree.build();
}

function cypress() {
	const tree = new Triangles();
	trunk(tree, 0.7, 0.16, 0.16, "#8d6244");
	lathe(
		tree,
		[
			[0, 0.5],
			[0.7, 1.1],
			[0.75, 2.4],
			[0.4, 4.4],
			[0, 5.6],
		],
		7,
		"#2f7a4a",
	);
	return tree.build();
}

function Forest({
	trees,
	geometry,
}: { trees: Tree[]; geometry: BufferGeometry }) {
	const mesh = useRef<InstancedMesh>(null);
	useLayoutEffect(() => {
		const dummy = new Object3D();
		trees.forEach(({ x, z, scale, turn }, i) => {
			dummy.position.set(x, 0, z);
			dummy.rotation.set(0, turn, 0);
			dummy.scale.setScalar(scale);
			dummy.updateMatrix();
			mesh.current?.setMatrixAt(i, dummy.matrix);
		});
		if (!mesh.current) return;
		mesh.current.instanceMatrix.needsUpdate = true;
		mesh.current.computeBoundingSphere();
	}, [trees]);

	return (
		<instancedMesh
			ref={mesh}
			args={[geometry, undefined, trees.length]}
			castShadow
		>
			<meshLambertMaterial vertexColors side={2} />
		</instancedMesh>
	);
}

export default function Trees() {
	const trees = useMemo(plant, []);
	const shapes = useMemo(
		() => ({ palm: palm(), pine: pine(), cypress: cypress() }),
		[],
	);
	return (
		<>
			{(Object.keys(trees) as Kind[]).map((kind) => (
				<Forest key={kind} trees={trees[kind]} geometry={shapes[kind]} />
			))}
			<RigidBody type="fixed" colliders={false}>
				{Object.values(trees)
					.flat()
					.map(({ x, z, scale }) => (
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
