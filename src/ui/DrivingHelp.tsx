import { type RefObject, useEffect, useRef, useState } from "react";
import type { CarDynamics } from "../car/handling";
import { readInput } from "../input";
import { isTouch, settings } from "../settings";

const STORAGE_KEY = "aide-vue";

export function hasSeenHelp() {
	try {
		return localStorage.getItem(STORAGE_KEY) !== null;
	} catch {
		return false;
	}
}
function rememberHelp() {
	try {
		localStorage.setItem(STORAGE_KEY, "1");
	} catch {
		// L'aide reviendra à la prochaine visite, rien de grave.
	}
}

type Step = "go" | "brake" | "steer" | "drift" | "view";
const STEPS: { id: Step; keys: string[][]; label: string; touch: string }[] = [
	{
		id: "go",
		keys: [["Z", "↑"]],
		label: "Accélérer",
		touch: "Pédale de droite pour accélérer",
	},
	{
		id: "steer",
		keys: [
			["Q", "←"],
			["D", "→"],
		],
		label: "Tourner",
		touch: "Glissez le pouce gauche pour tourner",
	},
	{
		id: "brake",
		keys: [["S", "↓"]],
		label: "Freiner, puis reculer",
		touch: "Pédale de gauche pour freiner, puis reculer",
	},
	{
		id: "drift",
		keys: [["Espace"]],
		label: "Déraper en virage",
		touch: "Bouton de glisse pour déraper en virage",
	},
	{
		id: "view",
		keys: [["C"]],
		label: "Changer de vue",
		touch: "Appareil photo pour changer de vue",
	},
];
/** Les gestes à avoir faits pour que l'aide s'efface. */
const NEEDED: Step[] = ["go", "steer", "brake", "drift"];

/** Les commandes : chaque ligne s'éteint une fois le geste fait. */
export default function DrivingHelp({
	dynamics,
	onDone,
}: { dynamics: RefObject<CarDynamics>; onDone: () => void }) {
	const [done, setDone] = useState<Step[]>([]);
	const finish = useRef(onDone);
	finish.current = onDone;

	useEffect(() => {
		const known = new Set<Step>();
		const firstView = settings.get().view;
		let driven = 0;
		let leaving = 0;
		const timer = setInterval(() => {
			const { throttle, steer, drift } = readInput();
			const { forward } = dynamics.current;
			const before = known.size;
			if (throttle > 0.3 && forward > 3) known.add("go");
			if (Math.abs(steer) > 0.3 && Math.abs(forward) > 2) known.add("steer");
			if (throttle < -0.3) known.add("brake");
			if (drift && forward > 4) known.add("drift");
			if (settings.get().view !== firstView) known.add("view");
			if (known.size !== before) setDone([...known]);
			if (Math.abs(forward) > 3) driven += 0.15;
			// Terminé, ou assez roulé pour avoir compris.
			if (NEEDED.every((step) => known.has(step)) || driven > 40)
				leaving += 0.15;
			if (leaving > 1.6) {
				rememberHelp();
				finish.current();
			}
		}, 150);
		return () => clearInterval(timer);
	}, [dynamics]);

	return (
		<section className="help" aria-label="Commandes">
			<ul>
				{STEPS.map(({ id, keys, label, touch }) => (
					<li key={id} data-done={done.includes(id) || undefined}>
						{isTouch ? (
							touch
						) : (
							<>
								<span className="keys">
									{keys.map((group) => (
										<kbd key={group[0]}>{group.join(" ")}</kbd>
									))}
								</span>
								{label}
							</>
						)}
					</li>
				))}
			</ul>
			<button
				type="button"
				onClick={() => {
					rememberHelp();
					onDone();
				}}
			>
				Compris
			</button>
		</section>
	);
}
