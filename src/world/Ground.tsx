import {
	CuboidCollider,
	CylinderCollider,
	RigidBody,
} from "@react-three/rapier";
import { useMemo } from "react";
import { Color } from "three";
import { grain, grid, mix, noise } from "./geometry";
import { COAST_STEPS, HILL, coastRadius } from "./layout";
import { LAND } from "./palette";

/** Herbe rase, plus sèche ou plus verte selon les endroits. */
function meadow(x: number, z: number) {
	const patch =
		noise(x * 0.035 + 40, z * 0.035) * 0.7 + noise(x * 0.12, z * 0.12) * 0.3;
	return mix(LAND.deep, LAND.grass, patch * 2).lerp(
		new Color(LAND.dry),
		Math.min(1, Math.max(0, patch * 2.4 - 1)),
	);
}

const beach = (angle: number) => 9 + Math.sin(angle * 7) * 2.5;

/** Anneaux d'herbe, de plus en plus serrés vers la plage. */
const MEADOW = Array.from({ length: 24 }, (_, i) => (i / 23) ** 0.8);
/** Part de plage déjà traversée. Au-delà de 1, le sable plonge sous l'eau. */
const SHORE: [number, number][] = [
	[0.25, 0.02],
	[0.6, 0.02],
	[1, -0.05],
	[1.35, -0.75],
	[2, -2.6],
];

function landGeometry() {
	return grid(MEADOW.length + SHORE.length, COAST_STEPS, (row, column) => {
		const angle = (column / COAST_STEPS) * Math.PI * 2 - Math.PI;
		const coast = coastRadius(angle);
		const start = coast - beach(angle);
		if (row < MEADOW.length) {
			const radius = MEADOW[row] * start;
			const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
			const color = meadow(x, z);
			if (row === MEADOW.length - 1) color.lerp(new Color(LAND.sand), 0.45);
			return { point: [x, 0, z], color };
		}
		const [share, height] = SHORE[row - MEADOW.length];
		const radius = start + share * beach(angle);
		return {
			point: [Math.cos(angle) * radius, height, Math.sin(angle) * radius],
			color: mix(LAND.sand, LAND.wet, (share - 0.85) * 3),
		};
	});
}

const HILL_ROWS = 22;
const HILL_SIDES = 56;

/** Un piton calcaire, couvert de garrigue à sa base. */
function hillGeometry() {
	/** Bosse arrondie, nulle au-delà de son rayon. */
	const dome = (x: number, z: number, radius: number) =>
		Math.max(0, 1 - (x * x + z * z) / radius ** 2) ** 1.7;
	const height = (x: number, z: number) => {
		const away = Math.min(1, Math.hypot(x, z) / HILL.radius);
		const cover = Math.min(1, (1 - away) * 3.5);
		const crest = 1 - Math.abs(noise(x * 0.08 + 7, z * 0.08 + 3) * 2 - 1);
		const detail = noise(x * 0.3, z * 0.3 + 20) - 0.5;
		return (
			cover *
			(Math.max(dome(x + 6, z + 1, 27) * 17, dome(x - 10, z - 3, 22) * 12) +
				crest * 5.5 +
				detail * 3)
		);
	};
	return grid(HILL_ROWS, HILL_SIDES, (row, column) => {
		const angle = (column / HILL_SIDES) * Math.PI * 2;
		const radius = (row / (HILL_ROWS - 1)) * HILL.radius;
		const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
		const y = height(x, z);
		const slope = Math.hypot(
			height(x + 0.8, z) - height(x - 0.8, z),
			height(x, z + 0.8) - height(x, z - 0.8),
		);
		const rocky =
			(y - 7) / 9 + (slope - 1.6) * 0.45 + (noise(x * 0.25, z * 0.25) - 0.5);
		const rock = mix(LAND.cliff, LAND.rock, noise(x * 0.18, y * 0.7) * 1.3);
		return {
			point: [x, y, z],
			color: meadow(x + HILL.x, z + HILL.z).lerp(
				rock,
				Math.min(1, Math.max(0, rocky)),
			),
		};
	});
}

export default function Ground() {
	const land = useMemo(landGeometry, []);
	const hill = useMemo(hillGeometry, []);

	return (
		<>
			<mesh geometry={land} receiveShadow>
				<meshLambertMaterial vertexColors map={grain} side={2} />
			</mesh>
			<mesh
				geometry={hill}
				position={[HILL.x, 0, HILL.z]}
				castShadow
				receiveShadow
			>
				<meshLambertMaterial vertexColors map={grain} side={2} />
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
