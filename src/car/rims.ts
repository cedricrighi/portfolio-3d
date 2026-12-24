import {
	BufferAttribute,
	type BufferGeometry,
	ExtrudeGeometry,
	Path,
	Shape,
	Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { RimId } from "./cars";

type Point = [number, number];

/** Couleur de la face avant et de la tranche des branches. */
export const RIM_COLORS: Record<RimId, { face: string; edge: string }> = {
	origine: { face: "#b4bcc3", edge: "#5b636b" },
	cinq: { face: "#b4bcc3", edge: "#22272c" },
	turbine: { face: "#bac2c9", edge: "#1b1f24" },
	etoile: { face: "#1d2125", edge: "#7a4830" },
	croisillons: { face: "#c7a04a", edge: "#8d6c26" },
};

/** Une ou deux branches, dessinées vers le haut dans un cercle de rayon 1. */
const SPOKES: Record<RimId, { count: number; shapes: Point[][] }> = {
	origine: {
		count: 10,
		shapes: [
			[
				[-0.07, 0.1],
				[0.07, 0.1],
				[0.105, 0.9],
				[-0.105, 0.9],
			],
		],
	},
	cinq: {
		count: 5,
		shapes: [
			[
				[-0.13, 0.08],
				[-0.02, 0.12],
				[-0.08, 0.9],
				[-0.3, 0.88],
			],
			[
				[0.13, 0.08],
				[0.02, 0.12],
				[0.08, 0.9],
				[0.3, 0.88],
			],
		],
	},
	turbine: {
		count: 10,
		shapes: [
			[
				[-0.06, 0.1],
				[0.06, 0.1],
				[0.12, 0.42],
				[0.34, 0.86],
				[0.2, 0.9],
				[-0.03, 0.5],
			],
		],
	},
	etoile: {
		count: 5,
		shapes: [
			[
				[-0.05, 0.1],
				[0.05, 0.1],
				[0.045, 0.9],
				[-0.045, 0.9],
			],
			[
				[-0.12, 0.08],
				[-0.03, 0.1],
				[-0.17, 0.5],
				[-0.17, 0.9],
				[-0.25, 0.88],
				[-0.25, 0.5],
			],
			[
				[0.12, 0.08],
				[0.03, 0.1],
				[0.17, 0.5],
				[0.17, 0.9],
				[0.25, 0.88],
				[0.25, 0.5],
			],
			[
				[-0.23, 0.46],
				[-0.18, 0.4],
				[-0.44, 0.8],
				[-0.52, 0.75],
			],
			[
				[0.23, 0.46],
				[0.18, 0.4],
				[0.44, 0.8],
				[0.52, 0.75],
			],
		],
	},
	croisillons: {
		count: 10,
		shapes: [
			[
				[-0.06, 0.12],
				[0.02, 0.1],
				[0.32, 0.86],
				[0.23, 0.88],
			],
			[
				[0.06, 0.12],
				[-0.02, 0.1],
				[-0.32, 0.86],
				[-0.23, 0.88],
			],
		],
	},
};

const known = new Map<string, BufferGeometry>();

/** Jante en relief, tournée vers l'extérieur (+X). */
export function rimGeometry(id: RimId, radius: number) {
	const key = `${id}${radius}`;
	const ready = known.get(key);
	if (ready) return ready;

	const { count, shapes } = SPOKES[id];
	const extrude = (shape: Shape, depth: number) =>
		new ExtrudeGeometry(shape, {
			depth,
			bevelEnabled: true,
			bevelSize: 0.004,
			bevelThickness: 0.006,
			bevelSegments: 1,
			curveSegments: 28,
		});

	const lip = new Shape().absarc(0, 0, radius, 0, Math.PI * 2);
	lip.holes.push(new Path().absarc(0, 0, radius * 0.89, 0, Math.PI * 2));
	const hub = new Shape().absarc(0, 0, radius * 0.2, 0, Math.PI * 2);
	const pieces = [extrude(lip, 0.03), extrude(hub, 0.022)];
	for (let i = 0; i < count; i++)
		for (const points of shapes) {
			const spoke = extrude(
				new Shape(points.map(([x, y]) => new Vector2(x * radius, y * radius))),
				0.02,
			);
			pieces.push(spoke.rotateZ((i / count) * Math.PI * 2) as ExtrudeGeometry);
		}

	// Faces et tranches gardent deux matières distinctes.
	const split = (group: number) =>
		mergeGeometries(
			pieces.map((piece) => {
				const flat = piece.index ? piece.toNonIndexed() : piece;
				const { start, count: size } = piece.groups[group];
				const part = flat.clone();
				for (const name of Object.keys(part.attributes)) {
					const attribute = part.getAttribute(name);
					const slice = (attribute.array as Float32Array).slice(
						start * attribute.itemSize,
						(start + size) * attribute.itemSize,
					);
					part.setAttribute(
						name,
						new BufferAttribute(slice, attribute.itemSize),
					);
				}
				part.clearGroups();
				return part;
			}),
		);
	const geometry = mergeGeometries([split(0), split(1)], true);
	// Jante concave : le moyeu est en retrait du bord.
	const points = geometry.getAttribute("position");
	for (let i = 0; i < points.count; i++) {
		const r = Math.hypot(points.getX(i), points.getY(i)) / radius;
		points.setZ(i, points.getZ(i) - 0.032 * Math.max(0, 1 - r * r));
	}
	geometry.computeVertexNormals();
	geometry.rotateY(Math.PI / 2);
	known.set(key, geometry);
	return geometry;
}
