import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { LEVELS, autoLevel, isTouch, settings } from "../settings";

/** Le chargement et la compilation des matériaux ne comptent pas. */
const WARM_UP = 4;
/** Durée d'une mesure, en secondes. */
const WINDOW = 2;
/** Sous cette part de la cadence visée on descend d'un profil… */
const TOO_SLOW = 0.7;
/** …et au-dessus de celle-ci, on remonte. */
const COMFORTABLE = 0.95;
/** Cadence visée, tant que rien n'indique que l'écran est bridé. */
const TARGET = 60;
/** Gain minimal attendu en baissant d'un profil. */
const WORTH = 1.12;
/**
 * Au doigt, l'automatique s'arrête à Élevé : Ultra tient sur un téléphone récent,
 * mais sans marge pour la chaleur. On peut toujours le choisir à la main.
 */
const HIGHEST = LEVELS.indexOf(isTouch ? "high" : "ultra");
/** Mesures confortables d'affilée avant d'essayer le profil supérieur. */
const PATIENCE = 4;

/**
 * Un Mac en économie d'énergie bride Chrome à 30 images par seconde : baisser la
 * qualité n'y change rien. Si une baisse ne rapporte rien, on la reprend et la
 * cadence constatée devient la cible.
 *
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
		ceiling: HIGHEST,
		target: TARGET,
		/** Débit avant la dernière baisse, le temps de juger si elle a servi. */
		before: 0,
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
		if (m.before) {
			const useless = rate < m.before * WORTH;
			m.before = 0;
			if (useless) {
				m.target = rate;
				m.ceiling = HIGHEST;
				change(level + 1);
				return;
			}
		}
		// Le bridage est levé : retour à la cadence normale.
		if (rate > m.target * 1.15) m.target = TARGET;
		if (rate < m.target * TOO_SLOW && level > 0) {
			m.before = rate;
			m.ceiling = level - 1;
			change(level - 1);
			return;
		}
		m.calm = rate > m.target * COMFORTABLE ? m.calm + 1 : 0;
		if (m.calm >= PATIENCE && level < m.ceiling) change(level + 1);
	});

	return null;
}
