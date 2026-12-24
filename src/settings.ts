import { useSyncExternalStore } from "react";

// Préférences du visiteur et profil graphique en cours. Tout est gardé d'une
// visite à l'autre, sauf le profil choisi par l'adaptation automatique.

export type Level = "low" | "medium" | "high" | "ultra";
export type ViewId = "chase" | "close" | "hood" | "cabin" | "orbit";

export interface Settings {
	/** "auto" : le profil suit les performances mesurées. */
	quality: Level | "auto";
	shadows: boolean;
	post: boolean;
	/** Distance d'affichage, de 0,5 à 1. */
	distance: number;
	/** Sensibilité de direction, 1 par défaut. */
	steering: number;
	view: ViewId;
	/** Intensité des mouvements de caméra, de 0 à 1. */
	motion: number;
	minimap: boolean;
	gauge: boolean;
	volume: number;
	calm: boolean;
	/** Heure affichée ; "cycle" fait défiler la journée. */
	time: "golden" | "day" | "night" | "cycle";
	weather: "clear" | "changing" | "rain";
	/** Circulation, oiseaux et bateaux en mouvement. */
	life: boolean;
}

export interface Profile {
	name: string;
	/** Définition maximale de l'image, en pixels réels par pixel d'écran. */
	dpr: number;
	/** Côté de la carte d'ombre, 0 sans ombre. */
	shadow: number;
	bloom: boolean;
	occlusion: boolean;
	samples: number;
	/** Matières du sol : 0 une seule texture, 1 projetées, 2 détaillées de près. */
	fineness: 0 | 1 | 2;
	/** Part de la végétation affichée. */
	plants: number;
	distance: number;
	/** La carrosserie reflète le décor autour d'elle, pas seulement le paddock. */
	liveReflections: boolean;
}

export const PROFILES: Record<Level, Profile> = {
	low: {
		name: "Faible",
		dpr: 0.85,
		shadow: 0,
		bloom: false,
		occlusion: false,
		samples: 0,
		fineness: 0,
		plants: 0.4,
		distance: 0.6,
		liveReflections: false,
	},
	medium: {
		name: "Moyen",
		dpr: 1.25,
		shadow: 1024,
		bloom: false,
		occlusion: false,
		samples: 0,
		fineness: 1,
		plants: 0.7,
		distance: 0.85,
		liveReflections: false,
	},
	high: {
		name: "Élevé",
		dpr: 1.5,
		shadow: 2048,
		bloom: true,
		occlusion: false,
		samples: 4,
		fineness: 2,
		plants: 1,
		distance: 1,
		liveReflections: true,
	},
	ultra: {
		name: "Ultra",
		dpr: 2,
		shadow: 4096,
		bloom: true,
		occlusion: true,
		samples: 4,
		fineness: 2,
		plants: 1,
		distance: 1,
		liveReflections: true,
	},
};

export const LEVELS: Level[] = ["low", "medium", "high", "ultra"];

export const isTouch = window.matchMedia("(pointer: coarse)").matches;
const prefersCalm = window.matchMedia(
	"(prefers-reduced-motion: reduce)",
).matches;

export const defaultSettings = (): Settings => ({
	quality: "auto",
	shadows: true,
	post: true,
	distance: 1,
	steering: 1,
	view: "chase",
	motion: 1,
	minimap: true,
	gauge: true,
	volume: 0.7,
	calm: prefersCalm,
	time: "golden",
	weather: "clear",
	life: true,
});

const STORAGE_KEY = "reglages";

function load(): Settings {
	const settings = defaultSettings();
	try {
		const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
		// On ne reprend que ce qui existe encore, avec le bon type.
		for (const key of Object.keys(settings) as (keyof Settings)[])
			if (typeof saved[key] === typeof settings[key])
				Object.assign(settings, { [key]: saved[key] });
		if (settings.quality !== "auto" && !(settings.quality in PROFILES))
			settings.quality = "auto";
		if (!["golden", "day", "night", "cycle"].includes(settings.time))
			settings.time = "golden";
		if (!["clear", "changing", "rain"].includes(settings.weather))
			settings.weather = "clear";
	} catch {
		// Stockage bloqué ou illisible : réglages de départ.
	}
	return settings;
}

function createStore<T>(initial: T, onChange?: (value: T) => void) {
	let value = initial;
	const listeners = new Set<() => void>();
	return {
		get: () => value,
		set(next: T) {
			if (Object.is(next, value)) return;
			value = next;
			onChange?.(value);
			for (const listener of listeners) listener();
		},
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	};
}

export const settings = createStore(load(), (value) => {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
	} catch {
		// Les réglages valent pour la visite en cours.
	}
});
export const updateSettings = (change: Partial<Settings>) =>
	settings.set({ ...settings.get(), ...change });
export const useSettings = () =>
	useSyncExternalStore(settings.subscribe, settings.get);

/** Profil trouvé par l'adaptation automatique. */
export const autoLevel = createStore<Level>(isTouch ? "medium" : "high");

export function useGraphics() {
	const { quality, shadows, post, distance } = useSettings();
	const auto = useSyncExternalStore(autoLevel.subscribe, autoLevel.get);
	const level = quality === "auto" ? auto : quality;
	const profile = PROFILES[level];
	return {
		level,
		...profile,
		shadow: shadows ? profile.shadow : 0,
		bloom: post && profile.bloom,
		occlusion: post && profile.occlusion,
		distance: profile.distance * distance,
	};
}
