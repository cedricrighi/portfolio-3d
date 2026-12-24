import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color, RepeatWrapping } from "three";
import { Builder, Built, bench, lamp, lampGlow } from "./Builder";
import { PAINTS, type Parked } from "./ParkedCars";
import { type Vec3, drawTexture, plaster } from "./geometry";
import { VILLAGE } from "./layout";
import { addLamp } from "./light";
import { seededRandom } from "./noise";
import { terrainAt } from "./terrain";

// Le village borde sa rue pavée. Chaque élément est placé par sa distance le long
// de la rue et son écart à l'axe : positif du côté de la place.

const STREET = Math.atan2(-22, -16);
const [ux, uz] = [Math.sin(STREET), Math.cos(STREET)];
const spot = (along: number, across: number) => ({
	x: VILLAGE.x + ux * along - uz * across,
	z: VILLAGE.z + uz * along + ux * across,
});

interface House {
	along: number;
	across: number;
	width: number;
	depth: number;
	height: number;
	wall: string;
	shutter: string;
	balcony?: boolean;
	shop?: string;
}

const HOUSES: House[] = [
	{
		along: -11.5,
		across: 7.4,
		width: 7,
		depth: 6.4,
		height: 5.6,
		wall: "#e2c9a0",
		shutter: "#6f8a86",
		balcony: true,
	},
	{
		along: 12,
		across: 7.4,
		width: 7.4,
		depth: 6.4,
		height: 6.2,
		wall: "#e8dcc4",
		shutter: "#7d93a3",
		balcony: true,
	},
	{
		along: -5.2,
		across: 18,
		width: 7.6,
		depth: 6.4,
		height: 6,
		wall: "#dcb48c",
		shutter: "#5f7a6b",
		shop: "#9c4a38",
	},
	{
		along: -12,
		across: -7.4,
		width: 7,
		depth: 6.4,
		height: 5.2,
		wall: "#eadfc9",
		shutter: "#8a6f5c",
	},
	{
		along: -4.4,
		across: -7.2,
		width: 6.8,
		depth: 6,
		height: 6.4,
		wall: "#e0ba8f",
		shutter: "#6d8894",
		balcony: true,
	},
	{
		along: 3.4,
		across: -7.4,
		width: 7.2,
		depth: 6.4,
		height: 5.4,
		wall: "#d9c4a0",
		shutter: "#6c8a72",
		shop: "#4d6f86",
	},
	{
		along: 11.4,
		across: -7.2,
		width: 7,
		depth: 6,
		height: 6,
		wall: "#e6cfae",
		shutter: "#95604a",
	},
];
const TILES = ["#b06a4c", "#bb7a5c", "#a3644c"];

const tiles = drawTexture(256, 256, (c) => {
	for (let row = 0; row < 10; row++)
		for (let column = 0; column < 20; column++) {
			const shade = 205 + ((row * 13 + column * 29) % 7) * 7;
			c.fillStyle = `rgb(${shade} ${shade} ${shade})`;
			c.fillRect(column * 13, row * 26, 13, 26);
			c.fillStyle = "rgb(0 0 0 / 28%)";
			c.fillRect(column * 13, row * 26, 3, 26);
			c.fillRect(column * 13, row * 26 + 22, 13, 4);
		}
});
tiles.wrapS = RepeatWrapping;

/** Orientation d'une façade : elle regarde toujours la rue. */
const facing = (across: number) =>
	STREET + (across > 0 ? Math.PI / 2 : -Math.PI / 2);

const RISE = 1.55;

/** Toits à deux pentes de toutes les maisons, avec leurs tuiles. */
function roofs() {
	const positions: number[] = [];
	const uv: number[] = [];
	const colors: number[] = [];
	const add = (
		{ along, across, width, depth, height }: Omit<House, "wall" | "shutter">,
		rise: number,
		color: string,
	) => {
		const { x, z } = spot(along, across);
		const turn = facing(across);
		const [w, d] = [width / 2 + 0.3, depth / 2 + 0.38];
		const tint = new Color(color);
		const drop = (rise * 0.38) / (depth / 2);
		for (const side of [1, -1]) {
			const corners: Vec3[] = [
				[-w * side, height - drop, d * side],
				[w * side, height - drop, d * side],
				[w * side, height + rise, 0],
				[-w * side, height + rise, 0],
			];
			const map = [
				[0, 0],
				[width / 6, 0],
				[width / 6, 1],
				[0, 1],
			];
			for (const k of [0, 1, 2, 0, 2, 3]) {
				const [px, py, pz] = corners[k];
				positions.push(
					x + px * Math.cos(turn) + pz * Math.sin(turn),
					VILLAGE.y + py,
					z - px * Math.sin(turn) + pz * Math.cos(turn),
				);
				uv.push(...map[k]);
				colors.push(tint.r, tint.g, tint.b);
			}
		}
	};
	HOUSES.forEach((house, i) => add(house, RISE, TILES[i % TILES.length]));
	add(
		{ along: 5.6, across: 18.2, width: 6.4, depth: 9.4, height: 6.2 },
		2.2,
		TILES[1],
	);
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(positions), 3),
	);
	geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
	geometry.setAttribute(
		"color",
		new BufferAttribute(new Float32Array(colors), 3),
	);
	geometry.computeVertexNormals();
	return geometry;
}

const GLASS = "#39464c";

/** Emplacement des fenêtres, devant et derrière. */
function windowsOf({ width, depth, shop }: House) {
	const w = width / 2;
	return [1, -1].flatMap((face): Vec3[] => {
		const z = face * (depth / 2 + 0.01);
		return [
			...(shop && face === 1
				? []
				: [-w * 0.6, w * 0.6].map((x): Vec3 => [x, 1.05, z])),
			...[-w * 0.6, w * 0.6].map((x): Vec3 => [x, 3.35, z]),
			...(face === -1 ? [[0, 3.35, z] as Vec3] : []),
		];
	});
}

/** La nuit : des fenêtres éclairées, jamais toutes, et les vitrines. */
function litWindows() {
	const b = new Builder();
	const random = seededRandom(12);
	const pane = (x: number, y: number, z: number, w: number, h: number) => {
		const out = z + Math.sign(z) * 0.055;
		const tone = ["#ffcf8a", "#ffbd70", "#ffe0ac"][Math.floor(random() * 3)];
		b.quad(
			[x - w / 2, y, out],
			[x + w / 2, y, out],
			[x + w / 2, y + h, out],
			[x - w / 2, y + h, out],
			tone,
		);
	};
	for (const house of HOUSES) {
		const { x, z } = spot(house.along, house.across);
		b.at(x, VILLAGE.y, z, facing(house.across));
		for (const [wx, wy, wz] of windowsOf(house))
			if (random() < 0.55) pane(wx, wy + 0.03, wz, 0.82, 1.19);
		const front = house.depth / 2 + 0.03;
		if (house.shop) {
			for (const side of [-1, 1])
				pane(side * house.width * 0.29, 0.55, front, house.width * 0.3, 1.6);
			addLamp(...b.to([0, 2, front + 1.4]), 9, 0.7);
		}
		if (house.balcony && random() < 0.7) pane(0, 3.12, front, 0.9, 1.92);
	}
	const church = spot(5.6, 18.2);
	b.at(church.x, VILLAGE.y, church.z, facing(1));
	pane(0, 4.12, 4.73, 0.86, 1.06);
	addLamp(...b.to([4.6, 13.2, 5.4]), 12, 0.9);
	return b.build();
}

function facade(b: Builder, house: House) {
	const { width, depth, height, wall, shutter, balcony, shop } = house;
	const [w, d] = [width / 2, depth / 2];
	b.box([0, -0.4, 0], [width, height + 0.4, depth], wall);
	// Soubassement et pignons.
	b.box([0, -0.4, 0], [width + 0.08, 0.95, depth + 0.08], "#b7a588");
	for (const side of [-1, 1])
		b.triangle(
			[side * w, height, d],
			[side * w, height, -d],
			[side * w, height + RISE, 0],
			wall,
		);
	b.box([w * 0.45, height + 0.5, -d * 0.35], [0.62, 1.7, 0.62], "#cbb897");
	b.box([w * 0.45, height + 2.2, -d * 0.35], [0.76, 0.12, 0.76], "#a3644c");

	const window = ([x, y, z]: Vec3, tall = 1.25) => {
		const out = Math.sign(z) * 0.03;
		b.box([x, y, z], [0.86, tall, 0.1], GLASS);
		b.box([x, y, z + out * 2], [0.05, tall, 0.06], "#e9e2d2");
		b.box([x, y - 0.09, z + out], [1.06, 0.09, 0.26], "#d9ccb2");
		for (const flap of [-1, 1])
			b.box(
				[x + flap * 0.67, y - 0.03, z + out],
				[0.42, tall + 0.06, 0.1],
				shutter,
			);
	};
	for (const at of windowsOf(house)) window(at);
	// Porte, seuil et linteau.
	b.box([0, 0, d + 0.02], [1.1, 2.15, 0.12], shutter);
	b.box([0, -0.05, d + 0.25], [1.6, 0.14, 0.6], "#b7a588");
	b.box([0, 2.15, d + 0.04], [1.4, 0.16, 0.18], "#d9ccb2");
	if (shop) {
		// Vitrine et store en toile.
		for (const x of [-w * 0.58, w * 0.58])
			b.box([x, 0.5, d + 0.02], [w * 0.62, 1.7, 0.12], "#46555b");
		b.quad(
			[-w + 0.2, 2.75, d + 0.05],
			[w - 0.2, 2.75, d + 0.05],
			[w - 0.2, 2.25, d + 1.35],
			[-w + 0.2, 2.25, d + 1.35],
			shop,
		);
	}
	if (balcony) {
		b.box([0, 2.95, d + 0.5], [2.5, 0.13, 1], "#cdbd9d");
		b.box([0, 3.08, d + 0.02], [0.95, 2, 0.1], GLASS);
		for (const flap of [-1, 1])
			b.box([flap * 0.72, 3.08, d + 0.05], [0.46, 2, 0.1], shutter);
		for (let i = 0; i <= 12; i++)
			b.box([-1.2 + i * 0.2, 3.08, d + 0.97], [0.025, 0.85, 0.025], "#2f363a");
		for (const side of [-1.2, 1.2])
			for (let i = 0; i < 5; i++)
				b.box([side, 3.08, d + 0.1 + i * 0.2], [0.025, 0.85, 0.025], "#2f363a");
		b.box([0, 3.92, d + 0.97], [2.48, 0.05, 0.05], "#2f363a");
		// Jardinière.
		b.box([0, 3.12, d + 0.84], [1.7, 0.18, 0.18], "#a3644c");
		for (let i = 0; i < 7; i++)
			b.box(
				[-0.72 + i * 0.24, 3.3, d + 0.84],
				[0.2, 0.18, 0.18],
				i % 2 ? "#c8504a" : "#6d8048",
				[0.5, 0.5],
			);
	}
}

/** Chapelle et son clocher, repère visible de toute l'île. */
function chapel(b: Builder) {
	const stone = "#ddcba8";
	b.box([0, -0.4, 0], [6.4, 6.6, 9.4], stone);
	for (const side of [-1, 1])
		b.triangle(
			[side * 3.2, 6.2, 4.7],
			[side * 3.2, 6.2, -4.7],
			[side * 3.2, 8.4, 0],
			stone,
		);
	b.box([4.6, -0.4, 2.7], [3.2, 12.2, 3.2], "#e3d3b2");
	b.box([4.6, 11.8, 2.7], [3.6, 0.3, 3.6], "#cbb994");
	for (const [x, z] of [
		[-1.2, -1.2],
		[1.2, -1.2],
		[-1.2, 1.2],
		[1.2, 1.2],
	])
		b.box([4.6 + x, 12.1, 2.7 + z], [0.6, 2.1, 0.6], "#e3d3b2");
	b.box([4.6, 14.2, 2.7], [3.6, 0.28, 3.6], "#cbb994");
	b.box([4.6, 14.48, 2.7], [3.3, 2.1, 3.3], "#a3644c", [0.05, 0.05]);
	b.tube([4.6, 12.5, 2.7], 0.62, 0.3, 0.9, "#8a7340", 12);
	b.box([0, 0, 4.72], [1.7, 2.9, 0.12], "#6b4c36");
	for (const y of [4.1]) b.box([0, y, 4.72], [0.9, 1.1, 0.1], "#46616b");
	for (const z of [-2.6, 0.2])
		b.box([-3.22, 2.4, z], [0.1, 1.9, 0.8], "#46616b");
}

const LAMPS = [-14, -7.6, 7.4, 15.2];

/** Voitures garées le long de la rue. */
const KERBSIDE = [
	[-15.6, -3.9],
	[16.6, 3.9],
	[21.5, 3.9],
];
export const VILLAGE_CARS: Parked[] = KERBSIDE.map(([along, across], i) => {
	const { x, z } = spot(along, across);
	return {
		x,
		y: terrainAt(x, z) + 0.05,
		z,
		turn: STREET,
		paint: PAINTS[(i * 2 + 1) % PAINTS.length],
	};
});

function build() {
	const b = new Builder();
	for (const house of HOUSES) {
		const { x, z } = spot(house.along, house.across);
		facade(b.at(x, VILLAGE.y, z, facing(house.across)), house);
	}
	const church = spot(5.6, 18.2);
	chapel(b.at(church.x, VILLAGE.y, church.z, facing(1)));

	// La place : dalles claires, fontaine, terrasse et bancs.
	const square = spot(0.4, 9);
	b.at(square.x, VILLAGE.y, square.z, STREET);
	for (let i = -7; i < 7; i++)
		for (let k = -5; k < 5; k++) {
			const tone = ["#cdbfa3", "#c4b495", "#d5c8ad"][
				Math.abs(i * 5 + k * 3) % 3
			];
			b.quad(
				[k * 1.18, 0.03, i + 0.98],
				[k * 1.18 + 1.16, 0.03, i + 0.98],
				[k * 1.18 + 1.16, 0.03, i],
				[k * 1.18, 0.03, i],
				tone,
			);
		}
	const fountain = spot(1.6, 9.4);
	b.at(fountain.x, VILLAGE.y, fountain.z);
	b.tube([0, 0, 0], 1.75, 1.75, 0.55, "#d5c6a6", 20);
	b.tube([0, 0.56, 0], 1.5, 1.5, 0.02, "#5f9ea6", 20);
	b.tube([0, 0.5, 0], 0.26, 0.2, 1.25, "#d5c6a6", 12);
	b.tube([0, 1.75, 0], 0.3, 0.78, 0.22, "#d5c6a6", 16);
	b.tube([0, 1.98, 0], 0.66, 0.66, 0.02, "#5f9ea6", 16);

	for (const [along, across] of [
		[-4.6, 11.4],
		[-2.4, 13.2],
		[-6.4, 13.4],
	]) {
		const { x, z } = spot(along, across);
		b.at(x, VILLAGE.y, z, along);
		b.tube([0, 0, 0], 0.28, 0.24, 0.04, "#30373b", 12);
		b.tube([0, 0, 0], 0.03, 0.03, 2.35, "#30373b", 6);
		b.tube([0, 0.72, 0], 0.46, 0.46, 0.04, "#e6ddca", 16);
		b.tube([0, 2.05, 0], 1.35, 0.04, 0.42, "#efe4cc", 8);
		for (let i = 0; i < 3; i++) {
			const a = i * 2.1;
			b.box(
				[Math.sin(a) * 0.85, 0, Math.cos(a) * 0.85],
				[0.36, 0.45, 0.36],
				"#8a5f42",
				[0.9, 0.9],
			);
		}
	}
	for (const [along, across, turn] of [
		[5.4, 10.4, 0],
		[-1.6, 5.2, Math.PI / 2],
	] as const) {
		const { x, z } = spot(along, across);
		bench(b.at(x, VILLAGE.y, z, STREET + turn + Math.PI));
	}
	LAMPS.forEach((along, i) => {
		const { x, z } = spot(along, i % 2 ? 3.6 : -3.6);
		lamp(b.at(x, VILLAGE.y, z, facing(i % 2 ? 1 : -1)), 4.2);
	});
	return b.build();
}

function glow() {
	const b = new Builder();
	LAMPS.forEach((along, i) => {
		const { x, z } = spot(along, i % 2 ? 3.6 : -3.6);
		lampGlow(b.at(x, VILLAGE.y, z, facing(i % 2 ? 1 : -1)), 4.2);
	});
	return b.build();
}

export default function Village() {
	const roof = useMemo(roofs, []);
	const box = (
		along: number,
		across: number,
		half: Vec3,
		turn = facing(across),
	) => {
		const { x, z } = spot(along, across);
		return (
			<CuboidCollider
				key={`${along},${across}`}
				args={half}
				position={[x, VILLAGE.y + half[1], z]}
				rotation={[0, turn, 0]}
			/>
		);
	};
	return (
		<>
			<Built make={build} map={plaster} />
			<Built make={glow} glow={[3.2, 2.7, 2]} />
			<Built make={litWindows} glow={[1.5, 1.35, 1.1]} night />
			<mesh geometry={roof} castShadow receiveShadow>
				<meshLambertMaterial map={tiles} vertexColors side={2} />
			</mesh>
			<RigidBody type="fixed" colliders={false}>
				{HOUSES.map(({ along, across, width, depth }) =>
					box(along, across, [width / 2, 3, depth / 2]),
				)}
				{box(5.6, 18.2, [3.2, 3, 4.7])}
				{box(1.6, 9.4, [1.5, 0.6, 1.5])}
				{box(-4.6, 12.6, [1.8, 0.8, 2.4])}
				{LAMPS.map((along, i) =>
					box(along, i % 2 ? 3.6 : -3.6, [0.13, 2, 0.13]),
				)}
				{KERBSIDE.map(([along, across]) =>
					box(along, across, [0.86, 0.8, 2], STREET),
				)}
			</RigidBody>
		</>
	);
}
