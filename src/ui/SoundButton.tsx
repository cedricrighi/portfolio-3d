import { type RefObject, useEffect, useRef, useState } from "react";
import type { Group } from "three";
import type { CarId } from "../car/cars";
import type { CarDynamics } from "../car/handling";
import { readInput } from "../input";
import {
	createCarSound,
	startTransmission,
	stepTransmission,
} from "../sound/engine";
import { isPaved } from "../world/layout";
import Icon from "./Icon";

const TICK = 1 / 30;

/** Son coupé à chaque visite : les navigateurs exigent un clic pour l'activer. */
export default function SoundButton({
	car,
	dynamics,
	carId,
	quiet,
}: {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	carId: CarId;
	quiet: boolean;
}) {
	const [context, setContext] = useState<AudioContext | null>(null);
	const settings = useRef({ carId, quiet });
	settings.current = { carId, quiet };

	useEffect(() => {
		if (!context) return;
		const sound = createCarSound(context);
		const box = startTransmission();
		const timer = setInterval(() => {
			// iOS interrompt le son après un appel ou un changement d'app.
			if (context.state !== "running") return;
			const { forward, lateral } = dynamics.current;
			const place = car.current?.parent?.position;
			const drive = {
				speed: forward,
				throttle: readInput().throttle,
				slide: Math.abs(lateral),
				paved: place ? isPaved(place.x, place.z) : true,
				car: settings.current.carId,
				quiet: settings.current.quiet,
			};
			stepTransmission(box, drive, TICK);
			sound.update(drive, box, context.currentTime);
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
	}, [context, car, dynamics]);

	return (
		<button
			type="button"
			className="button sound"
			aria-label="Son"
			aria-pressed={context !== null}
			title={context ? "Couper le son" : "Activer le son"}
			onClick={() => setContext(context ? null : new AudioContext())}
		>
			<Icon name={context ? "sound" : "muted"} />
		</button>
	);
}
