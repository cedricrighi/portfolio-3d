import { useEffect, useState } from "react";

// Chaque visuel est téléchargé une seule fois, puis gardé en mémoire : les
// stands et les fiches partagent le même. Une fiche s'affiche donc tout de
// suite, même si le réseau est tombé entre-temps.

const kept = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

/** Adresse locale du visuel, ou l'adresse d'origine si le téléchargement échoue. */
export function keepPicture(src: string) {
	const known = pending.get(src);
	if (known) return known;
	const request = fetch(src)
		.then((response) => {
			if (!response.ok) throw new Error(`${response.status}`);
			return response.blob();
		})
		.then((blob) => {
			const local = URL.createObjectURL(blob);
			kept.set(src, local);
			return local;
		})
		.catch(() => {
			// On retentera à la prochaine demande.
			pending.delete(src);
			return src;
		});
	pending.set(src, request);
	return request;
}

/** Visuel à afficher dans une page : celui en mémoire s'il est déjà là. */
export function usePictureUrl(src: string) {
	const [url, setUrl] = useState(kept.get(src));
	useEffect(() => {
		let gone = false;
		keepPicture(src).then((local) => {
			if (!gone) setUrl(local);
		});
		return () => {
			gone = true;
		};
	}, [src]);
	return kept.get(src) ?? url;
}
