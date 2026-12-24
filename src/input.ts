// Clavier et tactile écrivent ici ; la voiture lit à chaque pas de physique.
// Les codes désignent la position des touches : KeyW = Z sur un clavier AZERTY.

const keys = new Set<string>();
export const touch = { steer: 0, throttle: 0, drift: false };

// Quand une fiche est ouverte, les touches servent à la lire, pas à rouler.
let paused = false;
export function pauseInput(value: boolean) {
	paused = value;
	keys.clear();
}

const DRIVING_KEYS = new Set([
	"ArrowUp",
	"ArrowDown",
	"ArrowLeft",
	"ArrowRight",
	"KeyW",
	"KeyA",
	"KeyS",
	"KeyD",
	"Space",
]);

const held = (...codes: string[]) =>
	codes.some((code) => keys.has(code)) ? 1 : 0;

export interface CarInput {
	throttle: number;
	steer: number;
	drift: boolean;
}

const clamp = (value: number) => Math.min(1, Math.max(-1, value));

export function readInput(): CarInput {
	if (paused) return { throttle: 0, steer: 0, drift: false };
	return {
		throttle: clamp(
			held("ArrowUp", "KeyW") - held("ArrowDown", "KeyS") + touch.throttle,
		),
		steer: clamp(
			held("ArrowRight", "KeyD") - held("ArrowLeft", "KeyA") + touch.steer,
		),
		drift: held("Space") === 1 || touch.drift,
	};
}

/** Raccourcis : la position des touches, comme pour la conduite. */
export type Shortcut = "reset" | "camera" | "map" | "help" | "bare";
const SHORTCUTS: Record<string, Shortcut> = {
	KeyR: "reset",
	KeyC: "camera",
	// M est à droite du L sur un clavier AZERTY, d'où la lecture de la lettre.
	m: "map",
	h: "bare",
	"?": "help",
};

export function listenToKeyboard(onShortcut: (name: Shortcut) => void) {
	const down = (event: KeyboardEvent) => {
		if (paused || event.ctrlKey || event.metaKey || event.altKey) return;
		// Un bouton qui a le focus garde sa barre d'espace.
		if (event.code === "Space" && event.target instanceof HTMLButtonElement)
			return;
		const shortcut =
			SHORTCUTS[event.code] ?? SHORTCUTS[event.key.toLowerCase()];
		if (shortcut && !event.repeat) onShortcut(shortcut);
		if (!DRIVING_KEYS.has(event.code)) return;
		event.preventDefault();
		// Dès qu'on roule, le dernier bouton cliqué lâche le focus : sinon Espace
		// le rouvrirait au lieu de faire déraper.
		if (document.activeElement instanceof HTMLElement)
			document.activeElement.blur();
		keys.add(event.code);
	};
	const up = (event: KeyboardEvent) => keys.delete(event.code);
	const clear = () => keys.clear();

	window.addEventListener("keydown", down);
	window.addEventListener("keyup", up);
	window.addEventListener("blur", clear);
	return () => {
		window.removeEventListener("keydown", down);
		window.removeEventListener("keyup", up);
		window.removeEventListener("blur", clear);
		clear();
	};
}
