import { type Mesh, type Object3D, Vector3 } from "three";
import { footingAt, setDrawnGround, terrainAt } from "./terrain";

// La voiture roule sur ce qui est dessiné : dalles, trottoirs, talus, quais.
// On relève une fois tous les triangles à plat de l'île, rangés par mètre carré,
// et les roues y lisent leur hauteur. Plus de sol invisible à tenir à jour.

/** Plus haut que ça au-dessus du sol, c'est un obstacle, pas une dalle (m). */
const STEP_UP = 0.6;
/** Un triangle plus incliné que ça n'est pas roulable (cosinus). */
const FLAT = 0.8;
const ROW = 4096;

const cellOf = (x: number, z: number) =>
	(Math.floor(x) + ROW / 2) * ROW + Math.floor(z) + ROW / 2;

/** Relève le sol dessiné sous un objet, et le donne à la physique. */
export function surveyGround(root: Object3D) {
	const cells = new Map<number, number[]>();
	/** Neuf coordonnées, puis le déterminant, par triangle. */
	const faces: number[] = [];
	const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
	root.updateMatrixWorld(true);
	root.traverse((node) => {
		const mesh = node as Mesh & { isInstancedMesh?: boolean };
		if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.receiveShadow) return;
		const { position } = mesh.geometry.attributes;
		const { index } = mesh.geometry;
		const count = index ? index.count : position.count;
		for (let i = 0; i < count; i += 3) {
			const corner = (k: number) => (index ? index.getX(i + k) : i + k);
			a.fromBufferAttribute(position, corner(0)).applyMatrix4(mesh.matrixWorld);
			b.fromBufferAttribute(position, corner(1)).applyMatrix4(mesh.matrixWorld);
			c.fromBufferAttribute(position, corner(2)).applyMatrix4(mesh.matrixWorld);
			const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
			const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
			const up = ux * vz - uz * vx;
			const slant = Math.hypot(uy * vz - uz * vy, up, ux * vy - uy * vx);
			if (slant < 1e-7 || Math.abs(up) < FLAT * slant) continue;
			const x = (a.x + b.x + c.x) / 3;
			const y = (a.y + b.y + c.y) / 3;
			const z = (a.z + b.z + c.z) / 3;
			// Le relief est déjà connu au triangle près.
			if (Math.abs(terrainAt(x, z) - y) < 0.004) continue;
			if (y > footingAt(x, z, y + 0.1).y + STEP_UP) continue;
			const face = faces.length;
			faces.push(a.x, a.y, a.z, ux, uy, uz, vx, vy, vz, up);
			const [left, right] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)];
			const [top, bottom] = [Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)];
			for (let cx = Math.floor(left); cx <= right; cx++)
				for (let cz = Math.floor(top); cz <= bottom; cz++) {
					const key = cellOf(cx, cz);
					const list = cells.get(key);
					if (list) list.push(face);
					else cells.set(key, [face]);
				}
		}
	});

	const table = new Float32Array(faces);
	/** Plus haute surface dessinée sous une altitude donnée. */
	setDrawnGround((x, z, below) => {
		const list = cells.get(cellOf(x, z));
		let best = Number.NEGATIVE_INFINITY;
		if (!list) return best;
		for (const f of list) {
			const px = x - table[f];
			const pz = z - table[f + 2];
			const area = table[f + 9];
			const s = (px * table[f + 8] - pz * table[f + 6]) / area;
			if (s < -1e-3 || s > 1.001) continue;
			const t = (table[f + 3] * pz - table[f + 5] * px) / area;
			if (t < -1e-3 || s + t > 1.001) continue;
			const y = table[f + 1] + s * table[f + 4] + t * table[f + 7];
			if (y > best && y < below) best = y;
		}
		return best;
	});
}
