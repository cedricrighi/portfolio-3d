import { LIGHTHOUSE, VILLAGE, coastRadius } from "./world/layout";

// Les cinq objets cachés sur l'île : textes, cachettes et mémoire.

export type SecretId = "balle" | "parfum" | "turbo" | "manette" | "mini-polo";

export interface Secret {
	id: SecretId;
	name: string;
	/** Affiché tant que l'objet n'est pas trouvé. */
	clue: string;
	/** Affiché une fois l'objet trouvé. */
	story: string;
	x: number;
	z: number;
}

/** À côté d'une serviette, sur la plage du sud-ouest. */
const BEACH_ANGLE = 2.3;
const beach = coastRadius(BEACH_ANGLE) - 4.5;

export const SECRETS: Secret[] = [
	{
		id: "balle",
		name: "Balle de tennis",
		clue: "Une balle est sortie du court, et personne n'est allé la chercher.",
		story: "Elle est partie loin. Je joue au tennis, je ne vise pas toujours.",
		x: 87,
		z: 50,
	},
	{
		id: "parfum",
		name: "Flacon de parfum",
		clue: "Ça sent bon au milieu des maisons.",
		story: "Après les voitures, il y a les parfums.",
		x: VILLAGE.x + 0.6,
		z: VILLAGE.z - 14.8,
	},
	{
		id: "turbo",
		name: "Turbo",
		clue: "Au garage, les pièces se rangent côté mer.",
		story: "Démonté, nettoyé, puis oublié derrière le garage.",
		x: -88,
		z: 26,
	},
	{
		id: "manette",
		name: "Manette",
		clue: "Quelqu'un a préféré jouer sous son parasol plutôt que se baigner.",
		story: "Pause bien méritée. Le sable dans les sticks, par contre.",
		x: Math.cos(BEACH_ANGLE) * beach + 3,
		z: Math.sin(BEACH_ANGLE) * beach + 0.4,
	},
	{
		id: "mini-polo",
		name: "Mini Polo",
		clue: "Le gardien du phare a une petite sœur à votre voiture, bien cachée.",
		story: "La même que la grande, en format étagère.",
		x: LIGHTHOUSE.x,
		z: LIGHTHOUSE.z - 7.5,
	},
];

const STORAGE_KEY = "secrets";

export function loadSecrets(): SecretId[] {
	try {
		const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
		return SECRETS.map(({ id }) => id).filter((id) => saved.includes(id));
	} catch {
		return [];
	}
}

export function saveSecrets(found: SecretId[]) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(found));
	} catch {
		// Le compteur reste juste pour la visite en cours.
	}
}
