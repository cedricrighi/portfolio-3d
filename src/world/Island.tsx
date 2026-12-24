import type { RefObject } from "react";
import type { Group } from "three";
import type { Garage } from "../car/cars";
import type { SecretId } from "../secrets";
import { useSettings } from "../settings";
import Coast from "./Coast";
import Cones from "./Cones";
import Ground from "./Ground";
import { Birds, LighthouseBeam, Rain } from "./Life";
import Paddock, { PADDOCK_CARS } from "./Paddock";
import ParkedCars from "./ParkedCars";
import Places from "./Places";
import Roads from "./Road";
import Sea from "./Sea";
import Secrets from "./Secrets";
import Sky from "./Sky";
import Spots from "./Spots";
import Traffic from "./Traffic";
import Trees from "./Trees";
import { VILLAGE_CARS } from "./Village";
import Works from "./Works";

interface IslandProps {
	garage: Garage;
	car: RefObject<Group | null>;
	found: SecretId[];
	onFind: (id: SecretId) => void;
	/** Part de la petite végétation, et distance où elle s'arrête. */
	plants: number;
	distance: number;
}

const PARKED = [...PADDOCK_CARS, ...VILLAGE_CARS];

export default function Island({
	garage,
	car,
	found,
	onFind,
	plants,
	distance,
}: IslandProps) {
	const { life } = useSettings();
	return (
		<>
			<Sky />
			<Sea />
			<Ground fine={plants > 0.5} />
			<Roads fine={plants > 0.5} />
			<Works />
			<Paddock />
			<ParkedCars cars={PARKED} />
			<Spots car={car} />
			<Coast fine={plants > 0.5} />
			<Places garage={garage} />
			{life && <Birds />}
			{life && <Traffic car={car} count={plants > 0.8 ? 3 : 2} />}
			<LighthouseBeam />
			<Rain />
			<Trees share={plants} distance={distance} />
			<Cones />
			<Secrets car={car} found={found} onFind={onFind} />
		</>
	);
}
