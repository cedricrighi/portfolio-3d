import { CanvasTexture, SRGBColorSpace } from "three";
import { drawMap } from "../ui/mapDrawing";
import { currentGuide } from "../ui/navigation";
import { daylight, shared } from "../world/light";
import { joinRoute } from "../world/routes";
import type { CarId } from "./cars";
import { type CarDynamics, REDLINE, isSliding, speedOf } from "./handling";

// Les écrans de l'habitacle : combiné et écran central, dessinés avec les vraies
// valeurs de la voiture.

const FONT = '"Archivo Variable", system-ui, sans-serif';

export interface Panel {
	texture: CanvasTexture;
	pen: CanvasRenderingContext2D | null;
	width: number;
	height: number;
}

export function panel(width: number, height: number): Panel {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.generateMipmaps = false;
	texture.minFilter = 1006;
	return { texture, pen: canvas.getContext("2d"), width, height };
}

const STYLES = {
	polo: { back: "#0b0d10", ink: "#f2f4f6", accent: "#e8483c", soft: "#8d959d" },
	golf: { back: "#060a12", ink: "#eef4fb", accent: "#58a8ff", soft: "#7f93ab" },
	leon: { back: "#0d0909", ink: "#f8f1ec", accent: "#d98a5a", soft: "#a08b80" },
} as const;

type Pen = CanvasRenderingContext2D;
const write = (
	c: Pen,
	text: string,
	x: number,
	y: number,
	size: number,
	color: string,
	weight = 500,
	align: CanvasTextAlign = "center",
) => {
	c.font = `${weight} ${size}px ${FONT}`;
	c.fillStyle = color;
	c.textAlign = align;
	c.textBaseline = "middle";
	c.fillText(text, x, y);
};

/** Cadran rond à aiguille, gradué. */
function dial(
	c: Pen,
	[x, y, radius]: [number, number, number],
	share: number,
	{
		steps,
		label,
		red,
		style,
	}: {
		steps: number;
		label: (i: number) => string;
		red: number;
		style: (typeof STYLES)[CarId];
	},
) {
	const from = Math.PI * 0.78;
	const sweep = Math.PI * 1.44;
	c.lineWidth = 3;
	c.strokeStyle = "rgb(255 255 255 / 16%)";
	c.beginPath();
	c.arc(x, y, radius, 0, Math.PI * 2);
	c.stroke();
	for (let i = 0; i <= steps * 2; i++) {
		const t = i / (steps * 2);
		const a = from + sweep * t;
		const major = i % 2 === 0;
		const inner = radius - (major ? 17 : 10);
		c.strokeStyle = t >= red ? style.accent : style.ink;
		c.lineWidth = major ? 3.5 : 1.8;
		c.beginPath();
		c.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
		c.lineTo(x + Math.cos(a) * (radius - 4), y + Math.sin(a) * (radius - 4));
		c.stroke();
		if (major)
			write(
				c,
				label(i / 2),
				x + Math.cos(a) * (radius - 33),
				y + Math.sin(a) * (radius - 33),
				19,
				t >= red ? style.accent : style.ink,
				600,
			);
	}
	const a = from + sweep * Math.min(1, Math.max(0, share));
	c.strokeStyle = style.accent;
	c.lineWidth = 5;
	c.lineCap = "round";
	c.beginPath();
	c.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14);
	c.lineTo(x + Math.cos(a) * (radius - 20), y + Math.sin(a) * (radius - 20));
	c.stroke();
	c.lineCap = "butt";
	c.fillStyle = "#1b1f24";
	c.beginPath();
	c.arc(x, y, 15, 0, Math.PI * 2);
	c.fill();
}

const gearOf = (car: CarDynamics) =>
	car.gear === 0 ? "R" : speedOf(car) < 0.8 ? "N" : `D${car.gear}`;

/** Témoins : phares, glisse, pluie. */
function warnings(c: Pen, car: CarDynamics, x: number, y: number) {
	const lit = shared.ambiance.value[1] > 0.05;
	const lamp = (at: number, on: boolean, color: string, draw: () => void) => {
		c.save();
		c.translate(x + at, y);
		c.strokeStyle = on ? color : "rgb(255 255 255 / 10%)";
		c.lineWidth = 2.6;
		c.lineCap = "round";
		c.beginPath();
		draw();
		c.stroke();
		c.restore();
	};
	lamp(-30, lit, "#58d08a", () => {
		c.arc(3, 0, 8, -Math.PI / 2, Math.PI / 2);
		c.closePath();
		for (const dy of [-5, 0, 5]) {
			c.moveTo(-3, dy);
			c.lineTo(-11, dy + 2);
		}
	});
	lamp(0, isSliding(car), "#ffb03a", () => {
		c.moveTo(-6, 8);
		c.bezierCurveTo(-10, 2, 0, 0, -4, -8);
		c.moveTo(5, 8);
		c.bezierCurveTo(1, 2, 11, 0, 7, -8);
	});
	lamp(30, daylight.rain > 0.1, "#79b8ff", () => {
		c.arc(0, 8, 13, Math.PI * 1.2, Math.PI * 1.8);
		c.moveTo(0, 6);
		c.lineTo(5, -5);
	});
}

export function drawCluster(
	{ pen: c, texture, width: w, height: h }: Panel,
	car: CarDynamics,
	id: CarId,
) {
	if (!c) return;
	const style = STYLES[id];
	const speed = speedOf(car);
	const revs = car.rpm / 7000;
	c.fillStyle = style.back;
	c.fillRect(0, 0, w, h);
	if (id === "polo") {
		// Deux cadrans à aiguilles, et un petit écran entre les deux.
		const kind = { red: 0.8, style, steps: 7 };
		dial(c, [h * 0.52, h * 0.53, h * 0.45], revs, {
			...kind,
			label: String,
		});
		dial(c, [w - h * 0.52, h * 0.53, h * 0.45], speed / 140, {
			...kind,
			red: 2,
			label: (i) => String(i * 20),
		});
		c.fillStyle = "#11161c";
		c.beginPath();
		c.roundRect(w / 2 - 74, 34, 148, h - 68, 10);
		c.fill();
		write(c, String(Math.round(speed)), w / 2, h * 0.42, 60, style.ink, 600);
		write(c, "km/h", w / 2, h * 0.62, 18, style.soft);
		write(c, gearOf(car), w / 2, h * 0.78, 26, style.accent, 600);
		warnings(c, car, w / 2, 18);
	} else {
		// Tout numérique : jauge en arc (Golf) ou compte-tours central (Leon).
		const sport = id === "leon";
		const arc = (
			from: number,
			to: number,
			r: number,
			color: string,
			wide: number,
		) => {
			c.strokeStyle = color;
			c.lineWidth = wide;
			c.beginPath();
			c.arc(
				w / 2,
				h * 0.6,
				r,
				Math.PI * (0.82 + from * 1.36),
				Math.PI * (0.82 + to * 1.36),
			);
			c.stroke();
		};
		const r = h * 0.5;
		arc(0, 1, r, "rgb(255 255 255 / 10%)", 16);
		arc(REDLINE / 7000, 1, r, "rgb(255 73 61 / 55%)", 16);
		arc(0, Math.min(1, revs), r, revs > 0.74 ? "#ff493d" : style.accent, 16);
		for (let i = 0; i <= 7; i++) {
			const a = Math.PI * (0.82 + (i / 7) * 1.36);
			write(
				c,
				String(i),
				w / 2 + Math.cos(a) * (r - 27),
				h * 0.6 + Math.sin(a) * (r - 27),
				17,
				style.soft,
				600,
			);
		}
		write(c, String(Math.round(speed)), w / 2, h * 0.54, 78, style.ink, 650);
		write(c, "km/h", w / 2, h * 0.74, 18, style.soft);
		write(c, gearOf(car), w / 2, h * 0.89, 26, style.accent, 650);
		// À gauche la poussée, à droite l'heure et la route.
		const force = Math.max(-1, Math.min(1, car.acceleration / 8));
		write(c, sport ? "Couple" : "Puissance", 82, h * 0.3, 17, style.soft);
		c.fillStyle = "rgb(255 255 255 / 10%)";
		c.fillRect(34, h * 0.42, 96, 10);
		c.fillStyle = force < 0 ? "#58d08a" : style.accent;
		c.fillRect(
			force < 0 ? 82 + force * 48 : 82,
			h * 0.42,
			Math.abs(force) * 48,
			10,
		);
		write(
			c,
			`${(Math.abs(car.cornering) / 9.81).toFixed(2)} g`,
			82,
			h * 0.6,
			28,
			style.ink,
			600,
		);
		write(c, "en virage", 82, h * 0.72, 16, style.soft);
		write(c, clock(), w - 82, h * 0.34, 32, style.ink, 600);
		write(c, SURFACES[car.surface], w - 82, h * 0.52, 18, style.soft);
		warnings(c, car, w - 82, h * 0.74);
	}
	texture.needsUpdate = true;
}

const SURFACES = {
	asphalt: "Bitume",
	cobble: "Pavés",
	dirt: "Terre",
	grass: "Herbe",
	sand: "Sable",
};

/** L'heure de l'île, celle du soleil. */
const clock = () => {
	const minutes = Math.floor(daylight.hour * 60);
	return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};

/** Écran central : la carte de l'île, avec l'itinéraire en cours. */
export function drawScreen(
	{ pen: c, texture, width: w, height: h }: Panel,
	id: CarId,
	car: { x: number; z: number; yaw: number },
) {
	if (!c) return;
	const style = STYLES[id];
	const guide = currentGuide();
	const bar = 46;
	c.save();
	c.beginPath();
	c.rect(0, bar, w, h - bar);
	c.clip();
	c.translate(0, bar);
	drawMap(c, {
		...car,
		scale: 2.7,
		width: w,
		height: h - bar,
		car,
		guide,
		join: guide ? joinRoute(guide, car.x, car.z).node : -1,
		found: [],
		mark: 1.35,
	});
	c.restore();
	c.fillStyle = style.back;
	c.fillRect(0, 0, w, bar);
	write(c, clock(), 20, bar / 2 + 1, 24, style.ink, 600, "left");
	write(
		c,
		guide ? guide.destination.name : "Île du Sud",
		w / 2,
		bar / 2 + 1,
		22,
		guide ? style.accent : style.soft,
	);
	write(
		c,
		daylight.rain > 0.1 ? "17°" : daylight.night > 0.6 ? "21°" : "27°",
		w - 20,
		bar / 2 + 1,
		24,
		style.ink,
		600,
		"right",
	);
	texture.needsUpdate = true;
}
