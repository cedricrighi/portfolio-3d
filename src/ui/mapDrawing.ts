import { SECRETS, type SecretId } from "../secrets";
import {
	COAST_STEPS,
	GARAGE,
	HARBOUR,
	PADDOCK,
	STANDS,
	coastRadius,
} from "../world/layout";
import { DESTINATIONS, type Guide, followRoute } from "../world/routes";
import { SAMPLES, terrainAt } from "../world/terrain";

// Dessin de la carte, à partir des mêmes données que l'île en 3D.

/** Monde couvert par la carte, en mètres. */
export const AREA = { left: -172, top: -178, size: 344 };
/** Pixels par mètre du fond, dessiné une seule fois. */
const DETAIL = 4;

const INK = {
	sea: "#12202b",
	land: "#2c3a39",
	high: "#40504a",
	sand: "#4b4f45",
	road: "#d7dce2",
	lane: "#9c8f76",
	edge: "#141a1f",
	block: "#5a656c",
	accent: "#438bff",
	sport: "#ff493d",
	white: "#f7f8fa",
};

let background: HTMLCanvasElement | null = null;

/** Côte, relief, routes et bâtiments. */
function drawBackground() {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = AREA.size * DETAIL;
	const c = canvas.getContext("2d");
	if (!c) return canvas;
	c.scale(DETAIL, DETAIL);
	c.translate(-AREA.left, -AREA.top);

	const coast = (inset: number) => {
		c.beginPath();
		for (let i = 0; i <= COAST_STEPS; i++) {
			const angle = (i / COAST_STEPS) * Math.PI * 2;
			const radius = coastRadius(angle) - inset;
			c.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
		}
		c.closePath();
	};
	coast(0);
	c.fillStyle = INK.sand;
	c.fill();
	coast(9);
	c.fillStyle = INK.land;
	c.fill();
	coast(0);
	c.save();
	c.clip();
	// L'altitude éclaircit le fond ; l'eau de la calanque et du port y découpe.
	for (let z = AREA.top; z < AREA.top + AREA.size; z += 2)
		for (let x = AREA.left; x < AREA.left + AREA.size; x += 2) {
			const height = terrainAt(x + 1, z + 1);
			if (height < -0.9) c.fillStyle = INK.sea;
			else if (height > 9 || Number.isNaN(height)) {
				const share = Math.min(1, ((height || 12) - 9) / 26);
				c.fillStyle = `rgb(214 222 214 / ${Math.round(share * 26 + 4)}%)`;
			} else continue;
			c.fillRect(x, z, 2.05, 2.05);
		}
	c.restore();
	c.lineWidth = 0.8;
	c.strokeStyle = "rgb(247 248 250 / 28%)";
	coast(0);
	c.stroke();

	c.fillStyle = INK.block;
	c.fillRect(
		PADDOCK.x - PADDOCK.width / 2,
		PADDOCK.z + 3 - PADDOCK.depth / 2 - 7,
		PADDOCK.width,
		PADDOCK.depth + 14,
	);
	c.fillRect(GARAGE.x - 8, GARAGE.z - 10.5, 9, 21);
	c.fillRect(
		HARBOUR.x - HARBOUR.halfWidth,
		HARBOUR.z - HARBOUR.halfDepth,
		HARBOUR.halfWidth * 2,
		HARBOUR.halfDepth * 2,
	);

	c.lineCap = c.lineJoin = "round";
	const roads = [...SAMPLES.values()].sort(
		(a, b) => a[0].road.width - b[0].road.width,
	);
	for (const casing of [true, false])
		for (const samples of roads) {
			const { road } = samples[0];
			c.beginPath();
			for (const { x, z } of samples) c.lineTo(x, z);
			if (road.curve.closed) c.closePath();
			c.lineWidth = road.width * 0.8 + (casing ? 2.4 : 0);
			c.strokeStyle = casing
				? INK.edge
				: road.surface === "asphalt"
					? INK.road
					: INK.lane;
			// Le tunnel passe sous le massif : en pointillés.
			c.setLineDash(!casing && road.id === "tunnel" ? [5, 5.5] : []);
			c.stroke();
		}
	c.setLineDash([]);

	for (const stand of STANDS) {
		c.save();
		c.translate(stand.x, stand.z);
		c.rotate(-stand.turn);
		c.fillStyle = INK.white;
		c.fillRect(-stand.width / 2, -2.5, stand.width, 5);
		c.restore();
	}
	return canvas;
}

export interface MapState {
	/** Point du monde au centre, et pixels par mètre. */
	x: number;
	z: number;
	scale: number;
	width: number;
	height: number;
	car: { x: number; z: number; yaw: number };
	guide: Guide | null;
	/** Point du réseau où la voiture rejoint l'itinéraire. */
	join: number;
	found: SecretId[];
	/** Taille des repères, plus grande sur la carte agrandie. */
	mark: number;
}

export function drawMap(c: CanvasRenderingContext2D, map: MapState) {
	background ??= drawBackground();
	const { scale, width, height, mark } = map;
	const X = (x: number) => width / 2 + (x - map.x) * scale;
	const Y = (z: number) => height / 2 + (z - map.z) * scale;
	c.fillStyle = INK.sea;
	c.fillRect(0, 0, width, height);
	c.imageSmoothingQuality = "high";
	c.drawImage(
		background,
		X(AREA.left),
		Y(AREA.top),
		AREA.size * scale,
		AREA.size * scale,
	);

	if (map.guide && map.join >= 0) {
		c.beginPath();
		c.moveTo(X(map.car.x), Y(map.car.z));
		followRoute(map.guide, map.join, (x, z) => c.lineTo(X(x), Y(z)));
		c.lineCap = c.lineJoin = "round";
		c.strokeStyle = INK.edge;
		c.lineWidth = 6.5 * mark;
		c.stroke();
		c.strokeStyle = INK.accent;
		c.lineWidth = 4 * mark;
		c.stroke();
	}

	for (const place of DESTINATIONS) {
		const [x, y] = [X(place.x), Y(place.z)];
		if (x < -9 || y < -9 || x > width + 9 || y > height + 9) continue;
		const chosen = map.guide?.destination.id === place.id;
		const size = (chosen ? 6.5 : 4.4) * mark;
		c.beginPath();
		if (place.kind === "project") c.arc(x, y, size, 0, Math.PI * 2);
		else if (place.kind === "garage")
			c.rect(x - size * 0.9, y - size * 0.9, size * 1.8, size * 1.8);
		else {
			c.moveTo(x, y - size * 1.25);
			c.lineTo(x + size * 1.25, y);
			c.lineTo(x, y + size * 1.25);
			c.lineTo(x - size * 1.25, y);
			c.closePath();
		}
		c.fillStyle = chosen ? INK.white : INK.accent;
		if (place.kind === "place" && !chosen) c.fillStyle = "#a5adb8";
		c.fill();
		c.lineWidth = 1.6 * mark;
		c.strokeStyle = chosen ? INK.accent : INK.edge;
		c.stroke();
	}

	for (const secret of SECRETS) {
		if (!map.found.includes(secret.id)) continue;
		const [x, y] = [X(secret.x), Y(secret.z)];
		c.beginPath();
		for (let i = 0; i < 10; i++) {
			const radius = (i % 2 ? 2.7 : 6) * mark;
			const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
			c.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
		}
		c.closePath();
		c.fillStyle = "#f0c35b";
		c.fill();
		c.lineWidth = 1.2 * mark;
		c.strokeStyle = INK.edge;
		c.stroke();
	}

	c.save();
	c.translate(X(map.car.x), Y(map.car.z));
	c.rotate(Math.PI - map.car.yaw);
	c.scale(mark, mark);
	c.beginPath();
	c.moveTo(0, -9.5);
	c.lineTo(7, 8);
	c.lineTo(0, 4.4);
	c.lineTo(-7, 8);
	c.closePath();
	c.fillStyle = INK.sport;
	c.fill();
	c.lineWidth = 2;
	c.strokeStyle = INK.white;
	c.stroke();
	c.restore();
}

/** Prépare un canevas net sur les écrans Retina. */
export function sizeCanvas(canvas: HTMLCanvasElement) {
	const ratio = Math.min(2, window.devicePixelRatio);
	const { clientWidth: width, clientHeight: height } = canvas;
	if (canvas.width !== Math.round(width * ratio)) {
		canvas.width = Math.round(width * ratio);
		canvas.height = Math.round(height * ratio);
	}
	const c = canvas.getContext("2d");
	c?.setTransform(ratio, 0, 0, ratio, 0, 0);
	return { c, width, height };
}
