import { CanvasTexture, SRGBColorSpace } from "three";
import { ATLAS, type CarShape, type Outline, REGIONS } from "./bodyShape";

// Outils de dessin communs à toutes les voitures. Les coordonnées sont celles
// du dessin de côté : 131 px par mètre, le sol à y = 184.

export type Pen = CanvasRenderingContext2D;

export function path(pen: Pen, points: Outline, closed = true) {
	pen.beginPath();
	points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
	if (closed) pen.closePath();
}

export function area(pen: Pen, points: Outline, fill: string | CanvasGradient) {
	path(pen, points);
	pen.fillStyle = fill;
	pen.fill();
	// Un trait de la même couleur arrondit les angles.
	pen.strokeStyle = fill;
	pen.lineWidth = 1.6;
	pen.stroke();
}

export function line(pen: Pen, points: Outline, color: string, width: number) {
	path(pen, points, false);
	pen.strokeStyle = color;
	pen.lineWidth = width;
	pen.stroke();
}

export function fade(
	pen: Pen,
	from: [number, number],
	to: [number, number],
	stops: [number, string][],
) {
	const gradient = pen.createLinearGradient(...from, ...to);
	for (const [at, color] of stops) gradient.addColorStop(at, color);
	return gradient;
}

export const BLACK = "#12161b";
export const glass = (pen: Pen, x: number) =>
	fade(
		pen,
		[x, 8],
		[x + 34, 66],
		[
			[0, "#3a4753"],
			[0.36, "#55636f"],
			[0.42, "#2c3640"],
			[1, "#1b232b"],
		],
	);

export function arches(pen: Pen, shape: CarShape) {
	// Ailes : reflet au-dessus de la roue, puis découpe.
	const { front, rear, axle, radius } = shape.wheels;
	for (const x of [rear, front]) {
		pen.beginPath();
		pen.arc(x, axle, radius + 9, Math.PI * 1.08, Math.PI * 1.92);
		pen.strokeStyle = "rgb(255 255 255 / 20%)";
		pen.lineWidth = 3;
		pen.stroke();
		pen.beginPath();
		pen.arc(x, axle, radius + 4.4, Math.PI, 0);
		pen.strokeStyle = "rgb(0 0 15 / 45%)";
		pen.lineWidth = 2;
		pen.stroke();
		pen.save();
		pen.globalCompositeOperation = "destination-out";
		pen.beginPath();
		pen.arc(x, axle, radius + 3.4, 0, Math.PI * 2);
		pen.fill();
		pen.fillRect(x - radius - 3.4, axle, (radius + 3.4) * 2, 40);
		pen.restore();
	}
}

export function taillight(pen: Pen, outline: Outline) {
	area(pen, outline, "#8e1119");
	const xs = outline.map(([x]) => x);
	const ys = outline.map(([, y]) => y);
	const [left, right] = [Math.min(...xs), Math.max(...xs)];
	const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
	const at = (u: number, v: number): [number, number] => [
		left + (right - left) * u,
		top + (bottom - top) * v,
	];
	line(
		pen,
		[at(0.72, 0.2), at(0.28, 0.2), at(0.26, 0.66), at(0.64, 0.66)],
		"#ff5a4d",
		3,
	);
	line(pen, [at(0.18, 0.9), at(0.68, 0.9)], "#e9d9d6", 2.2);
}

/** Dessine une moitié, puis l'autre en miroir. */
export function mirrored(pen: Pen, draw: () => void) {
	draw();
	pen.save();
	pen.scale(-1, 1);
	draw();
	pen.restore();
}

export function plate(pen: Pen, y: number) {
	pen.fillStyle = "#12161b";
	pen.fillRect(-35.2, y - 7.2, 70.4, 14.4);
	pen.fillStyle = "#f7f7f2";
	pen.fillRect(-34, y - 6, 68, 12);
	pen.fillStyle = "#1b4fa8";
	pen.fillRect(-34, y - 6, 5.5, 12);
	pen.fillRect(28.5, y - 6, 5.5, 12);
	pen.fillStyle = "#15181c";
	pen.font = '800 10.5px "Nunito Variable", system-ui, sans-serif';
	pen.textAlign = "center";
	pen.textBaseline = "middle";
	pen.fillText("CÉDRIC", 0, y + 0.8);
}

/** Une poignée de porte et le creux derrière. */
export function handle(pen: Pen, x: number, y: number) {
	pen.fillStyle = "rgb(0 0 20 / 30%)";
	pen.beginPath();
	pen.ellipse(x + 13, y, 8, 4.6, 0, 0, Math.PI * 2);
	pen.fill();
	line(
		pen,
		[
			[x, y - 0.5],
			[x + 26, y - 0.5],
		],
		"rgb(255 255 255 / 45%)",
		3.4,
	);
	line(
		pen,
		[
			[x, y + 1],
			[x + 26, y + 1],
		],
		"rgb(0 0 20 / 38%)",
		1.2,
	);
}

export const SEAM = "rgb(5 10 25 / 62%)";

/** Ombres générales du flanc, de l'épaule au bas de caisse. */
export function shadeSide(pen: Pen, shape: CarShape) {
	pen.fillStyle = fade(
		pen,
		[0, 58],
		[0, 162],
		[
			[0, "rgb(255 255 255 / 0%)"],
			[0.08, "rgb(255 255 255 / 18%)"],
			[0.18, "rgb(255 255 255 / 0%)"],
			[0.3, "rgb(0 0 20 / 13%)"],
			[0.6, "rgb(0 0 20 / 5%)"],
			[0.78, "rgb(0 0 20 / 16%)"],
			[1, "rgb(0 0 20 / 34%)"],
		],
	);
	pen.fillRect(-10, 56, 620, 110);
	const { front, rear } = shape.wheels;
	pen.fillStyle = "rgb(8 12 20 / 78%)";
	pen.fillRect(rear + 36, 156.5, front - rear - 72, 9);
}

export function shadeEnd(pen: Pen, from: number) {
	pen.fillStyle = fade(
		pen,
		[0, from],
		[0, 164],
		[
			[0, "rgb(255 255 255 / 0%)"],
			[0.12, "rgb(255 255 255 / 12%)"],
			[0.3, "rgb(0 0 20 / 0%)"],
			[0.65, "rgb(0 0 20 / 12%)"],
			[1, "rgb(0 0 20 / 34%)"],
		],
	);
	pen.fillRect(-130, from, 260, 170 - from);
}

export const rearGlass = (pen: Pen) =>
	fade(
		pen,
		[-40, 10],
		[40, 56],
		[
			[0, "#3a4753"],
			[0.45, "#55636f"],
			[0.5, "#2c3640"],
			[1, "#1b232b"],
		],
	);

export function exhaust(
	pen: Pen,
	x: number,
	y: number,
	radius: number,
	color: string,
) {
	for (const [r, fill] of [
		[radius, color],
		[radius * 0.7, "#07090b"],
	] as const) {
		pen.beginPath();
		pen.arc(x, y, r, 0, Math.PI * 2);
		pen.fillStyle = fill;
		pen.fill();
	}
}

/** Pare-brise et capot vus de dessus. base et sommet du pare-brise en abscisse. */
export function windscreen(pen: Pen, top: number, base: number, wide: number) {
	area(
		pen,
		[
			[top, -5],
			[top, wide - 26],
			[top + 13, wide - 18],
			[base - 4, wide],
			[base + 1, wide - 12],
			[base + 4, -5],
		],
		BLACK,
	);
	area(
		pen,
		[
			[top + 7, -5],
			[top + 7, wide - 30],
			[top + 16, wide - 23],
			[base - 10, wide - 7],
			[base - 5, wide - 18],
			[base - 2, -5],
		],
		fade(
			pen,
			[top, 0],
			[base, 40],
			[
				[0, "#4b5965"],
				[0.4, "#5e6d79"],
				[0.46, "#33404b"],
				[1, "#222c35"],
			],
		),
	);
}

export type View = keyof typeof REGIONS;

/** Dessine les quatre vues à plat dans une seule texture. */
export function atlas(
	shape: CarShape,
	size: number,
	background: string,
	draw: (pen: Pen, view: View) => void,
) {
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const pen = canvas.getContext("2d");
	if (pen) {
		pen.scale(size / ATLAS.size, size / ATLAS.size);
		pen.fillStyle = background;
		pen.fillRect(0, 0, ATLAS.size, ATLAS.size);
		pen.lineJoin = "round";
		pen.lineCap = "round";
		const zoom = ATLAS.perMeter / shape.scale;
		const ground = shape.ground - ATLAS.height * shape.scale;
		const rows = ATLAS.height * ATLAS.perMeter;
		for (const [name, { x, y }] of Object.entries(REGIONS)) {
			const view = name as View;
			const half = view === "front" || view === "rear";
			pen.save();
			pen.beginPath();
			pen.rect(x, y, half ? 1024 : ATLAS.size, rows);
			pen.clip();
			pen.translate(half ? x + 512 : x, view === "top" ? y + 6 : y);
			pen.scale(zoom, zoom);
			if (half) pen.translate(0, -ground);
			else
				pen.translate(
					(ATLAS.length / 2) * shape.scale - shape.middle,
					view === "top" ? 0 : -ground,
				);
			draw(pen, view);
			pen.restore();
		}
	}
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 8;
	return texture;
}
