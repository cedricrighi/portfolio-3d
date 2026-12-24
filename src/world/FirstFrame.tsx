import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

/** Prévient quand l'île est à l'écran, une fois les matériaux compilés. */
export default function FirstFrame({ onReady }: { onReady: () => void }) {
	const frames = useRef(0);
	useFrame(() => {
		frames.current += 1;
		if (frames.current === 4) onReady();
	});
	return null;
}
