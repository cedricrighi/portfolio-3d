import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { LEVELS, autoLevel, isTouch, settings } from "../settings";
import { createGovernor } from "./governor";

/** Le chargement et la compilation des matériaux ne comptent pas. */
const WARM_UP = 4;
/** Durée d'une mesure, en secondes. */
const WINDOW = 2;
/**
 * Au doigt, l'automatique s'arrête à Élevé : Ultra tient sur un téléphone récent,
 * mais sans marge pour la chaleur. On peut toujours le choisir à la main.
 */
const HIGHEST = LEVELS.indexOf(isTouch ? "high" : "ultra");

/** Mesure le débit et ajuste le profil graphique quand il est en automatique. */
export default function SteadyFrames() {
	const measure = useRef({ warmUp: WARM_UP, time: 0, frames: 0 });
	const governor = useRef(createGovernor(HIGHEST));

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
		const next = governor.current(rate, level);
		if (next === level) return;
		autoLevel.set(LEVELS[next]);
		// Le temps que les matériaux du nouveau profil soient prêts.
		m.warmUp = 2;
	});

	return null;
}
