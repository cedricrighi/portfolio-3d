import Cones from "./Cones";
import Ground from "./Ground";
import Paddock from "./Paddock";
import Places from "./Places";
import Roads from "./Road";
import Trees from "./Trees";

export default function Island() {
	return (
		<>
			<Ground />
			<Roads />
			<Paddock />
			<Places />
			<Trees />
			<Cones />
		</>
	);
}
