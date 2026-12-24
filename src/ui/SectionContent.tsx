import type { Link, Section } from "../content";

const Techs = ({ techs }: { techs: string[] }) => (
	<ul className="techs">
		{techs.map((tech) => (
			<li key={tech}>{tech}</li>
		))}
	</ul>
);

function Links({ links }: { links: Link[] }) {
	return (
		<div className="links">
			{links.map(({ label, url }) =>
				url.startsWith("http") ? (
					<a key={url} href={url} target="_blank" rel="noreferrer">
						{label}
					</a>
				) : (
					<a key={url} href={url} download={url.endsWith(".pdf") || undefined}>
						{label}
					</a>
				),
			)}
		</div>
	);
}

/** Contenu d'une fiche, partagé par la 3D et la version simple. */
export default function SectionContent({
	section,
	titleId,
}: { section: Section; titleId: string }) {
	return (
		<>
			<h2 id={titleId}>{section.name}</h2>
			{section.picture && (
				<img
					className="picture"
					src={section.picture}
					alt={`Aperçu de ${section.name}`}
					width="1120"
					height="630"
				/>
			)}
			<p className="text">{section.text}</p>
			{section.techs && <Techs techs={section.techs} />}
			{section.links && <Links links={section.links} />}
			{section.apps?.map((app) => (
				<article
					key={app.name}
					className={`app ${app.name === "RidersMap" ? "app-riders" : "app-sombre"}`}
				>
					<div className="screens">
						{app.screens.map(({ src, alt }) => (
							<img key={src} src={src} alt={alt} width="560" height="1215" />
						))}
					</div>
					<div className="app-text">
						<h3>{app.name}</h3>
						<p>{app.pitch}</p>
						<Links links={app.links} />
					</div>
				</article>
			))}
			{section.missions?.map((mission) => (
				<article key={mission.title} className="mission">
					<h3>{mission.title}</h3>
					<p>{mission.text}</p>
					<Techs techs={mission.techs} />
				</article>
			))}
		</>
	);
}
