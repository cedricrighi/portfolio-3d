import { CanvasTexture, NoColorSpace, SRGBColorSpace } from "three";
import { ATLAS, type CarShape, type Outline, REGIONS } from "./bodyShape";

// Outils de dessin communs à toutes les voitures. Les coordonnées sont celles
// du dessin de côté : 131 px par mètre, le sol à y = 184.
//
// Chaque voiture est dessinée une seule fois, mais rendue en quatre couches :
// la couleur (percée aux vitres), le verre, l'aspect des matières et le relief.

export type Layer = "color" | "glass" | "surface" | "bump";
export type Finish = "glass" | "lamp" | "chrome" | "plastic" | "gloss";

/** Rugosité et part de métal de chaque matière. */
const FINISH: Record<Finish | "paint", [number, number]> = {
	paint: [0.42, 0.22],
	glass: [0.04, 0],
	lamp: [0.08, 0.2],
	chrome: [0.16, 0.95],
	plastic: [0.62, 0],
	gloss: [0.3, 0],
};

export interface Pen {
	ctx: CanvasRenderingContext2D;
	layer: Layer;
}

export const BLACK = "#12161b";
export const CHROME = "#dfe5ea";
export const SEAM = "rgb(4 8 20 / 78%)";
const RED = "#8a0f18";
const GLOW = "#ff4a3c";

const isTint = (color: unknown) =>
	typeof color === "string" && color.startsWith("rgb(");

/** Traduit une couleur dans la couche en cours. null : rien à dessiner. */
function styleFor(
	{ layer }: Pen,
	color: string | CanvasGradient,
	finish: Finish,
	height: number,
) {
	if (layer === "color") return color;
	if (layer === "glass") return null;
	// Un voile clair ou sombre suggère un pli : on en fait un vrai relief.
	if (isTint(color) && finish !== "glass") {
		if (layer === "surface") return null;
		const [red, , , , alpha] =
			(color as string).match(/[\d.]+/g)?.map(Number) ?? [];
		const strength = ((alpha ?? 50) / 100) * 0.7;
		return `rgb(${red > 128 ? "255 255 255" : "0 0 0"} / ${strength})`;
	}
	if (layer === "surface") {
		const [rough, metal] = FINISH[finish];
		return `rgb(0 ${Math.round(rough * 255)} ${Math.round(metal * 255)})`;
	}
	const gray = Math.round(128 + height * 127);
	return `rgb(${gray} ${gray} ${gray})`;
}

export function path({ ctx }: Pen, points: Outline, closed = true) {
	ctx.beginPath();
	points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
	if (closed) ctx.closePath();
}

/** Une vitre : un trou dans la carrosserie, une teinte dans la couche verre. */
function pane(pen: Pen, points: Outline, tint: string | CanvasGradient) {
	const { ctx, layer } = pen;
	path(pen, points);
	ctx.save();
	if (layer === "color") ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = layer === "color" ? "#000000" : tint;
	ctx.fill();
	ctx.restore();
}

export function area(
	pen: Pen,
	points: Outline,
	fill: string | CanvasGradient,
	finish: Finish = "plastic",
	height = -0.25,
) {
	if (finish === "glass" && pen.layer !== "surface" && pen.layer !== "bump") {
		pane(pen, points, fill);
		return;
	}
	const style = styleFor(pen, fill, finish, height);
	if (!style) return;
	path(pen, points);
	pen.ctx.fillStyle = style;
	pen.ctx.fill();
	// Un trait de la même couleur arrondit les angles.
	if (isTint(fill) && finish !== "glass") return;
	pen.ctx.strokeStyle = style;
	pen.ctx.lineWidth = 1.4;
	pen.ctx.stroke();
}

export function line(
	pen: Pen,
	points: Outline,
	color: string,
	width: number,
	finish: Finish = "plastic",
	height = 0.3,
) {
	const style = styleFor(pen, color, finish, height);
	if (!style) return;
	path(pen, points, false);
	pen.ctx.strokeStyle = style;
	pen.ctx.lineWidth = width;
	pen.ctx.stroke();
}

export function disc(
	pen: Pen,
	x: number,
	y: number,
	radius: number,
	color: string | CanvasGradient,
	finish: Finish = "lamp",
	height = 0,
) {
	const style = styleFor(pen, color, finish, height);
	if (!style) return;
	pen.ctx.beginPath();
	pen.ctx.arc(x, y, radius, 0, Math.PI * 2);
	pen.ctx.fillStyle = style;
	pen.ctx.fill();
}

export function fade(
	{ ctx }: Pen,
	from: [number, number],
	to: [number, number],
	stops: [number, string][],
) {
	const gradient = ctx.createLinearGradient(...from, ...to);
	for (const [at, color] of stops) gradient.addColorStop(at, color);
	return gradient;
}

const TINT = "rgb(14 22 28 / 58%)";
/** Vitres arrière surteintées. */
const PRIVACY = "rgb(9 14 18 / 74%)";

/** Une vitre latérale, avec son joint. */
export function sideGlass(pen: Pen, points: Outline) {
	area(pen, points, TINT, "glass", -0.12);
}

export function rearGlass(pen: Pen, points: Outline) {
	area(pen, points, PRIVACY, "glass", -0.12);
	// Fils de dégivrage, à peine visibles.
	if (pen.layer !== "glass") return;
	pen.ctx.save();
	path(pen, points);
	pen.ctx.clip();
	const ys = points.map(([, y]) => y);
	pen.ctx.strokeStyle = "rgb(200 130 90 / 30%)";
	pen.ctx.lineWidth = 0.5;
	for (let y = Math.min(...ys) + 4; y < Math.max(...ys); y += 4) {
		path(
			pen,
			[
				[-90, y],
				[90, y],
			],
			false,
		);
		pen.ctx.stroke();
	}
	pen.ctx.restore();
}

/** Remplit un contour d'un motif de calandre. */
export function grille(
	pen: Pen,
	outline: Outline,
	pattern: "lames" | "losanges" | "alveoles",
	pitch: number,
	color = "#3b454e",
) {
	area(pen, outline, BLACK, "plastic", -0.75);
	const { ctx } = pen;
	ctx.save();
	path(pen, outline);
	ctx.clip();
	const xs = outline.map(([x]) => x);
	const ys = outline.map(([, y]) => y);
	const [left, right] = [Math.min(...xs), Math.max(...xs)];
	const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
	if (pattern === "lames")
		for (let y = top + pitch * 0.7; y < bottom; y += pitch)
			line(
				pen,
				[
					[left, y],
					[right, y],
				],
				color,
				pitch * 0.3,
				"gloss",
				0.1,
			);
	if (pattern === "losanges")
		for (
			let x = left - (bottom - top);
			x < right + (bottom - top);
			x += pitch
		) {
			const run = (bottom - top) * 1.5;
			line(
				pen,
				[
					[x, top],
					[x + run, bottom],
				],
				color,
				0.75,
				"gloss",
				0.1,
			);
			line(
				pen,
				[
					[x + run, top],
					[x, bottom],
				],
				color,
				0.75,
				"gloss",
				0.1,
			);
		}
	if (pattern === "alveoles") {
		let odd = false;
		for (let y = top; y < bottom + pitch; y += pitch * 0.8) {
			for (let x = left + (odd ? pitch / 2 : 0); x < right + pitch; x += pitch)
				disc(pen, x, y, pitch * 0.34, "#050709", "plastic", -1);
			odd = !odd;
		}
	}
	ctx.restore();
}

/** Une optique ronde : cerclage, lentille et éclat. */
export function projector(
	pen: Pen,
	x: number,
	y: number,
	radius: number,
	tint: string,
) {
	disc(pen, x, y, radius, "#0c1014", "gloss", -0.2);
	disc(pen, x, y, radius * 0.86, "#aab6c0", "chrome", 0);
	disc(pen, x, y, radius * 0.7, "#2a343d", "lamp", -0.2);
	disc(pen, x, y, radius * 0.52, tint, "lamp", 0.4);
	if (pen.layer === "color")
		disc(pen, x - radius * 0.16, y - radius * 0.2, radius * 0.17, "#ffffff");
}

/** Corps de feu arrière rouge, dégradé pour donner de la profondeur. */
export function redLamp(pen: Pen, outline: Outline) {
	const ys = outline.map(([, y]) => y);
	area(
		pen,
		outline,
		fade(
			pen,
			[0, Math.min(...ys)],
			[0, Math.max(...ys)],
			[
				[0, "#c01c24"],
				[0.45, RED],
				[1, "#5d0910"],
			],
		),
		"lamp",
		0.35,
	);
}

export const glow = (pen: Pen, points: Outline, width: number) => {
	line(pen, points, "#b5161f", width * 1.9, "lamp", 0.3);
	line(pen, points, GLOW, width, "lamp", 0.5);
};

/** Feux de jour : un halo puis le trait blanc. */
export function daylight(pen: Pen, points: Outline, width: number) {
	line(pen, points, "#93a6b5", width * 1.9, "lamp", 0.2);
	line(pen, points, "#ffffff", width, "lamp", 0.4);
}

/** Plaque d'immatriculation, posée en volume sur les pare-chocs. */
export function plateTexture() {
	const canvas = document.createElement("canvas");
	canvas.width = 512;
	canvas.height = 110;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.fillStyle = "#12161b";
		ctx.fillRect(0, 0, 512, 110);
		ctx.fillStyle = "#f4f4ee";
		ctx.fillRect(7, 7, 498, 96);
		ctx.fillStyle = "#1b4fa8";
		ctx.fillRect(7, 7, 44, 96);
		ctx.fillRect(461, 7, 44, 96);
		ctx.fillStyle = "#ffffff";
		ctx.font = '700 26px "Archivo Variable", system-ui, sans-serif';
		ctx.textAlign = "center";
		ctx.fillText("F", 29, 90);
		ctx.fillText("11", 483, 90);
		ctx.fillStyle = "#15181c";
		ctx.font = '800 82px "Archivo Variable", system-ui, sans-serif';
		ctx.textBaseline = "middle";
		ctx.fillText("CÉDRIC", 256, 62);
	}
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 8;
	return texture;
}

/** Dessine une moitié, puis l'autre en miroir. */
export function mirrored({ ctx }: Pen, draw: () => void) {
	draw();
	ctx.save();
	ctx.scale(-1, 1);
	draw();
	ctx.restore();
}

/** Ombres générales du flanc, de l'épaule au bas de caisse. */
export function shadeSide(pen: Pen, shape: CarShape) {
	const { front, rear } = shape.wheels;
	const sill: Outline = [
		[rear + 36, 156.5],
		[front - 36, 156.5],
		[front - 36, 166],
		[rear + 36, 166],
	];
	if (pen.layer === "color") {
		pen.ctx.fillStyle = fade(
			pen,
			[0, 58],
			[0, 162],
			[
				[0, "rgb(255 255 255 / 0%)"],
				[0.08, "rgb(255 255 255 / 16%)"],
				[0.18, "rgb(255 255 255 / 0%)"],
				[0.3, "rgb(0 0 20 / 13%)"],
				[0.6, "rgb(0 0 20 / 4%)"],
				[0.78, "rgb(0 0 20 / 16%)"],
				[1, "rgb(0 0 20 / 36%)"],
			],
		);
		pen.ctx.fillRect(-10, 56, 620, 110);
	}
	area(pen, sill, "#0d1116", "plastic", -0.3);
}

export function shadeEnd(pen: Pen, from: number) {
	if (pen.layer !== "color") return;
	pen.ctx.fillStyle = fade(
		pen,
		[0, from],
		[0, 164],
		[
			[0, "rgb(255 255 255 / 0%)"],
			[0.12, "rgb(255 255 255 / 10%)"],
			[0.3, "rgb(0 0 20 / 0%)"],
			[0.65, "rgb(0 0 20 / 12%)"],
			[1, "rgb(0 0 20 / 34%)"],
		],
	);
	pen.ctx.fillRect(-130, from, 260, 170 - from);
}

/** Creux derrière une poignée ; la poignée elle-même est en volume. */
export function handleRecess(pen: Pen, x: number, y: number) {
	for (const [grow, alpha] of [
		[1.25, 18],
		[1, 34],
	]) {
		const style = styleFor(pen, `rgb(0 0 20 / ${alpha}%)`, "plastic", 0);
		if (!style) return;
		pen.ctx.fillStyle = style;
		pen.ctx.beginPath();
		pen.ctx.ellipse(x, y, 9.5 * grow, 4.6 * grow, 0, 0, Math.PI * 2);
		pen.ctx.fill();
	}
}

/** Ailes : lèvre autour de la roue, puis découpe du passage. */
export function arches(pen: Pen, shape: CarShape) {
	const { ctx } = pen;
	const { front, rear, axle, radius } = shape.wheels;
	const arc = (x: number, r: number, color: string, width: number) => {
		const style = styleFor(pen, color, "plastic", 0);
		if (!style) return;
		ctx.beginPath();
		ctx.arc(x, axle, r, Math.PI * 1.02, Math.PI * 1.98);
		ctx.strokeStyle = style;
		ctx.lineWidth = width;
		ctx.stroke();
	};
	for (const x of [rear, front]) {
		arc(x, radius + 11, "rgb(255 255 255 / 15%)", 3);
		arc(x, radius + 8, "rgb(0 0 20 / 18%)", 1.4);
		arc(x, radius + 4.6, "rgb(0 0 15 / 50%)", 2.2);
		if (pen.layer !== "color") continue;
		ctx.save();
		ctx.globalCompositeOperation = "destination-out";
		ctx.beginPath();
		ctx.arc(x, axle, radius + 3.4, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillRect(x - radius - 3.4, axle, (radius + 3.4) * 2, 40);
		ctx.restore();
	}
}

/** Pare-brise vu de dessus, avec essuie-glaces et rétroviseur intérieur. */
export function windscreen(pen: Pen, top: number, base: number, wide: number) {
	area(
		pen,
		[
			[top, -5],
			[top, wide - 26],
			[top + 13, wide - 18],
			[base - 4, wide],
			[base + 1, wide - 12],
			[base + 5, -5],
		],
		BLACK,
		"gloss",
		-0.2,
	);
	area(
		pen,
		[
			[top + 7, -5],
			[top + 7, wide - 30],
			[top + 16, wide - 23],
			[base - 11, wide - 8],
			[base - 6, wide - 19],
			[base - 3, -5],
		],
		TINT,
		"glass",
		-0.1,
	);
	area(
		pen,
		[
			[top + 7, -5],
			[top + 7, 9],
			[top + 20, 6],
			[top + 22, -5],
		],
		"#0b0e12",
		"plastic",
		0.1,
	);
	line(
		pen,
		[
			[base - 5, 6],
			[base - 14, 58],
		],
		"#07090b",
		1.7,
		"plastic",
		0.8,
	);
	line(
		pen,
		[
			[base - 3, wide - 16],
			[base - 9, 34],
		],
		"#07090b",
		1.7,
		"plastic",
		0.8,
	);
}

/** Essuie-glace arrière. */
export function rearWiper(pen: Pen, y: number) {
	line(
		pen,
		[
			[0, y],
			[30, y - 5],
		],
		"#07090b",
		2.2,
		"plastic",
		0.8,
	);
	disc(pen, 0, y, 2.6, "#07090b", "plastic", 0.8);
}

export type View = keyof typeof REGIONS;

/** Dessine les quatre vues à plat dans une seule texture. */
export function atlas(
	shape: CarShape,
	size: number,
	background: string,
	layer: Layer,
	draw: (pen: Pen, view: View) => void,
) {
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		const pen: Pen = { ctx, layer };
		const [rough, metal] = FINISH.paint;
		ctx.scale(size / ATLAS.size, size / ATLAS.size);
		ctx.fillStyle = {
			glass: "rgb(0 0 0 / 0%)",
			color: background,
			surface: `rgb(0 ${Math.round(rough * 255)} ${Math.round(metal * 255)})`,
			bump: "rgb(128 128 128)",
		}[layer];
		ctx.fillRect(0, 0, ATLAS.size, ATLAS.size);
		ctx.lineJoin = "round";
		ctx.lineCap = "round";
		const zoom = ATLAS.perMeter / shape.scale;
		const ground = shape.ground - ATLAS.height * shape.scale;
		const rows = ATLAS.height * ATLAS.perMeter;
		for (const [name, { x, y }] of Object.entries(REGIONS)) {
			const view = name as View;
			const half = view === "front" || view === "rear";
			ctx.save();
			ctx.beginPath();
			ctx.rect(x, y, half ? 1024 : ATLAS.size, rows);
			ctx.clip();
			ctx.translate(half ? x + 512 : x, view === "top" ? y + 6 : y);
			ctx.scale(zoom, zoom);
			if (half) ctx.translate(0, -ground);
			else
				ctx.translate(
					(ATLAS.length / 2) * shape.scale - shape.middle,
					view === "top" ? 0 : -ground,
				);
			draw(pen, view);
			ctx.restore();
		}
	}
	const texture = new CanvasTexture(canvas);
	texture.colorSpace =
		layer === "color" || layer === "glass" ? SRGBColorSpace : NoColorSpace;
	texture.anisotropy = 8;
	return texture;
}
