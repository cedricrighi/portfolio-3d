import { type RefObject, useEffect, useRef, useState } from "react";
import type { CarId } from "../car/cars";
import type { CarDynamics } from "../car/handling";
import { settings } from "../settings";
import { createCarSound } from "../sound/engine";
import Icon from "./Icon";

const TICK = 1 / 30;

/** Son coupé à chaque visite : les navigateurs exigent un clic pour l'activer. */
export default function SoundButton({
	dynamics,
	carId,
	quiet,
}: {
	dynamics: RefObject<CarDynamics>;
	carId: CarId;
	quiet: boolean;
}) {
	const [context, setContext] = useState<AudioContext | null>(null);
	const current = useRef({ carId, quiet });
	current.current = { carId, quiet };

	useEffect(() => {
		if (!context) return;
		const sound = createCarSound(context);
		const timer = setInterval(() => {
			// iOS interrompt le son après un appel ou un changement d'app.
			if (context.state !== "running") return;
			const state = dynamics.current;
			sound.update(
				{
					speed: state.forward,
					throttle: state.throttle,
					rpm: state.rpm,
					shifting: state.shift > 0,
					gear: state.gear,
					slide: state.airborne ? 0 : Math.abs(state.lateral),
					paved: state.surface === "asphalt" || state.surface === "cobble",
					car: current.current.carId,
					volume: settings.get().volume,
					quiet: current.current.quiet,
				},
				context.currentTime,
			);
		}, TICK * 1000);

		const wake = () => {
			if (document.hidden) context.suspend();
			else context.resume().catch(() => {});
		};
		document.addEventListener("visibilitychange", wake);
		window.addEventListener("pointerdown", wake);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", wake);
			window.removeEventListener("pointerdown", wake);
			context.close();
		};
	}, [context, dynamics]);

	return (
		<button
			type="button"
			className="button square"
			aria-label="Son"
			aria-pressed={context !== null}
			title={context ? "Couper le son" : "Activer le son"}
			onClick={() => setContext(context ? null : new AudioContext())}
		>
			<Icon name={context ? "sound" : "muted"} />
		</button>
	);
}
