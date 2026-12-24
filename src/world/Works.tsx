import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { ExtrudeGeometry, Path, Shape } from "three";
import { Triangles, type Vec3, grain } from "./geometry";
import { SAMPLES, type Sample } from "./terrain";

// Les ouvrages d'art : le pont sur la calanque et le tunnel sous le massif.

const STONE = "#cdbd9c";
const STONE_DARK = "#9d8f74";

const side = (s: Sample, offset: number, y: number): Vec3 => [
	s.x + s.dz * offset,
	y,
	s.z - s.dx * offset,
];

/** Pont de pierre à deux arches. */
function bridge() {
	const circuit = SAMPLES.get("circuit") as Sample[];
	const first = circuit.findIndex((s) => s.bridge);
	const span: Sample[] = [];
	for (
		let i = first - 2;
		i < circuit.length && (i < first + 3 || circuit[i - 2].bridge);
		i++
	)
		span.push(circuit[i]);
	const stone = new Triangles();
	const half = 5.1;
	const ARCHES = 2;
	/** Le dessous des arches, qui descend dans l'eau aux piles. */
	const under = (i: number) => {
		const t = (i / (span.length - 1)) * ARCHES;
		const local = (t % 1) * 2 - 1;
		const open = Math.max(0, 1 - (Math.abs(local) / 0.9) ** 2.6);
		const deck = span[i].y - 0.75;
		return Math.abs(local) > 0.9 ? -3.4 : -3.4 + (deck + 3.4) * open ** 0.5;
	};
	for (let i = 0; i < span.length - 1; i++) {
		const [a, b] = [span[i], span[i + 1]];
		const [ya, yb] = [under(i), under(i + 1)];
		for (const edge of [-1, 1]) {
			const o = edge * half;
			const top = (s: Sample) => s.y + s.bank * o + 0.95;
			stone.quad(
				side(a, o, ya),
				side(b, o, yb),
				side(b, o, top(b)),
				side(a, o, top(a)),
				STONE,
			);
			// Parapet : couronnement et face intérieure.
			const inner = edge * (half - 0.38);
			stone.quad(
				side(a, o, top(a)),
				side(b, o, top(b)),
				side(b, inner, top(b)),
				side(a, inner, top(a)),
				"#ddd0b3",
			);
			stone.quad(
				side(a, inner, top(a)),
				side(b, inner, top(b)),
				side(b, inner, b.y - 0.3),
				side(a, inner, a.y - 0.3),
				STONE,
			);
			// Bandeau au niveau de la chaussée.
			const lip = edge * (half + 0.14);
			for (const [low, high] of [[-0.32, 0]])
				stone.quad(
					side(a, lip, a.y + low),
					side(b, lip, b.y + low),
					side(b, lip, b.y + high),
					side(a, lip, a.y + high),
					"#e0d4b9",
				);
		}
		stone.quad(
			side(a, -half, ya),
			side(b, -half, yb),
			side(b, half, yb),
			side(a, half, ya),
			STONE_DARK,
		);
	}
	const walls = span
		.slice(0, -2)
		.filter((_, i) => i % 2 === 0)
		.map((s, i) => ({ s, next: span[i * 2 + 2] }));
	return { geometry: stone.build(), walls, half };
}

const TUNNEL = { from: -31, to: 31, z: -13, y: 4, half: 4.35, crown: 3.1 };
const LAMP_EVERY = 6;

/** Coupe du tunnel, du pied gauche au pied droit. */
const vault: [number, number][] = [
	[-TUNNEL.half, -0.3],
	[-TUNNEL.half, 1.5],
	...Array.from({ length: 11 }, (_, i): [number, number] => {
		const angle = Math.PI - (i / 10) * Math.PI;
		return [Math.cos(angle) * TUNNEL.half, 2 + Math.sin(angle) * TUNNEL.crown];
	}),
	[TUNNEL.half, 1.5],
	[TUNNEL.half, -0.3],
];

/** Voûte en béton : la lumière des lampes est peinte dans les couleurs. */
function tunnel() {
	const lining = new Triangles();
	const lamps = new Triangles();
	const { from, to, z, y } = TUNNEL;
	const steps = 62;
	const glow = (x: number, k: number) => {
		const lamp = Math.abs(
			((((x - from) % LAMP_EVERY) + LAMP_EVERY) % LAMP_EVERY) - LAMP_EVERY / 2,
		);
		const near = 1 - lamp / (LAMP_EVERY / 2);
		const mouth = Math.max(0, 1 - Math.min(x - from, to - x) / 9);
		const height = Math.sin((Math.PI * k) / (vault.length - 1));
		const light = 0.34 + 0.24 * near * (0.45 + 0.55 * height) + 0.5 * mouth;
		const band = k === 1 || k === vault.length - 3 ? 0.8 : 1;
		const c = [1, 0.86, 0.66].map((part) =>
			Math.round(Math.min(1, light * band * part) * 255),
		);
		return `rgb(${c.join(",")})`;
	};
	for (let i = 0; i < steps; i++) {
		const [x0, x1] = [from + i, from + i + 1];
		for (let k = 0; k < vault.length - 1; k++) {
			const [a, b] = [vault[k], vault[k + 1]];
			lining.quad(
				[x0, y + a[1], z + a[0]],
				[x1, y + a[1], z + a[0]],
				[x1, y + b[1], z + b[0]],
				[x0, y + b[1], z + b[0]],
				glow((x0 + x1) / 2, k),
			);
		}
	}
	// Trottoir technique, de part et d'autre de la chaussée.
	for (const edge of [-1, 1])
		lining.quad(
			[from - 1.6, y - 0.04, z + edge * 2.4],
			[to + 1.6, y - 0.04, z + edge * 2.4],
			[to + 1.6, y - 0.04, z + edge * (TUNNEL.half + 0.6)],
			[from - 1.6, y - 0.04, z + edge * (TUNNEL.half + 0.6)],
			"#5d564a",
		);
	for (let x = from + LAMP_EVERY / 2; x < to; x += LAMP_EVERY)
		for (const edge of [-1, 1])
			lamps.quad(
				[x - 0.8, y + 4.62, z + edge * 1.6 - 0.12],
				[x + 0.8, y + 4.62, z + edge * 1.6 - 0.12],
				[x + 0.8, y + 4.62, z + edge * 1.6 + 0.12],
				[x - 0.8, y + 4.62, z + edge * 1.6 + 0.12],
				"#ffffff",
			);
	return { lining: lining.build(), lamps: lamps.build() };
}

/** Mur d'entrée du tunnel, percé d'une arche. */
function portal() {
	const wall = new Shape();
	wall.moveTo(-10.5, -2.5);
	wall.lineTo(-10.5, 5.6);
	wall.lineTo(-7, 8);
	wall.lineTo(7, 8);
	wall.lineTo(10.5, 5.6);
	wall.lineTo(10.5, -2.5);
	wall.closePath();
	const arch = new Path();
	vault.forEach(([across, up], i) =>
		i ? arch.lineTo(across, up) : arch.moveTo(across, up),
	);
	arch.closePath();
	wall.holes.push(arch);
	const geometry = new ExtrudeGeometry(wall, {
		depth: 1.1,
		bevelEnabled: true,
		bevelSize: 0.12,
		bevelThickness: 0.12,
		bevelSegments: 1,
	});
	// Les coordonnées de texture suivent la taille réelle du mur.
	const { uv } = geometry.attributes;
	for (let i = 0; i < uv.count; i++)
		uv.setXY(i, uv.getX(i) / 9, uv.getY(i) / 9);
	return geometry.translate(0, 0, -0.55);
}

export default function Works() {
	const stone = useMemo(bridge, []);
	const tube = useMemo(tunnel, []);
	const wall = useMemo(portal, []);
	const { from, to, z, y, half } = TUNNEL;

	return (
		<>
			<mesh geometry={stone.geometry} castShadow receiveShadow>
				<meshLambertMaterial vertexColors map={grain} side={2} />
			</mesh>
			<mesh geometry={tube.lining}>
				<meshBasicMaterial vertexColors map={grain} side={2} />
			</mesh>
			<mesh geometry={tube.lamps}>
				<meshBasicMaterial color={[3.4, 2.7, 1.8]} side={2} />
			</mesh>
			{[from, to].map((x) => (
				<mesh
					key={x}
					geometry={wall}
					position={[x, y, z]}
					rotation={[0, Math.PI / 2, 0]}
					castShadow
					receiveShadow
				>
					<meshLambertMaterial color={STONE} map={grain} />
				</mesh>
			))}
			<RigidBody type="fixed" colliders={false}>
				{[-1, 1].map((edge) => (
					<CuboidCollider
						key={edge}
						args={[(to - from) / 2 + 0.6, 2.2, 0.3]}
						position={[0, y + 1.6, z + edge * (half + 0.15)]}
						friction={0.05}
					/>
				))}
				{[from, to].flatMap((x) =>
					[-1, 1].map((edge) => (
						<CuboidCollider
							key={`${x}${edge}`}
							args={[0.6, 3, 2.9]}
							position={[x, y + 2, z + edge * (half + 3)]}
						/>
					)),
				)}
				{stone.walls.flatMap(({ s, next }) =>
					next
						? [-1, 1].map((edge) => {
								const offset = edge * (stone.half - 0.19);
								const [ax, , az] = side(s, offset, 0);
								const [bx, , bz] = side(next, offset, 0);
								return (
									<CuboidCollider
										key={`${s.index}${edge}`}
										args={[0.2, 1, Math.hypot(bx - ax, bz - az) / 2 + 0.05]}
										position={[(ax + bx) / 2, s.y + 0.7, (az + bz) / 2]}
										rotation={[0, Math.atan2(bx - ax, bz - az), 0]}
										friction={0.05}
									/>
								);
							})
						: [],
				)}
			</RigidBody>
		</>
	);
}
