import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

/** Sous 45 images par seconde, on baisse la définition de l'image. */
const SLOW = 1 / 45;
const STEP = 0.8;
const LOWEST = 0.7;
/** Le chargement et la compilation des matériaux ne comptent pas. */
const WARM_UP = 4;
const WINDOW = 1.5;

/** Préfère une image un peu moins nette à une conduite saccadée. */
export default function SteadyFrames({
	onSlow,
}: { onSlow: (dpr: number) => void }) {
	const measure = useRef({ warmUp: WARM_UP, time: 0, frames: 0 });

	useFrame(({ viewport }, delta) => {
		const m = measure.current;
		// Onglet en arrière-plan ou chargement ponctuel.
		if (delta > 0.4) return;
		if (m.warmUp > 0) {
			m.warmUp -= delta;
			return;
		}
		m.time += delta;
		m.frames += 1;
		if (m.time < WINDOW) return;
		if (m.time / m.frames > SLOW && viewport.dpr > LOWEST)
			onSlow(Math.max(LOWEST, viewport.dpr * STEP));
		m.time = 0;
		m.frames = 0;
	});

	return null;
}
