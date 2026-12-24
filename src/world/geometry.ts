import {
	BufferAttribute,
	BufferGeometry,
	CanvasTexture,
	Color,
	RepeatWrapping,
	SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Vec3 = [number, number, number];

/** Le grain du sol se répète tous les GRAIN mètres. */
const GRAIN = 9;

/** Assemble des triangles colorés en un seul maillage. */
export class Triangles {
	private positions: number[] = [];
	private colors: number[] = [];
	private tint = new Color();

	add(a: Vec3, b: Vec3, c: Vec3, color: string) {
		this.positions.push(...a, ...b, ...c);
		this.tint.set(color);
		for (let i = 0; i < 3; i++)
			this.colors.push(this.tint.r, this.tint.g, this.tint.b);
	}

	quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: string) {
		this.add(a, b, c, color);
		this.add(a, c, d, color);
	}

	build() {
		return finish(this.positions, this.colors);
	}
}

function finish(positions: number[], colors: number[], index?: number[]) {
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(positions), 3),
	);
	geometry.setAttribute(
		"color",
		new BufferAttribute(new Float32Array(colors), 3),
	);
	const uv = new Float32Array((positions.length / 3) * 2);
	for (let i = 0; i < uv.length / 2; i++) {
		uv[i * 2] = positions[i * 3] / GRAIN;
		uv[i * 2 + 1] = positions[i * 3 + 2] / GRAIN;
	}
	geometry.setAttribute("uv", new BufferAttribute(uv, 2));
	if (index) geometry.setIndex(index);
	geometry.computeVertexNormals();
	return geometry;
}

/** Surface lisse : une grille de points refermée sur elle-même, couleurs fondues. */
export function grid(
	rows: number,
	columns: number,
	at: (row: number, column: number) => { point: Vec3; color: Color },
) {
	const positions: number[] = [];
	const colors: number[] = [];
	const index: number[] = [];
	for (let row = 0; row < rows; row++)
		for (let column = 0; column < columns; column++) {
			const { point, color } = at(row, column);
			positions.push(...point);
			colors.push(color.r, color.g, color.b);
			if (row === rows - 1) continue;
			const next = (column + 1) % columns;
			const [a, b] = [row * columns, (row + 1) * columns];
			index.push(a + column, a + next, b + column);
			index.push(a + next, b + next, b + column);
		}
	return finish(positions, colors, index);
}

/** Peint une forme sommet par sommet, pour la fondre dans un seul maillage. */
export function tinted(
	shape: BufferGeometry,
	color: (point: Vec3, normalY: number) => Color,
) {
	const geometry = shape.index ? shape.toNonIndexed() : shape;
	const { position, normal } = geometry.attributes;
	const colors = new Float32Array(position.count * 3);
	for (let i = 0; i < position.count; i++) {
		const { r, g, b } = color(
			[position.getX(i), position.getY(i), position.getZ(i)],
			normal.getY(i),
		);
		colors.set([r, g, b], i * 3);
	}
	geometry.setAttribute("color", new BufferAttribute(colors, 3));
	return geometry;
}

export const merge = (shapes: BufferGeometry[]) => mergeGeometries(shapes);

export const mix = (from: string, to: string, amount: number) =>
	new Color(from).lerp(new Color(to), Math.min(1, Math.max(0, amount)));

function lattice(x: number, y: number) {
	const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return value - Math.floor(value);
}

/** Bruit doux entre 0 et 1. Avec une période, il se répète sans couture. */
export function noise(x: number, y: number, period = 0) {
	const [left, top] = [Math.floor(x), Math.floor(y)];
	const wrap = (value: number) =>
		period ? ((value % period) + period) % period : value;
	const ease = (t: number) => t * t * (3 - 2 * t);
	const [u, v] = [ease(x - left), ease(y - top)];
	const corner = (dx: number, dy: number) =>
		lattice(wrap(left + dx), wrap(top + dy));
	return (
		(corner(0, 0) * (1 - u) + corner(1, 0) * u) * (1 - v) +
		(corner(0, 1) * (1 - u) + corner(1, 1) * u) * v
	);
}

/** Netteté des textures du sol vues de loin, réduite sur téléphone. */
const sharpness = window.matchMedia("(pointer: coarse)").matches ? 1 : 4;

/** Texture de bruit répétable, en niveaux de gris de low à high. */
function noiseTexture(
	octaves: number[],
	low: number,
	high: number,
	anisotropy = sharpness,
) {
	const size = 256;
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const context = canvas.getContext("2d");
	if (context) {
		const image = context.createImageData(size, size);
		for (let y = 0; y < size; y++)
			for (let x = 0; x < size; x++) {
				let sum = 0;
				let weight = 0;
				octaves.forEach((period, i) => {
					const share = 0.62 ** i;
					sum +=
						noise((x / size) * period, (y / size) * period, period) * share;
					weight += share;
				});
				const gray = low + (sum / weight) * (high - low);
				image.data.set([gray, gray, gray, 255], (y * size + x) * 4);
			}
		context.putImageData(image, 0, 0);
	}
	const texture = new CanvasTexture(canvas);
	texture.wrapS = RepeatWrapping;
	texture.wrapT = RepeatWrapping;
	texture.anisotropy = anisotropy;
	return texture;
}

/** Grain de l'herbe, du sable et de la roche. */
export const grain = noiseTexture([128, 64, 32, 11], 168, 300);
/** Grain du bitume, plus fin et plus régulier. */
export const asphalt = noiseTexture([256, 128], 196, 272);
asphalt.repeat.set(3, 3);
/** Bruit doux des nuages et des vagues. */
export const swell = noiseTexture([5, 11, 23, 47], 0, 255, 1);

/** Texture dessinée au canevas : panneaux, bardages, lignes de terrain. */
export function drawTexture(
	width: number,
	height: number,
	draw: (context: CanvasRenderingContext2D) => void,
) {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (context) draw(context);
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}

/** Lettres claires sur fond transparent, à poser sur une façade sombre. */
export const signTexture = (text: string) =>
	drawTexture(1024, 160, (c) => {
		c.fillStyle = "#f1eee6";
		c.textAlign = "center";
		c.textBaseline = "middle";
		let size = 104;
		do {
			c.font = `600 ${size}px "Archivo Variable", "Helvetica Neue", "Segoe UI", system-ui, sans-serif`;
			size -= 6;
		} while (c.measureText(text).width > 940);
		c.fillText(text, 512, 86);
	});
