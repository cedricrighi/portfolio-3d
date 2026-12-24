import { type ReactNode, useEffect, useRef } from "react";

import Icon from "./Icon";

/** Fiche par-dessus la 3D : la balise dialog gère le focus et la touche Échap. */
export default function Sheet({
	labelledBy,
	onClose,
	children,
	kind = "",
}: {
	labelledBy: string;
	onClose: () => void;
	children: ReactNode;
	/**
	 * "docked" : sur le côté, pour voir la 3D changer. "wide" : grand
	 * format. "stage" : à droite de la mise en scène du lieu.
	 */
	kind?: "" | "docked" | "wide" | "stage";
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const body = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const { current } = dialog;
		if (!current || current.open) return;
		current.showModal();
		// Le focus va sur la fiche : sinon Safari entoure le bouton Fermer.
		body.current?.focus({ preventScroll: true });
	}, []);

	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: le clic sur le fond double le bouton Fermer et Échap
		<dialog
			ref={dialog}
			className={`sheet ${kind && `sheet-${kind}`}`}
			aria-labelledby={labelledBy}
			onClose={onClose}
			onClick={(event) => {
				if (event.target === dialog.current) dialog.current.close();
			}}
		>
			<div className="sheet-body" ref={body} tabIndex={-1}>
				<form method="dialog">
					<button type="submit" className="close" aria-label="Fermer">
						<Icon name="close" />
					</button>
				</form>
				{children}
			</div>
		</dialog>
	);
}
