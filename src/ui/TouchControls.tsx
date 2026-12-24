import { type PointerEvent, useEffect, useRef } from "react";
import { touch } from "../input";
import Icon from "./Icon";

/** Course du volant, en pixels de chaque côté du centre. */
const REACH = 62;
/** Zone morte au centre, en part de la course. */
const DEAD = 0.06;

/** Une pédale ou un bouton qui agit tant que le doigt est posé. */
function Hold({
	className,
	label,
	onChange,
	children,
}: {
	className: string;
	label: string;
	onChange: (held: boolean) => void;
	children: React.ReactNode;
}) {
	const set = (held: boolean) => (event: PointerEvent<HTMLButtonElement>) => {
		if (held) event.currentTarget.setPointerCapture(event.pointerId);
		event.currentTarget.toggleAttribute("data-held", held);
		onChange(held);
	};
	return (
		<button
			type="button"
			className={className}
			aria-label={label}
			onPointerDown={set(true)}
			onPointerUp={set(false)}
			onPointerCancel={set(false)}
			onContextMenu={(event) => event.preventDefault()}
		>
			{children}
		</button>
	);
}

/** Pouce gauche : direction. Pouce droit : gaz, frein, dérapage, caméra. */
export default function TouchControls({
	onView,
	help,
}: {
	onView: () => void;
	/** Nomme chaque commande, le temps de la découvrir. */
	help: boolean;
}) {
	const wheel = useRef<HTMLDivElement>(null);
	const finger = useRef<{ id: number; from: number } | null>(null);
	const pedals = useRef({ gas: false, brake: false });

	const press = (pedal: "gas" | "brake") => (held: boolean) => {
		pedals.current[pedal] = held;
		const { gas, brake } = pedals.current;
		// Les deux à la fois : le frein gagne, comme sur la route.
		touch.throttle = brake ? -1 : gas ? 1 : 0;
	};
	const turn = (share: number) => {
		const amount = Math.max(0, Math.abs(share) - DEAD) / (1 - DEAD);
		// Précis autour du centre, franc en bout de course.
		touch.steer = Math.sign(share) * amount ** 1.45;
		wheel.current?.style.setProperty("--turn", String(share));
	};
	const release = (event: PointerEvent) => {
		if (finger.current?.id !== event.pointerId) return;
		finger.current = null;
		wheel.current?.removeAttribute("data-held");
		turn(0);
	};

	useEffect(
		() => () => {
			touch.steer = 0;
			touch.throttle = 0;
			touch.drift = false;
		},
		[],
	);

	return (
		<div className="touch" data-help={help || undefined}>
			<div
				className="wheel"
				ref={wheel}
				onPointerDown={(event) => {
					if (finger.current) return;
					// Le centre est là où le pouce se pose : pas besoin de viser.
					finger.current = { id: event.pointerId, from: event.clientX };
					event.currentTarget.setPointerCapture(event.pointerId);
					event.currentTarget.setAttribute("data-held", "");
				}}
				onPointerMove={(event) => {
					if (finger.current?.id !== event.pointerId) return;
					const shift = (event.clientX - finger.current.from) / REACH;
					turn(Math.max(-1, Math.min(1, shift)));
				}}
				onPointerUp={release}
				onPointerCancel={release}
			>
				<span className="wheel-knob" />
				<small>Glisser pour tourner</small>
			</div>
			<div className="pedals">
				<button
					type="button"
					className="round"
					onClick={onView}
					aria-label="Changer de vue"
				>
					<Icon name="camera" />
					<small>Vue</small>
				</button>
				<Hold
					className="round"
					label="Déraper"
					onChange={(held) => {
						touch.drift = held;
					}}
				>
					<Icon name="drift" />
					<small>Glisse</small>
				</Hold>
				<Hold className="pedal brake" label="Freiner" onChange={press("brake")}>
					<i />
					<small>Frein, recul</small>
				</Hold>
				<Hold className="pedal gas" label="Accélérer" onChange={press("gas")}>
					<i />
					<small>Gaz</small>
				</Hold>
			</div>
		</div>
	);
}
