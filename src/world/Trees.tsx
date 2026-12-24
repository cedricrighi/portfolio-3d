import { useFrame } from "@react-three/fiber";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
	type BufferGeometry,
	Color,
	CylinderGeometry,
	IcosahedronGeometry,
	type InstancedMesh,
	LatheGeometry,
	MeshLambertMaterial,
	Object3D,
	Vector2,
	Vector3,
} from "three";
import { SECRETS } from "../secrets";
import { Triangles, type Vec3, merge, mix, tinted } from "./geometry";
import { cliffAt, coastRadius, zoneAt } from "./layout";
import { shared } from "./light";
import { clamp, noise, seededRandom } from "./noise";
import { detail } from "./surfaces";
import { distanceToRoads, terrainAt } from "./terrain";

interface Plant {
	x: number;
	y: number;
	z: number;
	scale: number;
	stretch: number;
	turn: number;
	lean: number;
	/** Nuance propre à chaque plante. */
	tint: Color;
}

type Kind =
	| "palm"
	| "pine"
	| "cypress"
	| "olive"
	| "bush"
	| "tuft"
	| "lavender"
	| "flower";

const DRY_GRASS = ["#8f9459", "#a99c62", "#7c884f", "#bfae74"];
const BLOOMS = ["#d8503a", "#e8c24a", "#e9e2ea", "#b56bb0"];

/** Le champ de lavande, entre la route intérieure et le circuit. */
const FIELD = { x: 70, z: -28, turn: 0.35, rows: 9, length: 34 };

const slopeAt = (x: number, z: number) =>
	Math.hypot(
		terrainAt(x + 1, z) - terrainAt(x - 1, z),
		terrainAt(x, z + 1) - terrainAt(x, z - 1),
	) / 2;

/** Chaque espèce à sa place : bord de mer, plaine, abords du village. */
function plant() {
	const random = seededRandom(23);
	const plants: Record<Kind, Plant[]> = {
		palm: [],
		pine: [],
		cypress: [],
		olive: [],
		bush: [],
		tuft: [],
		lavender: [],
		flower: [],
	};
	const make = (x: number, z: number, scale: number, tint: Color): Plant => ({
		x,
		y: terrainAt(x, z) - 0.06,
		z,
		scale,
		stretch: 0.82 + random() * 0.4,
		turn: random() * 6.28,
		lean: (random() - 0.5) * 0.12,
		tint,
	});
	const spot = (margin: number) => {
		const angle = random() * Math.PI * 2 - Math.PI;
		const edge = coastRadius(angle);
		const radius = Math.sqrt(random()) * (edge - margin);
		return {
			x: Math.cos(angle) * radius,
			z: Math.sin(angle) * radius,
			inland: edge - radius,
			cliff: cliffAt(angle),
		};
	};
	const inField = (x: number, z: number) => {
		const [dx, dz] = [x - FIELD.x, z - FIELD.z];
		const c = Math.cos(FIELD.turn);
		const s = Math.sin(FIELD.turn);
		return Math.abs(dx * c - dz * s) < 13 && Math.abs(dx * s + dz * c) < 20;
	};
	const isFree = (x: number, z: number, road: number, steep: number) => {
		const height = terrainAt(x, z);
		return (
			height > 0.25 &&
			distanceToRoads(x, z) >= road &&
			!zoneAt(x, z) &&
			!inField(x, z) &&
			slopeAt(x, z) < steep
		);
	};

	const placed: Plant[] = [];
	for (let tries = 0; placed.length < 190 && tries < 9000; tries++) {
		const { x, z, inland, cliff } = spot(4);
		if (!isFree(x, z, 3, 0.55)) continue;
		if (placed.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 5)) continue;
		const shade = 0.78 + random() * 0.36;
		const warmth = random() * 0.16;
		const tree = make(
			x,
			z,
			0.72 + random() ** 1.4 * 0.8,
			new Color(shade * (1 + warmth), shade, shade * (0.98 - warmth)),
		);
		const pick = random();
		const grove = noise(x * 0.03 + 60, z * 0.03);
		const kind: Kind =
			inland < 17 && cliff < 0.4
				? "palm"
				: grove > 0.56
					? "olive"
					: pick < 0.62
						? "pine"
						: pick < 0.84
							? "cypress"
							: "olive";
		placed.push(tree);
		plants[kind].push(tree);
	}
	for (let tries = 0; plants.bush.length < 170 && tries < 7000; tries++) {
		const { x, z } = spot(8);
		if (!isFree(x, z, 1.8, 0.95)) continue;
		const shade = 0.75 + random() * 0.4;
		plants.bush.push(
			make(
				x,
				z,
				0.45 + random() ** 2 * 0.8,
				new Color(shade, shade * (0.95 + random() * 0.1), shade * 0.85),
			),
		);
	}
	const isHidden = (x: number, z: number) =>
		SECRETS.some((secret) => Math.hypot(secret.x - x, secret.z - z) < 4);
	for (let tries = 0; plants.tuft.length < 900 && tries < 12000; tries++) {
		const { x, z } = spot(8);
		if (!isFree(x, z, 0.7, 0.7) || isHidden(x, z)) continue;
		plants.tuft.push(
			make(
				x,
				z,
				0.5 + random() ** 2 * 0.85,
				new Color(DRY_GRASS[Math.floor(random() * DRY_GRASS.length)]),
			),
		);
	}
	// Les fleurs poussent par taches d'une même couleur.
	for (let patch = 0, tries = 0; patch < 34 && tries < 900; tries++) {
		const { x, z } = spot(14);
		if (!isFree(x, z, 2.2, 0.35) || isHidden(x, z)) continue;
		const tint = new Color(BLOOMS[patch % BLOOMS.length]);
		patch += 1;
		for (let i = 0; i < 9; i++) {
			const [px, pz] = [x + (random() - 0.5) * 5, z + (random() - 0.5) * 5];
			if (isFree(px, pz, 0.8, 0.45))
				plants.flower.push(make(px, pz, 0.8 + random() * 0.5, tint));
		}
	}
	const c = Math.cos(FIELD.turn);
	const s = Math.sin(FIELD.turn);
	for (let row = 0; row < FIELD.rows; row++)
		for (let i = 0; i < FIELD.length; i++) {
			const u = (row - (FIELD.rows - 1) / 2) * 2.4;
			const v = (i - (FIELD.length - 1) / 2) * 1.02;
			const x = FIELD.x + u * c + v * s;
			const z = FIELD.z - u * s + v * c;
			if (distanceToRoads(x, z) < 1.6) continue;
			const shade = 0.86 + random() * 0.24;
			plants.lavender.push({
				...make(x, z, 0.92 + random() * 0.2, new Color(shade, shade, shade)),
				lean: 0,
			});
		}
	return plants;
}

/** Masse de feuillage : une boule écrasée, bosselée, sombre par-dessous. */
function foliage(
	[x, y, z]: Vec3,
	[width, height]: [number, number],
	[dark, light]: [string, string],
	detail: number,
) {
	const ball = new IcosahedronGeometry(1, detail);
	const { position, normal } = ball.attributes;
	for (let i = 0; i < position.count; i++) {
		const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
		const bump =
			0.76 +
			noise(px * 2.1 + x * 3 + 9, pz * 2.1 + py * 2 + z) * 0.36 +
			noise(px * 5 + 30, pz * 5 + py * 4) * 0.16;
		position.setXYZ(i, px * bump, py * bump, pz * bump);
		normal.setXYZ(i, px, py, pz);
	}
	ball.scale(width, height, width).translate(x, y, z);
	return tinted(ball, (point, normalY) =>
		mix(
			dark,
			light,
			normalY * 0.5 +
				0.42 +
				(noise(point[0] * 3 + 20, point[2] * 3 + 20) - 0.5) * 0.55,
		),
	);
}

const trunk = (
	height: number,
	bottom: number,
	top: number,
	color: string,
	sides = 7,
) =>
	tinted(
		new CylinderGeometry(top, bottom, height, sides, 1, true).translate(
			0,
			height / 2,
			0,
		),
		([, y]) => mix(color, "#2b221b", 0.35 - y * 0.12),
	);

const NEEDLES: [string, string] = ["#34452a", "#7c8c4e"];
const BARK = "#7a604c";

const pine = (detail: number) =>
	merge([
		trunk(4, 0.25, 0.15, BARK),
		trunk(1.9, 0.11, 0.06, BARK, 5).rotateZ(-0.75).translate(0, 2.7, 0),
		trunk(1.9, 0.11, 0.06, BARK, 5).rotateZ(0.8).translate(0, 2.6, 0),
		foliage([0.1, 4.85, 0.1], [1.7, 0.72], NEEDLES, detail),
		foliage([1.35, 4.35, -0.4], [1.25, 0.52], NEEDLES, detail),
		foliage([-1.25, 4.3, 0.45], [1.3, 0.54], NEEDLES, detail),
		foliage([0.2, 4.4, 1.25], [1.1, 0.48], NEEDLES, detail),
		foliage([-0.35, 4.45, -1.2], [1.05, 0.46], NEEDLES, detail),
	]);

function cypress(sides: number) {
	const profile = [
		[0, 0.35],
		[0.42, 0.6],
		[0.6, 1.5],
		[0.57, 2.9],
		[0.42, 4.4],
		[0.22, 5.8],
		[0, 7],
	].map(([radius, height]) => new Vector2(radius, height));
	const body = new LatheGeometry(profile, sides);
	const { position } = body.attributes;
	for (let i = 0; i < position.count; i++) {
		const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
		const bump = 0.8 + noise(x * 4 + 30, y * 1.7 + z * 4) * 0.45;
		position.setXYZ(i, x * bump, y, z * bump);
	}
	return merge([
		trunk(0.8, 0.13, 0.12, BARK, 5),
		tinted(body, ([x, y, z]) =>
			mix(
				"#2d3f28",
				"#637848",
				0.12 + y * 0.075 + noise(x * 5 + 9, y * 2 + z * 5) * 0.6,
			),
		),
	]);
}

const SILVER: [string, string] = ["#4a5a42", "#a3ad85"];

/** Olivier : tronc court et tordu, feuillage argenté. */
const olive = (detail: number) =>
	merge([
		trunk(1.3, 0.34, 0.2, "#8a7a66", 6).rotateZ(0.16),
		trunk(1.3, 0.17, 0.09, "#8a7a66", 5)
			.rotateZ(-0.55)
			.translate(-0.15, 1.15, 0),
		trunk(1.2, 0.16, 0.08, "#8a7a66", 5)
			.rotateZ(0.6)
			.rotateY(0.7)
			.translate(-0.2, 1.15, 0),
		foliage([0.45, 2.6, 0.1], [1.05, 0.82], SILVER, detail),
		foliage([-0.8, 2.45, 0.35], [0.95, 0.72], SILVER, detail),
		foliage([-0.1, 2.75, -0.7], [0.92, 0.74], SILVER, detail),
	]);

const FRONDS = 13;

function palm(steps: number) {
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
		for (let step = 0; step < steps; step++)
			for (const side of [-1, 1])
				leaves.quad(
					spine(step / steps),
					spine((step + 1) / steps),
					edge((step + 1) / steps, side),
					edge(step / steps, side),
					`#${mix(i % 2 ? "#6a7c46" : "#566b3e", "#979658", (step / steps) * 0.9).getHexString()}`,
				);
	}
	return merge([
		trunk(5.1, 0.22, 0.13, "#8d7a62"),
		leaves.build(),
		foliage([0, 5, 0], [0.26, 0.32], ["#6d5a3e", "#8a7750"], 0),
	]);
}

const bush = (detail: number) =>
	merge([
		foliage([0, 0.35, 0], [0.8, 0.6], ["#46532f", "#8c9660"], detail),
		foliage([0.62, 0.24, 0.3], [0.55, 0.42], ["#46532f", "#8c9660"], detail),
	]);

/** Brins : une touffe d'herbe, ou des tiges coiffées d'une fleur. */
function blades(count: number, bloom: boolean) {
	const random = seededRandom(bloom ? 5 : 11);
	const shape = new Triangles();
	for (let i = 0; i < count; i++) {
		const turn = i * 2.4;
		const reach = 0.12 + random() * (bloom ? 0.4 : 0.6);
		const at = (along: number, side: number, y: number): Vec3 => [
			Math.cos(turn) * along - Math.sin(turn) * side,
			y,
			Math.sin(turn) * along + Math.cos(turn) * side,
		];
		const root = bloom ? reach * 0.6 : 0.08;
		const height = bloom
			? 0.34 + random() * 0.22
			: 0.85 - reach * 0.55 + random() * 0.25;
		const width = bloom ? 0.022 : 0.045;
		const [a, b] = [at(root, -width, 0), at(root, width, 0)];
		const tip = at(reach, 0, height);
		// Les deux faces séparément, pour les éclairer pareil.
		shape.add(a, tip, b, bloom ? "#6d7a45" : "#dcdacb");
		shape.add(a, b, tip, bloom ? "#6d7a45" : "#dcdacb");
		if (!bloom) continue;
		const [p, q] = [
			at(reach - 0.075, 0, height + 0.02),
			at(reach + 0.075, 0, height + 0.02),
		];
		const [s, t] = [at(reach, -0.075, height), at(reach, 0.075, height)];
		shape.quad(p, s, q, t, "#ffffff");
		shape.quad(p, t, q, s, "#ffffff");
	}
	const geometry = shape.build();
	const { normal, position, color } = geometry.attributes;
	for (let i = 0; i < normal.count; i++) {
		// Éclairées comme le sol, pour se fondre dedans.
		normal.setXYZ(i, 0, 1, 0);
		if (position.getY(i) === 0) color.setXYZ(i, 0.3, 0.3, 0.26);
	}
	return geometry;
}

/** Pied de lavande : un coussin gris-vert hérissé d'épis violets. */
function lavender(spikes: number) {
	const random = seededRandom(31);
	const shape = new Triangles();
	for (let i = 0; i < spikes; i++) {
		const turn = i * 2.4;
		const out = Math.sqrt((i + 0.5) / spikes);
		const [x, z] = [Math.cos(turn) * out, Math.sin(turn) * out];
		const height = 0.92 - out * 0.34 + random() * 0.12;
		const width = spikes > 20 ? 0.055 : 0.1;
		const [sx, sz] = [-Math.sin(turn) * width, Math.cos(turn) * width];
		const at = (share: number, up: number, side = 0): Vec3 => [
			x * share + sx * side,
			up,
			z * share + sz * side,
		];
		const violet = `#${mix("#7a5cb0", "#b9a0dc", random()).getHexString()}`;
		for (const [a, b] of [
			[-1, 1],
			[1, -1],
		]) {
			shape.add(
				at(0.35, 0, a),
				at(0.35, 0, b),
				at(0.62, height * 0.62, a),
				"#7d8a66",
			);
			shape.add(
				at(0.58, height * 0.45, a * 1.3),
				at(0.58, height * 0.45, b * 1.3),
				at(0.72, height),
				violet,
			);
		}
	}
	const geometry = shape.build();
	const { normal } = geometry.attributes;
	for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
	return merge([
		foliage([0, 0.12, 0], [0.62, 0.34], ["#75825f", "#9a8fc0"], 1),
		geometry,
	]);
}

/** Feuillage moucheté : paquets de feuilles éclairés, creux sombres. */
const MOTTLED = /* glsl */ `
float leafy = smoothstep(34.0, 6.0, vFogDepth) * green;
if (leafy > 0.01) {
	vec2 leafAt = vLeaf.xz * 0.74 + vLeaf.y * vec2(0.63, 0.48) + vSeed * 7.0;
	float clump = texture2D(detail, leafAt).b * 1.05 + texture2D(detail, leafAt * 0.31).a * 0.3 + 0.04;
	diffuseColor.rgb *= mix(1.0, 0.46 + 0.95 * clump, leafy);
}`;

/** Le vent : chaque plante ondule à son rythme, plus fort vers la cime. */
const wind = { value: 0 };
function windy(
	leaves: boolean,
	strength: number,
	base: number,
	side: 0 | 2,
	shape = 0,
) {
	const material = new MeshLambertMaterial({ vertexColors: true, side });
	material.onBeforeCompile = (shader) => {
		shader.uniforms.wind = wind;
		shader.uniforms.detail = { value: detail };
		shader.uniforms.sunlight = shared.sunlight;
		shader.uniforms.level = shared.level;
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>
				uniform sampler2D detail;
				uniform vec3 sunlight;
				uniform vec2 level;
				varying vec3 vLeaf;
				varying float vSeed;`,
			)
			.replace(
				"#include <map_fragment>",
				`float green = step(vColor.r, vColor.g * 1.02);
				${leaves && shape > 0 ? MOTTLED : ""}`,
			)
			.replace(
				"#include <opaque_fragment>",
				`// À contre-jour, le soleil traverse les feuilles.
				float through = pow(max(dot(normalize(-vViewPosition), (viewMatrix * vec4(fogSun, 0.0)).xyz), 0.0), 4.0);
				outgoingLight += diffuseColor.rgb * sunlight * through * green * 0.55 * (1.0 - level.y) * (1.0 - ambiance.w);
				#include <opaque_fragment>`,
			);
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nuniform float wind;\nvarying vec3 vLeaf;\nvarying float vSeed;",
			)
			.replace(
				"#include <begin_vertex>",
				`#include <begin_vertex>
				float seed = fract(instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 0.417);
				vLeaf = position;
				vSeed = seed;
				// Chaque plante a sa propre silhouette, sans modèle supplémentaire.
				vec3 lump = sin(position.yzx * vec3(1.9, 2.3, 2.1) + seed * 31.0);
				float crown = smoothstep(${(base * 0.6).toFixed(2)}, ${(base * 1.6 + 0.2).toFixed(2)}, position.y);
				transformed += lump * crown * ${shape.toFixed(3)};
				// Les rafales traversent l'île d'ouest en est.
				float gust = wind + instanceMatrix[3].x * 0.09 + instanceMatrix[3].z * 0.06;
				float squall = 0.65 + 0.9 * smoothstep(0.1, 0.9, sin(wind * 0.31 - instanceMatrix[3].x * 0.028 + instanceMatrix[3].z * 0.011) * 0.5 + 0.5);
				float bend = ${strength.toFixed(3)} * squall * max(position.y - ${base.toFixed(2)}, 0.0);
				transformed.x += bend * (sin(gust * 1.1) * 0.6 + sin(gust * 2.7 + position.y) * 0.25);
				transformed.z += bend * sin(gust * 1.4 + 1.7) * 0.4;`,
			);
	};
	material.customProgramCacheKey = () => `vent${strength}${base}${leaves}`;
	return material;
}

/** Côté des carrés de plantation : ceux qui sont hors champ sont ignorés. */
const TILE = 52;
/** Au-delà, une version allégée de la plante suffit. */
const NEAR = 62;

interface Batch {
	kind: Kind;
	plants: Plant[];
	center: Vector3;
}

const center = new Vector3();

function Forest({
	batch,
	shapes,
	material,
	share,
	reach,
}: {
	batch: Batch;
	/** Version détaillée, puis version lointaine. */
	shapes: [BufferGeometry, BufferGeometry];
	material: MeshLambertMaterial;
	share: number;
	/** Distance à laquelle les petites plantes disparaissent. */
	reach: number;
}) {
	const mesh = useRef<InstancedMesh>(null);
	const { plants } = batch;
	const isLow = reach < 1000;
	useLayoutEffect(() => {
		const dummy = new Object3D();
		plants.forEach((one, i) => {
			dummy.position.set(one.x, one.y, one.z);
			dummy.rotation.set(one.lean, one.turn, one.lean * 0.6);
			const wide = 0.84 + ((one.turn * 7.3) % 1) * 0.34;
			dummy.scale.set(
				one.scale * wide,
				one.scale * one.stretch,
				one.scale * (1.92 - wide) * 0.96,
			);
			dummy.updateMatrix();
			mesh.current?.setMatrixAt(i, dummy.matrix);
			mesh.current?.setColorAt(i, one.tint);
		});
		if (!mesh.current) return;
		mesh.current.instanceMatrix.needsUpdate = true;
		mesh.current.computeBoundingSphere();
	}, [plants]);

	useFrame(({ camera }) => {
		if (!mesh.current) return;
		const distance = center
			.copy(batch.center)
			.setY(camera.position.y)
			.distanceTo(camera.position);
		mesh.current.visible = distance < reach;
		const shape = shapes[distance < NEAR ? 0 : 1];
		if (mesh.current.geometry !== shape) mesh.current.geometry = shape;
	});

	return (
		<instancedMesh
			ref={mesh}
			args={[shapes[1], material, plants.length]}
			count={Math.ceil(plants.length * (isLow ? share : 1))}
			castShadow={!isLow}
		/>
	);
}

function split(plants: Record<Kind, Plant[]>): Batch[] {
	return (Object.keys(plants) as Kind[]).flatMap((kind) => {
		const tiles = new Map<string, Plant[]>();
		for (const one of plants[kind]) {
			const key = `${Math.floor(one.x / TILE)},${Math.floor(one.z / TILE)}`;
			const tile = tiles.get(key);
			if (tile) tile.push(one);
			else tiles.set(key, [one]);
		}
		return [...tiles.values()].map((group) => ({
			kind,
			plants: group,
			center: group
				.reduce((sum, { x, z }) => sum.add({ x, y: 0, z }), new Vector3())
				.divideScalar(group.length),
		}));
	});
}

const LOW: Partial<Record<Kind, number>> = {
	tuft: 105,
	flower: 95,
};

/**
 * @param share part des herbes et des fleurs affichée
 * @param distance multiplie la distance où elles disparaissent
 */
export default function Trees({
	share,
	distance,
	leafy,
}: {
	share: number;
	distance: number;
	/** Feuillage moucheté de près. */
	leafy: boolean;
}) {
	const plants = useMemo(plant, []);
	const batches = useMemo(() => split(plants), [plants]);
	const shapes = useMemo((): Record<Kind, [BufferGeometry, BufferGeometry]> => {
		const tuft = blades(15, false);
		const flower = blades(6, true);
		return {
			pine: [pine(2), pine(1)],
			olive: [olive(2), olive(1)],
			palm: [palm(6), palm(3)],
			cypress: [cypress(16), cypress(8)],
			bush: [bush(2), bush(1)],
			lavender: [lavender(30), lavender(12)],
			tuft: [tuft, blades(7, false)],
			flower: [flower, flower],
		};
	}, []);
	const materials = useMemo((): Record<Kind, MeshLambertMaterial> => {
		const tree = windy(leafy, 0.03, 1.6, 2, 0.11);
		const low = windy(leafy, 0.11, 0, 0);
		return {
			pine: tree,
			olive: tree,
			cypress: windy(leafy, 0.034, 0.8, 2, 0.09),
			palm: windy(leafy, 0.05, 1.5, 2, 0.07),
			bush: windy(leafy, 0.06, 0.1, 0, 0.09),
			lavender: windy(leafy, 0.09, 0.1, 0),
			tuft: low,
			flower: low,
		};
	}, [leafy]);

	useFrame((_, delta) => {
		wind.value += Math.min(delta, 0.1);
	});

	return (
		<>
			{batches.map((batch) => (
				<Forest
					key={`${batch.kind}${batch.plants[0].x}`}
					batch={batch}
					shapes={shapes[batch.kind]}
					material={materials[batch.kind]}
					share={share}
					reach={
						(LOW[batch.kind] ?? Number.POSITIVE_INFINITY) *
						clamp(distance, 0.5, 1)
					}
				/>
			))}
			<RigidBody type="fixed" colliders={false}>
				{[
					...plants.palm,
					...plants.pine,
					...plants.cypress,
					...plants.olive,
				].map(({ x, y, z, scale }) => (
					<CylinderCollider
						key={`${x}${z}`}
						args={[1.6, 0.28 * scale]}
						position={[x, y + 1.5, z]}
					/>
				))}
			</RigidBody>
		</>
	);
}
