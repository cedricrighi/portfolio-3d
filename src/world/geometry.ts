import {
	BufferAttribute,
	BufferGeometry,
	CanvasTexture,
	Color,
	DataTexture,
	LinearFilter,
	RepeatWrapping,
	SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { noise } from "./noise";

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

/** Les deux axes selon lesquels un triangle est le plus étalé. */
function facing(p: number[], i: number) {
	const [ax, ay, az] = [
		p[i + 3] - p[i],
		p[i + 4] - p[i + 1],
		p[i + 5] - p[i + 2],
	];
	const [bx, by, bz] = [
		p[i + 6] - p[i],
		p[i + 7] - p[i + 1],
		p[i + 8] - p[i + 2],
	];
	const x = Math.abs(ay * bz - az * by);
	const y = Math.abs(az * bx - ax * bz);
	const z = Math.abs(ax * by - ay * bx);
	if (y >= x && y >= z) return [0, 2];
	return x > z ? [2, 1] : [0, 1];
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
		// Chaque triangle est vu de face : le grain ne s'étire pas sur les murs.
		const first = (i - (i % 3)) * 3;
		const [u, v] = index ? [0, 2] : facing(positions, first);
		uv[i * 2] = positions[i * 3 + u] / GRAIN;
		uv[i * 2 + 1] = positions[i * 3 + v] / GRAIN;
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
/** Enduit : presque uni, pour les murs et le mobilier. */
export const plaster = noiseTexture([64, 32, 9], 226, 262);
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

/**
 * Lueur ronde, calculée point par point : passé par un canvas, un dégradé très
 * transparent se couvre de points colorés dans Safari.
 */
export function glowTexture(size = 64) {
	const data = new Uint8Array(size * size * 4);
	const middle = (size - 1) / 2;
	for (let i = 0; i < size * size; i++) {
		const x = ((i % size) - middle) / middle;
		const y = (Math.floor(i / size) - middle) / middle;
		const edge = Math.max(0, 1 - Math.hypot(x, y));
		data.set([255, 255, 255, 255 * edge ** 2.4], i * 4);
	}
	const texture = new DataTexture(data, size, size);
	texture.magFilter = LinearFilter;
	texture.minFilter = LinearFilter;
	texture.needsUpdate = true;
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

/** Pavés posés en rangs décalés. */
export const cobbles = drawTexture(256, 256, (c) => {
	c.fillStyle = "#8f8a82";
	c.fillRect(0, 0, 256, 256);
	for (let row = 0; row < 16; row++)
		for (let column = -1; column < 11; column++) {
			const shade = 196 + ((row * 37 + ((column + 10) % 10) * 53) % 11) * 5;
			c.fillStyle = `rgb(${shade} ${shade - 3} ${shade - 8})`;
			c.beginPath();
			c.roundRect(
				column * 25.6 + (row % 2) * 12.8 + 1.5,
				row * 16 + 1.5,
				22.6,
				13,
				4,
			);
			c.fill();
		}
});
cobbles.wrapS = RepeatWrapping;
cobbles.wrapT = RepeatWrapping;
cobbles.repeat.set(4, 4);
