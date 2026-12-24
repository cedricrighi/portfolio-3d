import { useEffect, useState } from "react";

/** Écran d'attente, le même du chargement du code à la première image. */
export default function Loading({ ready = false }: { ready?: boolean }) {
	const [gone, setGone] = useState(false);
	useEffect(() => {
		if (!ready) return;
		const timer = setTimeout(() => setGone(true), 700);
		return () => clearTimeout(timer);
	}, [ready]);
	if (gone) return null;
	return (
		<output className="loading" data-ready={ready || undefined}>
			<strong>Cédric Righi</strong>
			<span>Développeur fullstack</span>
			<i />
			<small>Chargement de l'île</small>
		</output>
	);
}
