import { useLayoutEffect, useRef } from "react";
import {
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	Color,
	CylinderGeometry,
	type InstancedMesh,
	Object3D,
	Vector3,
} from "three";
import { type Vec3, merge, tinted } from "./geometry";

// Les voitures du décor : une berline compacte sans marque, dessinée une fois et
// répétée. Deux appels de dessin pour toute l'île.

/** Coupes de l'arrière vers l'avant : z, ceinture, toit, demi-largeurs. */
const SECTIONS = [
	[-2.03, 0.56, 0.58, 0.7, 0.55],
	[-2.0, 0.8, 0.82, 0.77, 0.62],
	[-1.93, 0.95, 0.99, 0.81, 0.64],
	[-1.78, 0.98, 1.1, 0.83, 0.62],
	[-1.42, 0.98, 1.36, 0.855, 0.585],
	[-0.95, 0.965, 1.44, 0.87, 0.6],
	[-0.24, 0.95, 1.46, 0.875, 0.605],
	[-0.15, 0.95, 1.458, 0.875, 0.605],
	[0.3, 0.94, 1.41, 0.87, 0.595],
	[0.72, 0.93, 1.19, 0.87, 0.62],
	[1.06, 0.915, 0.965, 0.865, 0.66],
	[1.5, 0.85, 0.895, 0.85, 0.63],
	[1.84, 0.73, 0.775, 0.8, 0.57],
	[1.99, 0.56, 0.59, 0.71, 0.5],
	[2.03, 0.4, 0.42, 0.64, 0.45],
];

const ring = ([z, belt, roof, w, r]: number[]): Vec3[] => {
	const half: [number, number][] = [
		[w * 0.88, 0.2],
		[w * 0.98, 0.3],
		[w, Math.min(0.58, belt - 0.03)],
		[w * 0.955, belt],
		[r, Math.max(belt + 0.004, roof - 0.045)],
		[r * 0.7, roof],
	];
	return [
		...half.map(([x, y]): Vec3 => [x, y, z]),
		[0, roof + 0.012, z],
		...half.reverse().map(([x, y]): Vec3 => [-x, y, z]),
	];
};

/** Carrosserie et vitrages, avec des normales lissées. */
function shell() {
	const rings = SECTIONS.map(ring);
	const count = rings[0].length;
	const normals = rings.map(() =>
		Array.from({ length: count }, () => new Vector3()),
	);
	const faces: { corners: [number, number][]; glass: boolean }[] = [];
	const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
	for (let i = 0; i < rings.length - 1; i++)
		for (let k = 0; k < count - 1; k++) {
			const corners: [number, number][] = [
				[i, k],
				[i + 1, k],
				[i + 1, k + 1],
				[i, k + 1],
			];
			const points = corners.map(([p, q]) => rings[p][q]);
			a.fromArray(points[2]).sub(b.fromArray(points[0]));
			c.fromArray(points[3]).sub(b.fromArray(points[1]));
			a.cross(c);
			for (const [p, q] of corners) normals[p][q].add(a);
			const side = k === 3 || k === count - 5;
			const top = k > 3 && k < count - 5;
			const from = SECTIONS[i][0];
			// Vitres latérales entre les montants, lunette et pare-brise.
			const glass =
				(side && from > -1.5 && from < 0.7 && from !== -0.24) ||
				(top && ((from > 0.25 && from < 1) || (from > -1.8 && from < -1.4)));
			faces.push({ corners, glass });
		}
	const build = (glass: boolean) => {
		const position: number[] = [];
		const normal: number[] = [];
		for (const face of faces) {
			if (face.glass !== glass) continue;
			for (const j of [0, 1, 2, 0, 2, 3]) {
				const [p, q] = face.corners[j];
				position.push(...rings[p][q]);
				normal.push(...a.copy(normals[p][q]).normalize().toArray());
			}
		}
		const geometry = new BufferGeometry();
		const set = (name: string, values: number[]) =>
			geometry.setAttribute(
				name,
				new BufferAttribute(new Float32Array(values), 3),
			);
		set("position", position);
		set("normal", normal);
		return geometry;
	};
	return { body: build(false), glass: build(true) };
}

function details(glass: BufferGeometry) {
	const box = ([x, y, z]: Vec3, [w, h, d]: Vec3, color: string, turn = 0) =>
		tinted(
			new BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z),
			() => new Color(color),
		);
	const disc = (
		[x, y, z]: Vec3,
		radius: number,
		width: number,
		color: string,
	) =>
		tinted(
			new CylinderGeometry(radius, radius, width, 20)
				.rotateZ(Math.PI / 2)
				.translate(x, y, z),
			() => new Color(color),
		);
	const parts = [
		tinted(glass, () => new Color("#1a2126")),
		box([0, 0.24, 0], [1.56, 0.12, 3.7], "#121416"),
		box([0, 0.36, 1.985], [0.96, 0.13, 0.08], "#15181a"),
		box([0, 0.6, 1.965], [0.66, 0.06, 0.06], "#15181a"),
		box([0, 0.46, 2.03], [0.46, 0.1, 0.02], "#e4e0d4"),
		box([0, 0.62, -2.03], [0.46, 0.1, 0.02], "#e4e0d4"),
		box([0, 0.33, -2.0], [1.2, 0.16, 0.07], "#15181a"),
	];
	for (const side of [-1, 1]) {
		parts.push(
			box([side * 0.6, 0.655, 1.87], [0.27, 0.09, 0.15], "#e9ecea", side * 0.5),
			box(
				[side * 0.62, 0.845, -1.955],
				[0.3, 0.12, 0.09],
				"#8e1d1a",
				side * 0.25,
			),
			box([side * 0.93, 0.985, 0.66], [0.15, 0.1, 0.09], "#1b1f22"),
		);
		for (const z of [-1.26, 1.25]) {
			parts.push(
				disc([side * 0.79, 0.34, z], 0.375, 0.19, "#0d0f11"),
				disc([side * 0.8, 0.31, z], 0.31, 0.2, "#191b1d"),
				disc([side * 0.805, 0.31, z], 0.205, 0.205, "#a4a9ad"),
				disc([side * 0.812, 0.31, z], 0.05, 0.205, "#3a3f43"),
			);
			for (let i = 0; i < 5; i++)
				parts.push(
					tinted(
						new BoxGeometry(0.012, 0.075, 0.075)
							.translate(0, 0.135, 0)
							.rotateX((i / 5) * Math.PI * 2)
							.translate(side * 0.906, 0.31, z),
						() => new Color("#2c3033"),
					),
				);
		}
	}
	for (const part of parts) part.deleteAttribute("uv");
	return merge(parts);
}

export const PAINTS = [
	"#c9c6bd",
	"#6f7f86",
	"#7d3a2e",
	"#35536b",
	"#a89a7c",
	"#3f4a41",
];

export interface Parked {
	x: number;
	y: number;
	z: number;
	turn: number;
	paint: string;
}

let known: { paint: BufferGeometry; details: BufferGeometry } | null = null;
/** Les deux maillages d'une voiture du décor, partagés avec la circulation. */
export function carShapes() {
	if (known) return known;
	const { body, glass } = shell();
	known = { paint: body, details: details(glass) };
	return known;
}

export default function ParkedCars({ cars }: { cars: Parked[] }) {
	const body = useRef<InstancedMesh>(null);
	const trim = useRef<InstancedMesh>(null);
	const shapes = carShapes();
	useLayoutEffect(() => {
		const dummy = new Object3D();
		const color = new Color();
		cars.forEach(({ x, y, z, turn, paint }, i) => {
			dummy.position.set(x, y, z);
			dummy.rotation.y = turn;
			dummy.updateMatrix();
			for (const mesh of [body.current, trim.current])
				mesh?.setMatrixAt(i, dummy.matrix);
			body.current?.setColorAt(i, color.set(paint));
		});
		for (const mesh of [body.current, trim.current]) {
			if (!mesh) continue;
			mesh.instanceMatrix.needsUpdate = true;
			mesh.computeBoundingSphere();
		}
		if (body.current?.instanceColor)
			body.current.instanceColor.needsUpdate = true;
	}, [cars]);

	return (
		<>
			<instancedMesh
				ref={body}
				args={[shapes.paint, undefined, cars.length]}
				castShadow
			>
				<meshPhongMaterial shininess={70} specular="#6b7076" side={2} />
			</instancedMesh>
			<instancedMesh
				ref={trim}
				args={[shapes.details, undefined, cars.length]}
				castShadow
			>
				<meshPhongMaterial
					vertexColors
					shininess={90}
					specular="#5b646b"
					side={2}
				/>
			</instancedMesh>
		</>
	);
}
