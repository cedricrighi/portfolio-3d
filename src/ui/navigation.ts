import { useSyncExternalStore } from "react";
import { type Destination, type Guide, guideTo } from "../world/routes";

// La destination choisie, partagée par la mini-carte et la grande carte.

let guide: Guide | null = null;
const listeners = new Set<() => void>();

export function goTo(destination: Destination | null) {
	guide = destination && guideTo(destination);
	for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

export const currentGuide = () => guide;
export const useGuide = () => useSyncExternalStore(subscribe, () => guide);
