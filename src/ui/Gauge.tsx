import { type RefObject, useEffect, useRef } from "react";
import { type CarDynamics, REDLINE, isSliding } from "../car/handling";

/** Fin d'échelle du compte-tours. */
const TOP = 7000;
/** L'arc fait trois quarts de tour, ouvert vers le bas. */
const SWEEP = 270;
const RADIUS = 84;
const TICKS = Array.from({ length: 15 }, (_, i) => i * 500);

const angleOf = (rpm: number) =>
	((-SWEEP / 2 + (rpm / TOP) * SWEEP - 90) * Math.PI) / 180;
const at = (rpm: number, radius: number) =>
	`${(100 + Math.cos(angleOf(rpm)) * radius).toFixed(2)} ${(100 + Math.sin(angleOf(rpm)) * radius).toFixed(2)}`;
const arc = (from: number, to: number, radius: number) =>
	`M${at(from, radius)}A${radius} ${radius} 0 ${((to - from) / TOP) * SWEEP > 180 ? 1 : 0} 1 ${at(to, radius)}`;

/** Combiné numérique : compte-tours en arc, vitesse, rapport et glisse. */
export default function Gauge({
	dynamics,
}: { dynamics: RefObject<CarDynamics> }) {
	const root = useRef<HTMLDivElement>(null);
	const speed = useRef<HTMLSpanElement>(null);
	const gear = useRef<HTMLSpanElement>(null);
	const revs = useRef<SVGPathElement>(null);
	const needle = useRef<SVGGElement>(null);

	// Écrit directement dans la page : React n'a rien à recalculer 60 fois par seconde.
	useEffect(() => {
		let frame = 0;
		let shown = 0;
		const last = { speed: "", gear: "", state: "" };
		const draw = () => {
			frame = requestAnimationFrame(draw);
			const state = dynamics.current;
			shown += (Math.min(state.rpm, TOP) - shown) * 0.35;
			const share = shown / TOP;
			revs.current?.style.setProperty(
				"stroke-dashoffset",
				(1 - share).toFixed(4),
			);
			needle.current?.setAttribute(
				"transform",
				`rotate(${(share * SWEEP).toFixed(2)} 100 100)`,
			);
			const velocity = Math.hypot(state.forward, state.lateral) * 3.6;
			const text = String(Math.round(velocity));
			if (text !== last.speed && speed.current) {
				last.speed = text;
				speed.current.textContent = text;
			}
			const stopped = velocity < 0.8 && Math.abs(state.throttle) < 0.05;
			const ratio = state.gear === 0 ? "R" : stopped ? "N" : String(state.gear);
			if (ratio !== last.gear && gear.current) {
				last.gear = ratio;
				gear.current.textContent = ratio;
			}
			const mode = `${isSliding(state) ? "slide " : ""}${state.gear === 0 ? "back " : ""}${shown > REDLINE - 350 ? "red" : ""}`;
			if (mode !== last.state && root.current) {
				last.state = mode;
				root.current.dataset.state = mode;
			}
		};
		draw();
		return () => cancelAnimationFrame(frame);
	}, [dynamics]);

	return (
		<div className="gauge" ref={root} aria-hidden="true">
			<svg viewBox="0 0 200 200" fill="none">
				<title>Compte-tours</title>
				<path className="gauge-track" d={arc(0, TOP, RADIUS)} />
				<path className="gauge-red" d={arc(REDLINE, TOP, RADIUS)} />
				<path
					ref={revs}
					className="gauge-revs"
					d={arc(0, TOP, RADIUS)}
					pathLength={1}
				/>
				{TICKS.map((rpm) => (
					<path
						key={rpm}
						className={rpm % 1000 ? "gauge-tick" : "gauge-tick gauge-major"}
						d={`M${at(rpm, 76)}L${at(rpm, rpm % 1000 ? 73 : 70)}`}
					/>
				))}
				{TICKS.filter((rpm) => rpm % 1000 === 0).map((rpm) => {
					const [x, y] = at(rpm, 61).split(" ");
					return (
						<text key={rpm} x={x} y={y}>
							{rpm / 1000}
						</text>
					);
				})}
				<g ref={needle}>
					<path className="gauge-needle" d={`M${at(0, 90)}L${at(0, 70)}`} />
				</g>
			</svg>
			<p className="gauge-speed">
				<span ref={speed}>0</span>
				<small>km/h</small>
			</p>
			<p className="gauge-gear">
				<span ref={gear}>N</span>
			</p>
			<svg className="gauge-slide" viewBox="0 0 24 24" fill="none">
				<title>Dérapage</title>
				<path d="M7 5h10l1.5 6v6h-13v-6zM7.5 20c0 1 1.5 1 1.5 2M15 20c0 1 1.5 1 1.5 2" />
			</svg>
		</div>
	);
}
