import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
	type BufferGeometry,
	Color,
	CylinderGeometry,
	IcosahedronGeometry,
	type InstancedMesh,
	LatheGeometry,
	Object3D,
	Vector2,
} from "three";
import { SECRETS } from "../secrets";
import { Triangles, type Vec3, merge, mix, noise, tinted } from "./geometry";
import {
	HILL,
	coastRadius,
	distanceToRoads,
	seededRandom,
	zoneAt,
} from "./layout";

interface Plant {
	x: number;
	z: number;
	scale: number;
	turn: number;
	/** Nuance propre à chaque plante. */
	tint: Color;
}

type Kind = "palm" | "pine" | "cypress" | "tuft";

const DRY_GRASS = ["#8f9459", "#a99c62", "#7c884f", "#bfae74"];

/** Palmiers près de la mer, pins parasols et cyprès dans les terres, herbes sèches partout. */
function plant() {
	const random = seededRandom(23);
	const plants: Record<Kind, Plant[]> = {
		palm: [],
		pine: [],
		cypress: [],
		tuft: [],
	};
	const placed: Plant[] = [];
	const spot = (margin: number) => {
		const angle = random() * Math.PI * 2 - Math.PI;
		const edge = coastRadius(angle);
		const radius = Math.sqrt(random()) * (edge - margin);
		const x = Math.cos(angle) * radius;
		const z = Math.sin(angle) * radius;
		return { x, z, edge, radius };
	};
	const isFree = (x: number, z: number, road: number) =>
		distanceToRoads(x, z) >= road &&
		!zoneAt(x, z) &&
		Math.hypot(x - HILL.x, z - HILL.z) >= HILL.radius + 2;

	for (let tries = 0; placed.length < 150 && tries < 5000; tries++) {
		const { x, z, edge, radius } = spot(4);
		if (!isFree(x, z, 7.8)) continue;
		if (placed.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 5.5))
			continue;
		const shade = 0.86 + random() * 0.24;
		const tree = {
			x,
			z,
			scale: 0.85 + random() * 0.5,
			turn: random() * 6,
			tint: new Color(shade, shade, shade * 0.97),
		};
		const kind: Kind =
			edge - radius < 17 ? "palm" : random() < 0.7 ? "pine" : "cypress";
		placed.push(tree);
		plants[kind].push(tree);
	}
	for (let tries = 0; plants.tuft.length < 340 && tries < 6000; tries++) {
		const { x, z } = spot(8);
		if (!isFree(x, z, 6.4)) continue;
		if (SECRETS.some((secret) => Math.hypot(secret.x - x, secret.z - z) < 4))
			continue;
		plants.tuft.push({
			x,
			z,
			scale: 0.6 + random() ** 2 * 0.9,
			turn: random() * 6,
			tint: new Color(DRY_GRASS[Math.floor(random() * DRY_GRASS.length)]),
		});
	}
	return plants;
}

/** Masse de feuillage : une boule écrasée, bosselée, sombre par-dessous. */
function foliage(
	[x, y, z]: Vec3,
	[width, height]: [number, number],
	[dark, light]: [string, string],
	detail = 1,
) {
	const ball = new IcosahedronGeometry(1, detail);
	const { position } = ball.attributes;
	for (let i = 0; i < position.count; i++) {
		const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
		const bump =
			0.78 + noise(px * 2.1 + x * 3 + 9, pz * 2.1 + py * 2 + z) * 0.44;
		position.setXYZ(i, px * bump, py * bump, pz * bump);
	}
	ball.scale(width, height, width).translate(x, y, z);
	return tinted(ball, (point, normalY) =>
		mix(
			dark,
			light,
			normalY * 0.5 +
				0.42 +
				(noise(point[0] * 3 + 20, point[2] * 3 + 20) - 0.5) * 0.5,
		),
	);
}

const trunk = (height: number, bottom: number, top: number, color: string) =>
	tinted(
		new CylinderGeometry(top, bottom, height, 7, 1, true).translate(
			0,
			height / 2,
			0,
		),
		() => new Color(color),
	);

const NEEDLES: [string, string] = ["#2c3a24", "#6b7a45"];

function pine() {
	return merge([
		trunk(3.9, 0.24, 0.14, "#6d5645"),
		trunk(1.7, 0.1, 0.06, "#6d5645").rotateZ(-0.75).translate(0, 2.7, 0),
		trunk(1.7, 0.1, 0.06, "#6d5645").rotateZ(0.8).translate(0, 2.6, 0),
		foliage([0.1, 4.7, 0.2], [1.75, 0.85], NEEDLES),
		foliage([1.35, 4.25, -0.35], [1.3, 0.6], NEEDLES),
		foliage([-1.25, 4.2, 0.45], [1.35, 0.62], NEEDLES),
	]);
}

function cypress() {
	const profile = [
		[0, 0.35],
		[0.42, 0.6],
		[0.6, 1.5],
		[0.56, 2.9],
		[0.36, 4.7],
		[0.15, 6],
		[0, 6.7],
	].map(([radius, height]) => new Vector2(radius, height));
	const body = new LatheGeometry(profile, 9);
	const { position } = body.attributes;
	for (let i = 0; i < position.count; i++) {
		const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
		const bump = 0.8 + noise(x * 4 + 30, y * 1.7 + z * 4) * 0.45;
		position.setXYZ(i, x * bump, y, z * bump);
	}
	return merge([
		trunk(0.8, 0.13, 0.12, "#6d5645"),
		tinted(body, ([x, y, z]) =>
			mix(
				"#263523",
				"#54653c",
				0.15 + y * 0.07 + noise(x * 5 + 9, y * 2 + z * 5) * 0.6,
			),
		),
	]);
}

const FRONDS = 13;

function palm() {
	const leaves = new Triangles();
	for (let i = 0; i < FRONDS; i++) {
		const turn = (i / FRONDS) * Math.PI * 2;
		const lift = i % 2 ? 0.95 : 0.35;
		const at = (reach: number, side: number, y: number): Vec3 => [
			Math.cos(turn) * reach - Math.sin(turn) * side,
			5.1 + y,
			Math.sin(turn) * reach + Math.cos(turn) * side,
		];
		// La palme monte puis retombe, plus étroite aux deux bouts.
		const spine = (t: number) =>
			at(t * 2.5, 0, lift * Math.sin(t * 2.4) - t * t * 1.5);
		const edge = (t: number, side: number) =>
			at(
				t * 2.5,
				side * 0.4 * Math.sin(Math.PI * (0.12 + t * 0.86)),
				lift * Math.sin(t * 2.4) - t * t * 1.5 - 0.2,
			);
		for (let step = 0; step < 4; step++)
			for (const side of [-1, 1])
				leaves.quad(
					spine(step / 4),
					spine((step + 1) / 4),
					edge((step + 1) / 4, side),
					edge(step / 4, side),
					`#${mix(i % 2 ? "#5d6e3e" : "#4c5f38", "#8a8a52", step * 0.22).getHexString()}`,
				);
	}
	const stem = trunk(5.1, 0.21, 0.13, "#85725c");
	return merge([
		stem,
		leaves.build(),
		foliage([0, 5, 0], [0.26, 0.32], ["#6d5a3e", "#8a7750"], 0),
	]);
}

/** Touffe d'herbes sèches : des brins penchés, sombres au pied. */
function tuft() {
	const random = seededRandom(11);
	const blades = new Triangles();
	for (let i = 0; i < 15; i++) {
		const turn = i * 2.4;
		const reach = 0.12 + random() * 0.6;
		const at = (along: number, side: number, y: number): Vec3 => [
			Math.cos(turn) * along - Math.sin(turn) * side,
			y,
			Math.sin(turn) * along + Math.cos(turn) * side,
		];
		const [left, right] = [at(0.08, -0.045, 0), at(0.08, 0.045, 0)];
		const tip = at(reach, 0, 0.85 - reach * 0.55 + random() * 0.25);
		// Les deux faces séparément, pour les éclairer pareil.
		blades.add(left, tip, right, "#dcdacb");
		blades.add(left, right, tip, "#dcdacb");
	}
	const geometry = blades.build();
	const { normal, position, color } = geometry.attributes;
	for (let i = 0; i < normal.count; i++) {
		// Éclairée comme le sol, pour se fondre dedans.
		normal.setXYZ(i, 0, 1, 0);
		if (position.getY(i) === 0) color.setXYZ(i, 0.3, 0.3, 0.26);
	}
	return geometry;
}

function Forest({
	plants,
	geometry,
	isLow = false,
}: { plants: Plant[]; geometry: BufferGeometry; isLow?: boolean }) {
	const mesh = useRef<InstancedMesh>(null);
	useLayoutEffect(() => {
		const dummy = new Object3D();
		plants.forEach(({ x, z, scale, turn, tint }, i) => {
			dummy.position.set(x, 0, z);
			dummy.rotation.set(0, turn, 0);
			dummy.scale.setScalar(scale);
			dummy.updateMatrix();
			mesh.current?.setMatrixAt(i, dummy.matrix);
			mesh.current?.setColorAt(i, tint);
		});
		if (!mesh.current) return;
		mesh.current.instanceMatrix.needsUpdate = true;
		mesh.current.computeBoundingSphere();
	}, [plants]);

	return (
		<instancedMesh
			ref={mesh}
			args={[geometry, undefined, plants.length]}
			castShadow={!isLow}
		>
			<meshLambertMaterial vertexColors side={isLow ? 0 : 2} />
		</instancedMesh>
	);
}

const SECTORS = 7;

/**
 * Découpe une plantation en secteurs autour de l'île : ceux qui sont hors champ,
 * ou trop loin pour projeter une ombre visible, ne sont pas dessinés.
 */
const bySector = (plants: Plant[]) =>
	Array.from({ length: SECTORS }, (_, sector) =>
		plants.filter(
			({ x, z }) =>
				Math.floor(((Math.atan2(z, x) / Math.PI + 1) / 2) * SECTORS) %
					SECTORS ===
				sector,
		),
	).filter((group) => group.length);

export default function Trees() {
	const plants = useMemo(plant, []);
	const sectors = useMemo(
		() =>
			(Object.keys(plants) as Kind[]).flatMap((kind) =>
				bySector(plants[kind]).map((group) => ({ kind, group })),
			),
		[plants],
	);
	const shapes = useMemo(
		() => ({ palm: palm(), pine: pine(), cypress: cypress(), tuft: tuft() }),
		[],
	);
	return (
		<>
			{sectors.map(({ kind, group }) => (
				<Forest
					key={`${kind}${group[0].x}`}
					plants={group}
					geometry={shapes[kind]}
					isLow={kind === "tuft"}
				/>
			))}
			<RigidBody type="fixed" colliders={false}>
				{[...plants.palm, ...plants.pine, ...plants.cypress].map(
					({ x, z, scale }) => (
						<CylinderCollider
							key={`${x}${z}`}
							args={[1.5, 0.28 * scale]}
							position={[x, 1.5, z]}
						/>
					),
				)}
			</RigidBody>
		</>
	);
}
