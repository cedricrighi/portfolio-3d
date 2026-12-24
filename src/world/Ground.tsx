import {
	RigidBody,
	TrimeshCollider,
	interactionGroups,
} from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color } from "three";
import { GROUND_GROUP } from "../car/Car";
import { mix } from "./geometry";
import { cliffAt, coastRadius } from "./layout";
import { clamp, noise, smoothstep } from "./noise";
import { LAND } from "./palette";
import { type Fineness, earthMaterial } from "./surfaces";
import { CELL, GRID, heights, holes, roadAt } from "./terrain";

const { left, top, columns, rows } = GRID;
/** Mailles par morceau : chaque morceau hors champ n'est pas dessiné. */
const CHUNK = 17;
/** Sous l'eau, inutile de dessiner le fond. */
const DEEP = -2.9;

const heightOf = (column: number, row: number) =>
	heights[clamp(row, 0, rows - 1) * columns + clamp(column, 0, columns - 1)];

const sand = new Color(LAND.sand);
const gravel = new Color("#a8976f");

/** Herbe rase, plus sèche ou plus verte selon les endroits. */
function meadow(x: number, z: number) {
	const patch =
		noise(x * 0.035 + 40, z * 0.035) * 0.7 + noise(x * 0.12, z * 0.12) * 0.3;
	return mix(LAND.deep, LAND.grass, patch * 2).lerp(
		new Color(LAND.dry),
		clamp(patch * 2.4 - 1),
	);
}

function tint(x: number, y: number, z: number, slope: number) {
	const angle = Math.atan2(z, x);
	const inland = coastRadius(angle) - Math.hypot(x, z);
	const color = meadow(x, z);
	const beach = smoothstep(
		14.5,
		8,
		inland + (noise(x * 0.2, z * 0.2) - 0.5) * 5,
	);
	let sandy = y < 3.2 ? beach * (1 - cliffAt(angle) * 0.8) : 0;
	color.lerp(sand, sandy);
	if (y < 0) color.lerp(new Color(LAND.wet), clamp(-y * 1.6));
	const road = roadAt(x, z);
	if (road && !road.sample.tunnel && !road.sample.bridge) {
		const shoulder = smoothstep(4.5, 0.5, road.edge);
		color.lerp(gravel, 0.55 * shoulder);
		sandy = Math.max(sandy, shoulder * 0.45);
	}
	// La roche affleure sur les pentes, avec des strates horizontales.
	const strata =
		noise(x * 0.05 + 9, y * 0.85) * 0.75 + noise(x * 0.3, z * 0.3) * 0.4;
	const rock = mix(LAND.cliff, LAND.rock, strata * 1.25);
	const bare =
		smoothstep(0.42, 0.85, slope + (noise(x * 0.17, z * 0.17) - 0.5) * 0.36) +
		smoothstep(22, 34, y) * 0.5;
	return {
		color: color.lerp(rock, clamp(bare)),
		kind: [sandy * (1 - clamp(bare)), clamp(bare)],
	};
}

function build() {
	const chunks: BufferGeometry[] = [];
	const solid = { points: [] as number[], index: [] as number[] };
	const colors = new Float32Array(columns * rows * 3);
	const normals = new Float32Array(columns * rows * 3);
	const kinds = new Float32Array(columns * rows * 2);
	for (let row = 0; row < rows; row++)
		for (let column = 0; column < columns; column++) {
			const i = row * columns + column;
			const y = heights[i];
			const [x, z] = [left + column * CELL, top + row * CELL];
			const nx = heightOf(column - 1, row) - heightOf(column + 1, row);
			const nz = heightOf(column, row - 1) - heightOf(column, row + 1);
			const length = Math.hypot(nx, CELL * 2, nz);
			normals.set([nx / length, (CELL * 2) / length, nz / length], i * 3);
			const { color, kind } = tint(x, y, z, Math.hypot(nx, nz) / (CELL * 2));
			const { r, g, b } = color;
			kinds.set(kind, i * 2);
			colors.set([r, g, b], i * 3);
			solid.points.push(x, y, z);
		}

	for (let r0 = 0; r0 < rows - 1; r0 += CHUNK)
		for (let c0 = 0; c0 < columns - 1; c0 += CHUNK) {
			const known = new Map<number, number>();
			const position: number[] = [];
			const normal: number[] = [];
			const color: number[] = [];
			const uv: number[] = [];
			const kind: number[] = [];
			const index: number[] = [];
			const vertex = (i: number) => {
				const seen = known.get(i);
				if (seen !== undefined) return seen;
				const [x, y, z] = solid.points.slice(i * 3, i * 3 + 3);
				position.push(x, y, z);
				normal.push(...normals.subarray(i * 3, i * 3 + 3));
				color.push(...colors.subarray(i * 3, i * 3 + 3));
				uv.push(x / 9, z / 9 + y / 9);
				kind.push(kinds[i * 2], kinds[i * 2 + 1]);
				known.set(i, known.size);
				return known.size - 1;
			};
			for (let row = r0; row < Math.min(r0 + CHUNK, rows - 1); row++)
				for (
					let column = c0;
					column < Math.min(c0 + CHUNK, columns - 1);
					column++
				) {
					const a = row * columns + column;
					const corners = [a, a + 1, a + columns, a + columns + 1];
					if (holes[a] || corners.every((i) => heights[i] < DEEP)) continue;
					// La même diagonale que terrainAt, pour rouler sur ce qu'on voit.
					const [p, q, s, t] = corners;
					index.push(vertex(p), vertex(s), vertex(q));
					index.push(vertex(q), vertex(s), vertex(t));
					solid.index.push(p, s, q, q, s, t);
				}
			if (!index.length) continue;
			const geometry = new BufferGeometry();
			const set = (name: string, values: number[], size: number) =>
				geometry.setAttribute(
					name,
					new BufferAttribute(new Float32Array(values), size),
				);
			set("position", position, 3);
			set("normal", normal, 3);
			set("color", color, 3);
			set("uv", uv, 2);
			set("kind", kind, 2);
			geometry.setIndex(index);
			chunks.push(geometry);
		}
	return { chunks, solid };
}

/** Le relief de l'île, découpé en morceaux. */
export default function Ground({ fineness }: { fineness: Fineness }) {
	const { chunks, solid } = useMemo(build, []);
	const material = useMemo(() => earthMaterial(fineness), [fineness]);
	useEffect(() => () => material.dispose(), [material]);
	useEffect(
		() => () => {
			for (const chunk of chunks) chunk.dispose();
		},
		[chunks],
	);
	return (
		<>
			{chunks.map((geometry) => (
				<mesh
					key={geometry.uuid}
					geometry={geometry}
					material={material}
					castShadow
					receiveShadow
				/>
			))}
			{/* Pour les objets qu'on renverse : la voiture, elle, suit terrain.ts. */}
			<RigidBody type="fixed" colliders={false}>
				<TrimeshCollider
					args={[solid.points, solid.index]}
					collisionGroups={interactionGroups(GROUND_GROUP)}
				/>
			</RigidBody>
		</>
	);
}
