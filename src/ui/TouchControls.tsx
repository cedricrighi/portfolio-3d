import { type PointerEvent, useEffect, useRef } from "react";
import { touch } from "../input";

const REACH = 48;

/** Joystick à gauche (accélérer, reculer, tourner), dérapage à droite. */
export default function TouchControls() {
	const knob = useRef<HTMLDivElement>(null);
	const active = useRef<number | null>(null);

	const release = () => {
		active.current = null;
		touch.steer = 0;
		touch.throttle = 0;
		if (knob.current) knob.current.style.transform = "";
	};

	useEffect(
		() => () => {
			touch.steer = 0;
			touch.throttle = 0;
			touch.drift = false;
		},
		[],
	);

	const move = (event: PointerEvent<HTMLDivElement>) => {
		if (active.current !== event.pointerId) return;
		const box = event.currentTarget.getBoundingClientRect();
		let x = event.clientX - (box.left + box.width / 2);
		let y = event.clientY - (box.top + box.height / 2);
		const length = Math.hypot(x, y);
		if (length > REACH) {
			x *= REACH / length;
			y *= REACH / length;
		}
		if (knob.current)
			knob.current.style.transform = `translate(${x}px, ${y}px)`;
		const steer = x / REACH;
		const throttle = -y / REACH;
		touch.steer = Math.sign(steer) * Math.max(0, Math.abs(steer) - 0.12) * 1.14;
		// Plein gaz dès la moitié de la course, pour tourner sans ralentir.
		touch.throttle =
			Math.abs(throttle) < 0.18 ? 0 : Math.max(-1, Math.min(1, throttle * 2));
	};

	const setDrift = (value: boolean) => () => {
		touch.drift = value;
	};

	return (
		<div className="touch">
			<div
				className="stick"
				onPointerDown={(event) => {
					if (active.current !== null) return;
					active.current = event.pointerId;
					event.currentTarget.setPointerCapture(event.pointerId);
					move(event);
				}}
				onPointerMove={move}
				onPointerUp={(event) => {
					if (event.pointerId === active.current) release();
				}}
				onPointerCancel={release}
			>
				<div className="knob" ref={knob} />
			</div>
			<button
				type="button"
				className="drift"
				onPointerDown={(event) => {
					event.currentTarget.setPointerCapture(event.pointerId);
					touch.drift = true;
				}}
				onPointerUp={setDrift(false)}
				onPointerCancel={setDrift(false)}
				onContextMenu={(event) => event.preventDefault()}
			>
				Déraper
			</button>
		</div>
	);
}
