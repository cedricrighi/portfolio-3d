import { useFrame } from "@react-three/fiber";
import {
	CuboidCollider,
	CylinderCollider,
	RigidBody,
} from "@react-three/rapier";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	IcosahedronGeometry,
	type InstancedMesh,
	type Material,
	type Mesh,
	MeshLambertMaterial,
	Object3D,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { settings } from "../settings";
import { Builder, Built, bench, lamp, lampGlow } from "./Builder";
import { Triangles, type Vec3, mix, plaster } from "./geometry";
import { HARBOUR, VIEWPOINT, cliffAt, coastRadius } from "./layout";
import { clamp, noise, seededRandom } from "./noise";
import { LAND, WHITE } from "./palette";
import { type Fineness, earthMaterial } from "./surfaces";
import { SEA_LEVEL, distanceToRoads, terrainAt } from "./terrain";

// Le littoral : port, promenade, plage, rochers et belvédère.

const WOOD = "#b08d63";
const WOOD_DARK = "#8a6c4b";
const STONE = "#cdbf9f";

// ——— Port ———

/** Pontons : abscisse et longueur, à partir du quai. */
const PONTOONS = [
	{ x: 31, length: 22 },
	{ x: 53, length: 19 },
];
const QUAY_EDGE = HARBOUR.z + HARBOUR.halfDepth;

function harbour() {
	const b = new Builder().at(0, 0, 0);
	const { x, z, halfWidth, halfDepth, y } = HARBOUR;
	const [w, d] = [halfWidth + 1.2, halfDepth + 1.2];
	// Murs du quai, qui descendent sous l'eau, et couronnement.
	for (const side of [-1, 1])
		b.box([x + side * w, -3.4, z + 1.2], [0.7, 3.75, d * 2 - 2], STONE);
	b.box([x, -3.4, z + d], [w * 2 + 0.7, 3.75, 0.8], STONE);
	b.box([x, y, z + d], [w * 2 + 0.9, 0.14, 1], "#e0d4b7");
	for (let i = 0; i < 9; i++) {
		b.at(x - w + 2.6 + i * 4.9, y + 0.14, z + d);
		b.tube([0, 0, 0], 0.16, 0.13, 0.42, "#30373b", 10);
		b.tube([0, 0.42, 0], 0.22, 0.2, 0.09, "#30373b", 10);
	}
	for (const { x: px, length } of PONTOONS) {
		b.at(px, 0, QUAY_EDGE + 1.2);
		for (let i = 0; i < length / 0.5; i++)
			b.box(
				[0, -0.42, i * 0.5 + 0.25],
				[2.1, 0.08, 0.45],
				i % 3 ? WOOD : "#a5835a",
			);
		for (const side of [-0.95, 0.95])
			b.box([side, -0.56, length / 2], [0.14, 0.16, length], WOOD_DARK);
		for (let i = 0; i <= length / 5; i++)
			for (const side of [-1.05, 1.05])
				b.tube([side, -3.4, i * 5 + 0.4], 0.12, 0.12, 3.85, WOOD_DARK, 8);
	}
	// Capitainerie, tout au bout du quai.
	b.at(x + halfWidth - 3.2, y, z - 0.4);
	b.box([0, 0, 0], [4.4, 2.9, 3.4], WHITE);
	b.box([0, 2.9, 0], [5.4, 0.16, 4.4], "#c9a27a");
	b.box([0, 0.02, 1.71], [1, 2.1, 0.06], "#4d7f96");
	for (const side of [-1.45, 1.45])
		b.box([side, 1, 1.71], [0.95, 1.1, 0.06], "#39464c");
	b.box([-2.21, 1, 0], [0.06, 1.1, 1.6], "#39464c");
	b.tube([1.6, 3, -1.2], 0.04, 0.03, 4, "#e9e5db", 6);
	b.quad(
		[1.62, 6.9, -1.2],
		[2.8, 6.8, -1.2],
		[2.8, 6.1, -1.2],
		[1.62, 6.2, -1.2],
		"#c05a45",
	);
	for (const [lx, lz] of [
		[x - 14, z - 2.8],
		[x, z - 2.8],
	])
		lamp(b.at(lx, y, lz), 4);
	return b.build();
}

const harbourLights = () => {
	const b = new Builder();
	for (const lx of [HARBOUR.x - 14, HARBOUR.x])
		lampGlow(b.at(lx, HARBOUR.y, HARBOUR.z - 2.8), 4);
	return b.build();
};

/** Voilier : coque effilée, pont, mât, et voiles hissées ou ferlées. */
function sailboat(sails: boolean, stripe: string) {
	const boat = new Triangles();
	const stations = Array.from({ length: 11 }, (_, i) => {
		const t = i / 10;
		const half = 1.05 * Math.sin(Math.PI * (0.22 + t * 0.78)) ** 0.7;
		return { z: -3 + t * 6.4, half, sheer: 0.95 + t * t * 0.35 };
	});
	for (let i = 0; i < stations.length - 1; i++) {
		const [a, b] = [stations[i], stations[i + 1]];
		for (const side of [-1, 1]) {
			const at =
				(share: number, height: number, mixed = 0) =>
				(s: typeof a): Vec3 => [
					side * s.half * share,
					height + mixed * s.sheer,
					s.z,
				];
			const rail = at(1, 0, 1);
			const band = at(0.93, 0.2, 0.55);
			const water = at(0.74, 0.12);
			const keel = at(0, -0.4);
			boat.quad(rail(a), rail(b), band(b), band(a), WHITE);
			boat.quad(band(a), band(b), water(b), water(a), WHITE);
			boat.quad(water(a), water(b), keel(b), keel(a), stripe);
			boat.quad(
				rail(a),
				rail(b),
				[0, b.sheer, b.z],
				[0, a.sheer, a.z],
				"#b8966a",
			);
		}
	}
	const stern = stations[0];
	boat.quad(
		[-stern.half, stern.sheer, stern.z],
		[stern.half, stern.sheer, stern.z],
		[stern.half * 0.74, 0.12, stern.z],
		[-stern.half * 0.74, 0.12, stern.z],
		WHITE,
	);
	const cabin: Vec3[] = [
		[-0.5, 1.4, -0.9],
		[0.5, 1.4, -0.9],
		[0.4, 1.4, 1.2],
		[-0.4, 1.4, 1.2],
	];
	const base: Vec3[] = [
		[-0.62, 0.96, -1.2],
		[0.62, 0.96, -1.2],
		[0.5, 1, 1.5],
		[-0.5, 1, 1.5],
	];
	boat.quad(cabin[0], cabin[1], cabin[2], cabin[3], WHITE);
	for (let i = 0; i < 4; i++) {
		const n = (i + 1) % 4;
		boat.quad(base[i], base[n], cabin[n], cabin[i], i % 2 ? "#44545b" : WHITE);
	}
	for (const [dx, dz] of [
		[0.05, 0],
		[0, 0.05],
	])
		boat.quad(
			[-dx, 0.9, 0.4 - dz],
			[dx, 0.9, 0.4 + dz],
			[dx, 9.4, 0.4 + dz],
			[-dx, 9.4, 0.4 - dz],
			"#8b9296",
		);
	if (sails) {
		boat.add([0, 2, 0.3], [0.5, 2, -2.9], [0, 9.2, 0.3], "#f1ebde");
		boat.add([0, 1.3, 3.2], [0.35, 1.8, 0.7], [0, 8.2, 0.5], "#e6dfd0");
	} else {
		boat.quad(
			[-0.09, 2, 0.3],
			[0.09, 2, 0.3],
			[0.09, 1.95, -2.7],
			[-0.09, 1.95, -2.7],
			"#4d6b84",
		);
		boat.quad(
			[0, 1.9, 0.3],
			[0, 2.18, 0.3],
			[0, 2.1, -2.7],
			[0, 1.85, -2.7],
			"#4d6b84",
		);
	}
	return boat.build();
}

interface Mooring {
	x: number;
	z: number;
	turn: number;
	model: number;
	/** Route suivie au large ; absente à quai. */
	course?: { angle: number; offshore: number; speed: number };
}

/** Au large, voiles dehors, et à quai, voiles rentrées. */
const FLEET: Mooring[] = [
	...[
		[2.75, 26],
		[-2.72, 40],
		[0.15, 32],
		[-0.75, 44],
		[1.98, 44],
	].map(([angle, offshore], i) => {
		const radius = coastRadius(angle) + offshore;
		return {
			x: Math.cos(angle) * radius,
			z: Math.sin(angle) * radius,
			turn: angle * 3,
			model: 0,
			course: { angle, offshore, speed: (i % 2 ? -1 : 1) * (1.5 + i * 0.25) },
		};
	}),
	...PONTOONS.flatMap(({ x, length }, p) =>
		[-1, 1].flatMap((side) =>
			Array.from({ length: Math.floor(length / 5.4) }, (_, i) => i)
				.filter((i) => (i * 3 + p + side) % 4 !== 1)
				.map((i) => ({
					x: x + side * 4.6,
					z: QUAY_EDGE + 5 + i * 5.2,
					turn: (-side * Math.PI) / 2 + 0.03 * i,
					model: 1 + ((i + p) % 2),
				})),
		),
	),
];

function Boats() {
	const fleet = useRef<(Mesh | null)[]>([]);
	const shapes = useMemo(
		() => [
			sailboat(true, "#2f4a5a"),
			sailboat(false, "#2f4a5a"),
			sailboat(false, "#a34a37"),
		],
		[],
	);
	const wake = useMemo(wakeShape, []);
	const cruise = useRef(0);
	useFrame(({ clock }, delta) => {
		if (settings.get().life) cruise.current += Math.min(delta, 0.1);
		fleet.current.forEach((boat, i) => {
			if (!boat) return;
			const { model, course } = FLEET[i];
			const t = clock.elapsedTime * 0.7 + i * 1.7;
			const calm = model ? 0.45 : 1;
			boat.position.y = SEA_LEVEL - 0.05 + Math.sin(t) * 0.08 * calm;
			boat.rotation.z = (model ? 0 : 0.06) + Math.sin(t * 0.8) * 0.035 * calm;
			boat.rotation.x = model ? 0 : Math.sin(t * 0.9 + 1) * 0.022;
			if (!course) return;
			// Au large, les voiliers font lentement le tour de l'île.
			const angle = course.angle + (cruise.current * course.speed) / 170;
			const at = (a: number) => {
				const radius = coastRadius(a) + course.offshore;
				return [Math.cos(a) * radius, Math.sin(a) * radius];
			};
			const [x, z] = at(angle);
			const [nx, nz] = at(angle + 0.03 * Math.sign(course.speed));
			boat.position.x = x;
			boat.position.z = z;
			boat.rotation.y = Math.atan2(nx - x, nz - z);
		});
	});
	return FLEET.map(({ x, z, turn, model, course }, i) => (
		<mesh
			key={`${x}${z}`}
			ref={(node) => {
				fleet.current[i] = node;
			}}
			geometry={shapes[model]}
			position={[x, SEA_LEVEL, z]}
			rotation={[0, turn, 0]}
			castShadow={!course}
		>
			<meshLambertMaterial vertexColors side={2} />
			{course && (
				<mesh geometry={wake} position={[0, 0.09, -2.6]} renderOrder={2}>
					<meshLambertMaterial
						vertexColors
						transparent
						depthWrite={false}
						side={2}
					/>
				</mesh>
			)}
		</mesh>
	));
}

/** Sillage en V, qui s'efface derrière le bateau. */
function wakeShape() {
	const length = 17;
	const position: number[] = [];
	const color: number[] = [];
	const normal: number[] = [];
	const steps = 9;
	for (const side of [-1, 1])
		for (let i = 0; i < steps; i++) {
			const edge = (k: number, share: number) => {
				const t = k / steps;
				position.push(side * (0.25 + t * 2.9 * share), 0, -t * length);
				normal.push(0, 1, 0);
				color.push(0.95, 0.97, 0.97, (1 - t) ** 1.6 * (share > 0.8 ? 0.6 : 0));
			};
			edge(i, 1);
			edge(i + 1, 1);
			edge(i + 1, 0.55);
			edge(i, 1);
			edge(i + 1, 0.55);
			edge(i, 0.55);
		}
	const geometry = new BufferGeometry();
	const set = (name: string, values: number[], size: number) =>
		geometry.setAttribute(
			name,
			new BufferAttribute(new Float32Array(values), size),
		);
	set("position", position, 3);
	set("normal", normal, 3);
	set("color", color, 4);
	return geometry;
}

// ——— Promenade et plage ———

/** Le chemin suit la plage du sud, entre le circuit et le sable. */
const WALK = Array.from({ length: 74 }, (_, i) => {
	const angle = 1.36 + (i / 73) * 1.02;
	const radius = coastRadius(angle) - 13.2;
	return { angle, x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
});
const WALK_LAMPS = [4, 19, 34, 49, 64];
const WALK_BENCHES = [11, 27, 42, 57];
const seat = (i: number, out: number) => {
	const { angle, x, z } = WALK[i];
	const [px, pz] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
	return { x: px, y: terrainAt(px, pz), z: pz, turn: Math.PI / 2 - angle };
};

const SPOTS = [-0.24, 0.55, 0.64, 2.3, 2.42, 1.72, 1.95, 2.56].map(
	(angle, i) => {
		const radius = coastRadius(angle) - 5.4;
		const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
		return {
			x,
			z,
			y: terrainAt(x, z),
			turn: angle,
			color: ["#ece4d2", "#c4785a", "#53788a"][i % 3],
		};
	},
);

function promenade() {
	const b = new Builder().at(0, 0, 0);
	for (let i = 0; i < WALK.length - 1; i++) {
		const edge = (k: number, out: number): Vec3 => {
			const { angle, x, z } = WALK[k];
			const [px, pz] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
			return [px, Math.max(terrainAt(px, pz), terrainAt(x, z)) + 0.07, pz];
		};
		b.quad(
			edge(i, -1.3),
			edge(i + 1, -1.3),
			edge(i + 1, 1.3),
			edge(i, 1.3),
			i % 2 ? "#d6c7a5" : "#cdbd99",
		);
		b.quad(
			edge(i, 1.3),
			edge(i + 1, 1.3),
			edge(i + 1, 1.5),
			edge(i, 1.5),
			"#e5dabf",
		);
	}
	for (const i of WALK_LAMPS) {
		const { x, y, z, turn } = seat(i, -1.8);
		lamp(b.at(x, y, z, turn), 4);
	}
	for (const i of WALK_BENCHES) {
		const { x, y, z, turn } = seat(i, -0.9);
		bench(b.at(x, y + 0.06, z, turn));
	}
	for (const { x, y, z, turn, color } of SPOTS) {
		b.at(x, y, z, turn);
		b.tube([0, -0.2, 0], 0.035, 0.035, 2.5, WOOD, 6);
		b.tube([0, 2, 0], 1.65, 0.03, 0.5, color, 14);
		for (const side of [-0.95, 0.95]) {
			b.box([side, 0.16, 0.4], [0.62, 0.06, 1.5], WOOD);
			b.box([side, 0.22, 0.4], [0.56, 0.05, 1.45], color);
			b.box([side, 0.24, -0.45], [0.56, 0.5, 0.08], color);
		}
	}
	return b.build();
}

const promenadeLights = () => {
	const b = new Builder();
	for (const i of WALK_LAMPS) {
		const { x, y, z, turn } = seat(i, -1.8);
		lampGlow(b.at(x, y, z, turn), 4);
	}
	return b.build();
};

// ——— Belvédère ———

function viewpoint() {
	const b = new Builder().at(VIEWPOINT.x, VIEWPOINT.y, VIEWPOINT.z);
	// Dallage circulaire et muret, ouvert du côté de la route.
	const sides = 28;
	for (let i = 0; i < sides; i++) {
		const a = (i / sides) * Math.PI * 2;
		const c = ((i + 1) / sides) * Math.PI * 2;
		const rim = (angle: number, radius: number, y: number): Vec3 => [
			Math.sin(angle) * radius,
			y,
			Math.cos(angle) * radius,
		];
		b.quad(
			[0, 0.05, 0],
			rim(a, 5.4, 0.05),
			rim(c, 5.4, 0.05),
			[0, 0.05, 0],
			i % 2 ? "#cdbd99" : "#d6c7a5",
		);
		const middle = (a + c) / 2;
		// La route arrive par le nord-est.
		if (Math.sin(middle) > 0.2 && Math.cos(middle) < 0.55) continue;
		for (const [r0, r1, y0, y1] of [
			[5.75, 5.75, -1.6, 0.85],
			[5.4, 5.4, 0, 0.85],
			[5.4, 5.75, 0.85, 0.85],
		])
			b.quad(
				rim(a, r0, y0),
				rim(c, r0, y0),
				rim(c, r1, y1),
				rim(a, r1, y1),
				STONE,
			);
	}
	b.at(VIEWPOINT.x - 2.6, VIEWPOINT.y + 0.05, VIEWPOINT.z + 1.6, -2.1);
	bench(b);
	// Longue-vue.
	b.at(VIEWPOINT.x - 4.2, VIEWPOINT.y, VIEWPOINT.z - 1.4, -1.8);
	b.tube([0, 0, 0], 0.17, 0.09, 1.15, "#3d5d6e", 10);
	b.box([0, 1.15, 0], [0.34, 0.26, 0.6], "#3d5d6e", [0.8, 0.9]);
	return b.build();
}

// ——— Rochers ———

interface Rock {
	x: number;
	y: number;
	z: number;
	size: number;
	turn: number;
}

function scatter() {
	const random = seededRandom(41);
	const rocks: Rock[] = [];
	for (let tries = 0; rocks.length < 130 && tries < 4000; tries++) {
		const angle = random() * Math.PI * 2 - Math.PI;
		const cliff = cliffAt(angle);
		if (cliff < 0.3 && random() < 0.86) continue;
		const out = -3 + random() * 9;
		const radius = coastRadius(angle) + out;
		const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
		// Le port reste dégagé.
		if (Math.abs(x - HARBOUR.x) < 30 && z > 90) continue;
		const y = terrainAt(x, z);
		if (y > 2.4) continue;
		rocks.push({
			x,
			y,
			z,
			size: 0.6 + random() ** 2 * 2.1,
			turn: random() * 6,
		});
	}
	// Quelques blocs éboulés à l'intérieur, près des pentes.
	for (let tries = 0; rocks.length < 175 && tries < 4000; tries++) {
		const angle = random() * Math.PI * 2;
		const radius = 32 + random() * 16;
		const [x, z] = [Math.cos(angle) * radius, -20 + Math.sin(angle) * radius];
		if (z > 30 || distanceToRoads(x, z) < 2.4) continue;
		const y = terrainAt(x, z);
		if (Number.isNaN(y)) continue;
		rocks.push({
			x,
			y,
			z,
			size: 0.3 + random() ** 2 * 0.9,
			turn: random() * 6,
		});
	}
	return rocks;
}

/** Bloc usé par la mer : des pans encore lisibles, mais des arêtes adoucies. */
function rockShape(seed: number, detail: number) {
	const ball = new IcosahedronGeometry(1, detail);
	ball.deleteAttribute("normal");
	ball.deleteAttribute("uv");
	const rock = mergeVertices(ball);
	const { position } = rock.attributes;
	const cuts = Array.from({ length: 9 }, (_, i) => {
		const turn = i * 2.4 + seed;
		const y = 1 - (2 * (i + 0.5)) / 9;
		const flat = Math.sqrt(1 - y * y);
		return [
			Math.cos(turn) * flat,
			y,
			Math.sin(turn) * flat,
			0.7 + noise(i * 1.7 + seed, seed * 3) * 0.34,
		];
	});
	for (let i = 0; i < position.count; i++) {
		const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
		// Moyenne douce des plans de coupe : les arêtes s'arrondissent d'elles-mêmes.
		let sum = 0;
		for (const [cx, cy, cz, limit] of cuts)
			sum += Math.max(0, (x * cx + y * cy + z * cz) / limit) ** 9;
		const reach =
			sum ** (-1 / 9) * (0.95 + noise(x * 2.6 + seed, z * 2.6 + y * 2) * 0.13);
		position.setXYZ(i, x * reach, y * reach * 0.8, z * reach);
	}
	rock.computeVertexNormals();
	const { normal } = rock.attributes;
	const color = new Float32Array(position.count * 3);
	for (let i = 0; i < position.count; i++) {
		const y = position.getY(i);
		const tone = mix(
			LAND.cliff,
			"#d2c8b2",
			0.42 +
				normal.getY(i) * 0.34 +
				(noise(position.getX(i) * 3, position.getZ(i) * 3 + y * 4) - 0.5) * 0.5,
		);
		// Pied des blocs assombri par les algues et l'humidité.
		tone.lerp(new Color("#5d5a49"), clamp(-0.1 - y) * 0.9);
		color.set([tone.r, tone.g, tone.b], i * 3);
	}
	rock.setAttribute("color", new BufferAttribute(color, 3));
	return rock;
}

/** Blocs voisins regroupés : un secteur hors champ n'est pas dessiné. */
const SECTORS = 7;

function Boulders({
	rocks,
	shape,
	material,
}: { rocks: Rock[]; shape: BufferGeometry; material: Material }) {
	const mesh = useRef<InstancedMesh>(null);
	useLayoutEffect(() => {
		const dummy = new Object3D();
		const tint = new Color();
		rocks.forEach(({ x, y, z, size, turn }, i) => {
			dummy.position.set(x, y + size * 0.12, z);
			dummy.rotation.set(turn * 0.21, turn, turn * 0.13);
			dummy.scale.set(size, size * (0.8 + (turn % 0.5)), size * 1.15);
			dummy.updateMatrix();
			mesh.current?.setMatrixAt(i, dummy.matrix);
			mesh.current?.setColorAt(i, tint.setScalar(0.86 + (turn % 1) * 0.22));
		});
		if (!mesh.current) return;
		mesh.current.instanceMatrix.needsUpdate = true;
		mesh.current.computeBoundingSphere();
	}, [rocks]);
	return (
		<instancedMesh
			ref={mesh}
			args={[shape, material, rocks.length]}
			castShadow
			receiveShadow
		/>
	);
}

function Rocks({ fineness }: { fineness: Fineness }) {
	const rocks = useMemo(scatter, []);
	const sectors = useMemo(() => {
		const groups = Array.from({ length: SECTORS }, (): Rock[] => []);
		for (const rock of rocks) {
			const share = Math.atan2(rock.z, rock.x) / (Math.PI * 2) + 0.5;
			groups[Math.floor(share * SECTORS) % SECTORS].push(rock);
		}
		return groups.filter((group) => group.length);
	}, [rocks]);
	const shapes = useMemo(
		() => [2.1, 5.7, 9.4].map((seed) => rockShape(seed, fineness + 1)),
		[fineness],
	);
	const material = useMemo(
		() =>
			fineness
				? earthMaterial(fineness, true)
				: new MeshLambertMaterial({ vertexColors: true }),
		[fineness],
	);
	useEffect(
		() => () => {
			material.dispose();
			for (const shape of shapes) shape.dispose();
		},
		[material, shapes],
	);
	return (
		<>
			{sectors.map((group, i) => (
				<Boulders
					key={group[0].x}
					rocks={group}
					shape={shapes[i % shapes.length]}
					material={material}
				/>
			))}
			<RigidBody type="fixed" colliders={false}>
				{rocks
					.filter(({ size, y }) => size > 0.45 && y > 0)
					.map(({ x, y, z, size }) => (
						<CylinderCollider
							key={`${x}${z}`}
							args={[size * 0.6, size * 0.85]}
							position={[x, y + size * 0.4, z]}
						/>
					))}
			</RigidBody>
		</>
	);
}

export default function Coast({ fineness }: { fineness: Fineness }) {
	return (
		<>
			<Built make={harbour} map={plaster} />
			<Built make={harbourLights} glow={[3.2, 2.7, 2]} />
			<Built make={promenade} map={plaster} />
			<Built make={promenadeLights} glow={[3.2, 2.7, 2]} />
			<Built make={viewpoint} map={plaster} />
			<Boats />
			<Rocks fineness={fineness} />
			<RigidBody type="fixed" colliders={false}>
				<CuboidCollider
					args={[2.2, 1.6, 1.7]}
					position={[
						HARBOUR.x + HARBOUR.halfWidth - 3.2,
						HARBOUR.y + 1.6,
						HARBOUR.z - 0.4,
					]}
				/>
				{[...WALK_LAMPS.map((i) => seat(i, -1.8)), ...SPOTS].map(
					({ x, y, z }) => (
						<CylinderCollider
							key={`${x}${z}`}
							args={[1.4, 0.12]}
							position={[x, y + 1.4, z]}
						/>
					),
				)}
				{WALK_BENCHES.map((i) => {
					const { x, y, z, turn } = seat(i, -0.9);
					return (
						<CuboidCollider
							key={i}
							args={[0.95, 0.5, 0.25]}
							position={[x, y + 0.5, z]}
							rotation={[0, turn, 0]}
						/>
					);
				})}
				{/* Muret du belvédère, côté vide. */}
				{Array.from({ length: 11 }, (_, i) => {
					const angle = 2.98 + (i / 10) * 2.75;
					return (
						<CuboidCollider
							key={angle}
							args={[0.85, 0.8, 0.2]}
							position={[
								VIEWPOINT.x + Math.sin(angle) * 5.6,
								VIEWPOINT.y + 0.7,
								VIEWPOINT.z + Math.cos(angle) * 5.6,
							]}
							rotation={[0, angle, 0]}
						/>
					);
				})}
			</RigidBody>
		</>
	);
}
