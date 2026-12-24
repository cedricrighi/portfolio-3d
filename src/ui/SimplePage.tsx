import { sections } from "../content";
import SectionContent from "./SectionContent";

/** Tout le contenu en page classique, sans 3D. */
export default function SimplePage({ onLaunch }: { onLaunch?: () => void }) {
	return (
		<main className="simple">
			<header>
				<h1>Cédric Righi</h1>
				<p>Développeur fullstack, web et mobile</p>
				{onLaunch ? (
					<button type="button" className="button" onClick={onLaunch}>
						Visiter l'île en 3D
					</button>
				) : (
					<p className="notice">
						Votre navigateur n'affiche pas la 3D : voici le contenu du site en
						version simple.
					</p>
				)}
			</header>
			{sections.map((section) => (
				<section key={section.id} aria-labelledby={`simple-${section.id}`}>
					<SectionContent section={section} titleId={`simple-${section.id}`} />
				</section>
			))}
		</main>
	);
}
