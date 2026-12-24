import type { Garage } from "../car/cars";
import Cones from "./Cones";
import Ground from "./Ground";
import Paddock from "./Paddock";
import Places from "./Places";
import Roads from "./Road";
import Trees from "./Trees";

export default function Island({ garage }: { garage: Garage }) {
	return (
		<>
			<Ground />
			<Roads />
			<Paddock />
			<Places garage={garage} />
			<Trees />
			<Cones />
		</>
	);
}
