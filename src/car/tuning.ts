import type { Surface } from "../world/layout";
import type { CarId } from "./cars";

// Tous les réglages de conduite sont ici. Unités : mètres, secondes, radians.

export interface Tuning {
	/** Vitesse maximale en avant et en arrière. */
	maxSpeed: number;
	maxReverse: number;
	/** Accélération au démarrage, avant que la vitesse ne la réduise. */
	acceleration: number;
	braking: number;
	/** Vitesse (m/s) au régime maximal de chaque rapport. */
	gears: number[];
	/** Durée de coupure du couple au passage d'un rapport. */
	shiftTime: number;
	/** Demi-empattement, qui donne le rayon de braquage. */
	axle: number;
	/** Braquage maximal des roues, à l'arrêt. */
	lock: number;
	/** Accélération latérale tenue par les pneus sur l'asphalte. */
	cornering: number;
	/** Vitesse de réponse au volant. */
	response: number;
	/** Vitesse à laquelle les pneus reprennent leur prise. */
	grip: number;
	/** Angle tenu en dérapage, et vivacité pour s'y mettre. */
	driftAngle: number;
	driftEntry: number;
	/** Mouvements de caisse : amplitude, raideur et amortissement des ressorts. */
	body: { pitch: number; roll: number; stiffness: number; damping: number };
}

export const TUNING: Record<CarId, Tuning> = {
	/** Légère, agile et joueuse. */
	polo: {
		maxSpeed: 26.4,
		maxReverse: 6.9,
		acceleration: 5.9,
		braking: 11.5,
		gears: [8, 14.5, 21.5, 30],
		shiftTime: 0.24,
		axle: 1.24,
		lock: 0.62,
		cornering: 13.2,
		response: 9,
		grip: 7.5,
		driftAngle: 0.58,
		driftEntry: 4,
		body: { pitch: 0.0062, roll: 0.0058, stiffness: 62, damping: 7.4 },
	},
	/** Équilibrée, stable et polyvalente. */
	golf: {
		maxSpeed: 27.8,
		maxReverse: 6.9,
		acceleration: 6.5,
		braking: 12,
		gears: [8.5, 15, 22, 31],
		shiftTime: 0.18,
		axle: 1.31,
		lock: 0.6,
		cornering: 14,
		response: 8,
		grip: 9,
		driftAngle: 0.54,
		driftEntry: 3.3,
		body: { pitch: 0.0048, roll: 0.0044, stiffness: 78, damping: 9.6 },
	},
	/** Sportive, puissante et plus incisive. */
	leon: {
		maxSpeed: 29.2,
		maxReverse: 7.2,
		acceleration: 7.4,
		braking: 13,
		gears: [9, 15.5, 22.5, 32],
		shiftTime: 0.12,
		axle: 1.34,
		lock: 0.6,
		cornering: 15.4,
		response: 10.5,
		grip: 10,
		driftAngle: 0.61,
		driftEntry: 3.8,
		body: { pitch: 0.0034, roll: 0.003, stiffness: 104, damping: 12.5 },
	},
};

export interface Ground {
	/** Adhérence, 1 sur l'asphalte. */
	grip: number;
	/** Freinage permanent du sol, en m/s². */
	drag: number;
	/** Freinage qui croît avec la vitesse. */
	churn: number;
	/** Amplitude des secousses, en mètres. */
	rough: number;
}

export const GROUND: Record<Surface, Ground> = {
	asphalt: { grip: 1, drag: 0.35, churn: 0, rough: 0.0008 },
	cobble: { grip: 0.9, drag: 0.5, churn: 0.01, rough: 0.0055 },
	dirt: { grip: 0.7, drag: 0.7, churn: 0.035, rough: 0.006 },
	grass: { grip: 0.6, drag: 1, churn: 0.11, rough: 0.012 },
	sand: { grip: 0.45, drag: 1.5, churn: 0.2, rough: 0.008 },
};
