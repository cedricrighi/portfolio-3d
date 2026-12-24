import { type RefObject, useEffect, useRef } from "react";
import type { CarDynamics } from "../car/handling";

export default function Speed({
	dynamics,
}: { dynamics: RefObject<CarDynamics> }) {
	const label = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const timer = setInterval(() => {
			const { forward, lateral } = dynamics.current;
			if (label.current)
				label.current.textContent = String(
					Math.round(Math.hypot(forward, lateral) * 3.6),
				);
		}, 100);
		return () => clearInterval(timer);
	}, [dynamics]);

	return (
		<p className="speed" aria-hidden="true">
			<span ref={label}>0</span> km/h
		</p>
	);
}
