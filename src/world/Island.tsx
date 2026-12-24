import type { RefObject } from "react";
import type { Group } from "three";
import type { Garage } from "../car/cars";
import type { SecretId } from "../secrets";
import Cones from "./Cones";
import Ground from "./Ground";
import Paddock from "./Paddock";
import Places from "./Places";
import Roads from "./Road";
import Sea from "./Sea";
import Secrets from "./Secrets";
import Sky from "./Sky";
import Trees from "./Trees";

interface IslandProps {
	garage: Garage;
	car: RefObject<Group | null>;
	found: SecretId[];
	onFind: (id: SecretId) => void;
}

export default function Island({ garage, car, found, onFind }: IslandProps) {
	return (
		<>
			<Sky />
			<Sea />
			<Ground />
			<Roads />
			<Paddock />
			<Places garage={garage} />
			<Trees />
			<Cones />
			<Secrets car={car} found={found} onFind={onFind} />
		</>
	);
}
