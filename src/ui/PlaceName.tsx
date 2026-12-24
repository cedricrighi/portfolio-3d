import { type RefObject, useEffect, useState } from "react";
import { type Group, Vector3 } from "three";
import { zoneAt } from "../world/layout";

/** Nom du lieu où se trouve la voiture. */
export default function PlaceName({ car }: { car: RefObject<Group | null> }) {
	const [name, setName] = useState("");

	useEffect(() => {
		const position = new Vector3();
		const timer = setInterval(() => {
			if (!car.current) return;
			car.current.getWorldPosition(position);
			setName(zoneAt(position.x, position.z)?.name ?? "");
		}, 250);
		return () => clearInterval(timer);
	}, [car]);

	return <output className="place">{name}</output>;
}
