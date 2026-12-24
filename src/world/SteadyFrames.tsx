import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { LEVELS, autoLevel, settings } from "../settings";

/** Le chargement et la compilation des matériaux ne comptent pas. */
const WARM_UP = 4;
/** Durée d'une mesure, en secondes. */
const WINDOW = 2;
/** Sous ce débit on descend d'un profil ; au-dessus de l'autre, on remonte. */
const TOO_SLOW = 42;
const COMFORTABLE = 57;
/** Mesures confortables d'affilée avant d'essayer le profil supérieur. */
const PATIENCE = 4;

/**
 * Ajuste le profil graphique au débit mesuré. Les deux seuils sont éloignés, et
 * un profil déjà jugé trop lourd n'est plus réessayé : la qualité ne fait pas
 * le yoyo.
 */
export default function SteadyFrames() {
	const measure = useRef({
		warmUp: WARM_UP,
		time: 0,
		frames: 0,
		calm: 0,
		ceiling: LEVELS.length - 1,
	});

	useFrame((_, delta) => {
		const m = measure.current;
		// Onglet en arrière-plan ou chargement ponctuel.
		if (delta > 0.4 || settings.get().quality !== "auto") return;
		if (m.warmUp > 0) {
			m.warmUp -= delta;
			return;
		}
		m.time += delta;
		m.frames += 1;
		if (m.time < WINDOW) return;
		const rate = m.frames / m.time;
		m.time = 0;
		m.frames = 0;
		const level = LEVELS.indexOf(autoLevel.get());
		const change = (next: number) => {
			autoLevel.set(LEVELS[next]);
			m.calm = 0;
			// Le temps que les matériaux du nouveau profil soient prêts.
			m.warmUp = 2;
		};
		if (rate < TOO_SLOW && level > 0) {
			m.ceiling = level - 1;
			change(level - 1);
			return;
		}
		m.calm = rate > COMFORTABLE ? m.calm + 1 : 0;
		if (m.calm >= PATIENCE && level < m.ceiling) change(level + 1);
	});

	return null;
}
