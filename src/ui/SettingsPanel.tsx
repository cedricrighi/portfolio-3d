import type { ReactNode } from "react";
import { VIEWS } from "../car/ChaseCamera";
import {
	LEVELS,
	PROFILES,
	type Settings,
	defaultSettings,
	settings,
	updateSettings,
	useGraphics,
	useSettings,
} from "../settings";

type Keys<T> = {
	[K in keyof Settings]: Settings[K] extends T ? K : never;
}[keyof Settings];

function Toggle({ name, label }: { name: Keys<boolean>; label: string }) {
	const value = useSettings()[name];
	return (
		<label className="toggle">
			<span>{label}</span>
			<input
				type="checkbox"
				role="switch"
				aria-checked={value}
				checked={value}
				onChange={(event) => updateSettings({ [name]: event.target.checked })}
			/>
		</label>
	);
}

function Slider({
	name,
	label,
	min = 0,
	max = 1,
}: { name: Keys<number>; label: string; min?: number; max?: number }) {
	const value = useSettings()[name];
	return (
		<label className="slider">
			<span>{label}</span>
			<small>{Math.round(value * 100)} %</small>
			<input
				type="range"
				min={min}
				max={max}
				step={0.05}
				value={value}
				style={{ "--share": (value - min) / (max - min) } as object}
				onChange={(event) =>
					updateSettings({ [name]: Number(event.target.value) })
				}
			/>
		</label>
	);
}

function Segments<K extends "quality" | "view" | "time" | "weather">({
	name,
	label,
	options,
	note,
}: {
	name: K;
	label: string;
	options: { value: Settings[K]; label: string }[];
	note?: ReactNode;
}) {
	const value = useSettings()[name];
	return (
		<fieldset className="choice">
			<legend>{label}</legend>
			<div>
				{options.map((option) => (
					<label key={option.value} className="option">
						<input
							type="radio"
							name={name}
							checked={option.value === value}
							onChange={() => updateSettings({ [name]: option.value })}
						/>
						<span>{option.label}</span>
					</label>
				))}
			</div>
			{note && <p className="note">{note}</p>}
		</fieldset>
	);
}

export default function SettingsPanel({
	onHelp,
	onBare,
	onLeave,
}: { onHelp: () => void; onBare: () => void; onLeave: () => void }) {
	const { quality } = useSettings();
	const { level } = useGraphics();
	return (
		<div className="settings">
			<h2 id="settings-title">Réglages</h2>

			<h3>Image</h3>
			<Segments
				name="quality"
				label="Qualité graphique"
				options={[
					{ value: "auto", label: "Auto" },
					...LEVELS.map((id) => ({ value: id, label: PROFILES[id].name })),
				]}
				note={
					quality === "auto" &&
					`Ajustée à la fluidité mesurée. En ce moment : ${PROFILES[level].name.toLowerCase()}.`
				}
			/>
			<Toggle name="shadows" label="Ombres" />
			<Toggle name="post" label="Post-traitement" />
			<Slider name="distance" label="Distance d'affichage" min={0.5} />

			<h3>Ambiance</h3>
			<Segments
				name="time"
				label="Heure"
				options={[
					{ value: "golden", label: "Fin de journée" },
					{ value: "day", label: "Midi" },
					{ value: "night", label: "Nuit" },
					{ value: "cycle", label: "Le temps passe" },
				]}
			/>
			<Segments
				name="weather"
				label="Météo"
				options={[
					{ value: "clear", label: "Beau temps" },
					{ value: "changing", label: "Changeante" },
					{ value: "rain", label: "Pluie" },
				]}
			/>
			<Toggle name="life" label="Circulation, oiseaux, bateaux" />

			<h3>Conduite et caméra</h3>
			<Slider
				name="steering"
				label="Sensibilité de direction"
				min={0.5}
				max={1.5}
			/>
			<Segments
				name="view"
				label="Caméra"
				options={VIEWS.map(({ id, name }) => ({ value: id, label: name }))}
			/>
			<Slider name="motion" label="Mouvements de caméra" />

			<h3>Affichage et son</h3>
			<Toggle name="minimap" label="Mini-carte" />
			<Toggle name="gauge" label="Compteur" />
			<Toggle name="calm" label="Réduire les animations" />
			<Slider name="volume" label="Volume" />

			<div className="settings-actions">
				<button type="button" onClick={onHelp}>
					Revoir les commandes
				</button>
				<button type="button" onClick={onBare}>
					Masquer l'interface
				</button>
				<button type="button" onClick={() => settings.set(defaultSettings())}>
					Rétablir les réglages
				</button>
				<button type="button" onClick={onLeave}>
					Voir le site sans 3D
				</button>
			</div>
		</div>
	);
}
