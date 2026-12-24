import type { ReactNode } from "react";
import {
	CARS,
	COLORS,
	type CarId,
	GOLD,
	type Garage,
	LIGHTS,
	type LightsId,
	type Look,
	RIMS,
} from "../car/cars";

interface ChoiceProps<T extends string> {
	legend: string;
	name: string;
	options: { value: T; label: string; swatch?: string }[];
	value: T;
	onChange: (value: T) => void;
	children?: ReactNode;
}

/** Un choix parmi plusieurs : boutons radio, ou pastilles pour les couleurs. */
function Choice<T extends string>({
	legend,
	name,
	options,
	value,
	onChange,
}: ChoiceProps<T>) {
	return (
		<fieldset className="choice">
			<legend>{legend}</legend>
			<div className={options[0].swatch ? "swatches" : undefined}>
				{options.map((option) => (
					<label
						key={option.value}
						className={option.swatch ? "swatch" : "option"}
						title={option.swatch ? option.label : undefined}
					>
						<input
							type="radio"
							name={name}
							value={option.value}
							checked={option.value === value}
							onChange={() => onChange(option.value)}
							aria-label={option.swatch ? option.label : undefined}
						/>
						<span
							style={
								option.swatch ? { backgroundColor: option.swatch } : undefined
							}
						>
							{option.swatch ? null : option.label}
						</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}

export default function GaragePanel({
	garage,
	hasGold,
	onChange,
}: {
	garage: Garage;
	hasGold: boolean;
	onChange: (garage: Garage) => void;
}) {
	const { car } = garage;
	const look = garage.looks[car];
	const colors =
		hasGold || look.color === GOLD.value ? [...COLORS, GOLD] : COLORS;
	const update = (change: Partial<Look>) =>
		onChange({
			...garage,
			looks: { ...garage.looks, [car]: { ...look, ...change } },
		});

	return (
		<>
			<h2 id="garage-title">Garage</h2>
			<Choice<CarId>
				legend="Voiture"
				name="car"
				value={car}
				options={Object.values(CARS).map(({ id, name }) => ({
					value: id,
					label: name,
				}))}
				onChange={(id) => onChange({ ...garage, car: id })}
			/>
			<Choice
				legend={`Couleur : ${colors.find(({ value }) => value === look.color)?.name.toLowerCase()}`}
				name="color"
				value={look.color}
				options={colors.map(({ name, value }) => ({
					value,
					label: name,
					swatch: value,
				}))}
				onChange={(color) => update({ color })}
			/>
			<Choice
				legend="Jantes"
				name="rim"
				value={look.rim}
				options={RIMS.map(({ id, name }) => ({ value: id, label: name }))}
				onChange={(rim) => update({ rim })}
			/>
			<Choice
				legend="Phares"
				name="lights"
				value={look.lights}
				options={(Object.keys(LIGHTS) as LightsId[]).map((id) => ({
					value: id,
					label: LIGHTS[id].name,
				}))}
				onChange={(lights) => update({ lights })}
			/>
		</>
	);
}
