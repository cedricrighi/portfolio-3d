import { Component, type ReactNode, Suspense, lazy, useState } from "react";
import SimplePage from "./ui/SimplePage";

// La 3D se charge à part : la version simple reste légère.
const World = lazy(async () => {
	// Les enseignes sont dessinées avec cette police, il faut l'attendre.
	const [world] = await Promise.all([
		import("./World"),
		document.fonts.load('800 100px "Nunito Variable"').catch(() => []),
	]);
	return world;
});

function supports3D() {
	try {
		return document.createElement("canvas").getContext("webgl2") !== null;
	} catch {
		return false;
	}
}

class Guard extends Component<
	{ fallback: ReactNode; children: ReactNode },
	{ failed: boolean }
> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	render() {
		return this.state.failed ? this.props.fallback : this.props.children;
	}
}

const has3D = supports3D();
const prefersCalm = window.matchMedia(
	"(prefers-reduced-motion: reduce)",
).matches;

export default function App() {
	const [inWorld, setInWorld] = useState(has3D && !prefersCalm);

	if (!inWorld)
		return <SimplePage onLaunch={has3D ? () => setInWorld(true) : undefined} />;

	return (
		<Guard fallback={<SimplePage />}>
			<Suspense fallback={<output className="loading">L'île arrive…</output>}>
				<World onLeave={() => setInWorld(false)} />
			</Suspense>
		</Guard>
	);
}
