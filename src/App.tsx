import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { Group } from "three";
import Car from "./car/Car";
import ChaseCamera from "./car/ChaseCamera";
import { restingCar } from "./car/handling";
import { listenToKeyboard } from "./input";
import Speed from "./ui/Speed";
import TouchControls from "./ui/TouchControls";
import Sun from "./world/Sun";
import TestField from "./world/TestField";

const isTouch = window.matchMedia("(pointer: coarse)").matches;

export default function App() {
	const car = useRef<Group>(null);
	const dynamics = useRef(restingCar());
	const [resets, setResets] = useState(0);
	const reset = useCallback(() => setResets((count) => count + 1), []);

	useEffect(() => listenToKeyboard(reset), [reset]);

	return (
		<>
			<Canvas
				flat
				shadows="percentage"
				dpr={[1, isTouch ? 1.5 : 2]}
				camera={{ near: 0.3, far: 420, fov: 52 }}
			>
				<color attach="background" args={["#8fd6f2"]} />
				<fog attach="fog" args={["#a9e0f3", 110, 400]} />
				<Suspense fallback={null}>
					<Physics timeStep={1 / 60} interpolate>
						<TestField resets={resets} />
						<Car car={car} dynamics={dynamics} resets={resets} />
					</Physics>
					<ChaseCamera car={car} dynamics={dynamics} />
					<Sun car={car} />
				</Suspense>
			</Canvas>
			<div className="hud">
				<button type="button" className="reset" onClick={reset}>
					Replacer la voiture
				</button>
				{!isTouch && (
					<p className="help">
						Flèches ou ZQSD pour rouler, Espace pour déraper, R pour replacer
					</p>
				)}
				<Speed dynamics={dynamics} />
			</div>
			{isTouch && <TouchControls />}
		</>
	);
}
