import type { CarShape, Outline } from "./bodyShape";
import { golf } from "./golf";
import { leon } from "./leon";
import type { Pen, View } from "./paint";
import { polo } from "./polo";

export type CarId = "polo" | "golf" | "leon";
export type RimId = "origine" | "cinq" | "turbine" | "etoile" | "croisillons";
export type LightsId = "blanc" | "jaune" | "bleu";

export interface Look {
	color: string;
	rim: RimId;
	lights: LightsId;
}

/** Une pièce posée sur la carrosserie : at et y sont lus sur le dessin de côté. */
interface Part {
	at: number;
	y: number;
}

export interface CarSpec {
	id: CarId;
	name: string;
	shape: CarShape;
	views: Record<View, (pen: Pen, lights: string) => void>;
	/** Contours qui s'allument au freinage. */
	brakes: { side: Outline; rear: Outline };
	/** Couleur null : celle de la carrosserie. */
	mirrors: Part & { x: number; color: string | null };
	/** Prolonge le toit au-dessus de la lunette. */
	spoiler: Part & { width: number; length: number; tilt: number };
	antenna: Part & { kind: "tige" | "requin" };
	handles: Part[];
	/** Sorties d'échappement, en mètres. */
	exhausts: {
		x: number[];
		y: number;
		color: string;
		kind: "rond" | "rectangle";
	} | null;
	/** Pied du pare-brise, lu sur le dessin de côté. */
	windscreen: number;
	/** Bord avant du toit, en haut du pare-brise, sur le même dessin. */
	roof: number;
	/** Hauteur des plaques, lue sur le dessin de côté. */
	plates: { front: number; rear: number };
	calipers: string;
	/** Apparence de départ. */
	look: Look;
}

export const CARS: Record<CarId, CarSpec> = { polo, golf, leon };

export const COLORS = [
	{ name: "Bleu nuit", value: "#124284" },
	{ name: "Blanc", value: "#c4cad0" },
	{ name: "Gris graphite", value: "#474e57" },
	{ name: "Noir", value: "#15171b" },
	{ name: "Rouge", value: "#a5161d" },
	{ name: "Vert", value: "#1d5b43" },
	{ name: "Jaune", value: "#e3b21c" },
	{ name: "Cuivre", value: "#a4623c" },
];

/** Peinture offerte à qui trouve les cinq secrets. */
export const GOLD = { name: "Or", value: "#b89a58" };

export const RIMS: { id: RimId; name: string }[] = [
	{ id: "origine", name: "10 branches" },
	{ id: "cinq", name: "5 branches" },
	{ id: "turbine", name: "Turbine" },
	{ id: "etoile", name: "Étoile cuivre" },
	{ id: "croisillons", name: "Croisillons" },
];

export const LIGHTS: Record<LightsId, { name: string; value: string }> = {
	blanc: { name: "Blancs", value: "#eef5fa" },
	jaune: { name: "Jaunes", value: "#ffd23c" },
	bleu: { name: "Bleutés", value: "#8cc4ff" },
};

export function wheelsOf({ shape }: CarSpec) {
	const { scale, middle, ground, wheels, halfWidth } = shape;
	return {
		front: (wheels.front - middle) / scale,
		rear: (wheels.rear - middle) / scale,
		side: halfWidth - 0.13,
		radius: wheels.radius / scale,
		axle: (ground - wheels.axle) / scale,
	};
}

export const halfLength = ({ shape: { top, scale } }: CarSpec) =>
	(top[top.length - 1][0] - top[0][0]) / scale / 2;

export interface Garage {
	car: CarId;
	looks: Record<CarId, Look>;
}

const STORAGE_KEY = "garage";

export const defaultGarage = (): Garage => ({
	car: "polo",
	looks: { polo: polo.look, golf: golf.look, leon: leon.look },
});

/** Reprend le choix de la dernière visite, en ignorant ce qui n'existe plus. */
export function loadGarage(): Garage {
	const garage = defaultGarage();
	try {
		const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
		if (saved?.car in CARS) garage.car = saved.car;
		for (const id of Object.keys(CARS) as CarId[]) {
			const look = saved?.looks?.[id];
			if (!look) continue;
			garage.looks[id] = {
				color: [...COLORS, GOLD].some(({ value }) => value === look.color)
					? look.color
					: garage.looks[id].color,
				rim: RIMS.some((rim) => rim.id === look.rim)
					? look.rim
					: garage.looks[id].rim,
				lights: look.lights in LIGHTS ? look.lights : garage.looks[id].lights,
			};
		}
	} catch {
		// Stockage bloqué ou illisible : on garde les réglages de départ.
	}
	return garage;
}

export function saveGarage(garage: Garage) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(garage));
	} catch {
		// Le choix reste valable pour la visite en cours.
	}
}
