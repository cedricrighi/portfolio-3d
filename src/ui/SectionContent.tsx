import type { Link, Section } from "../content";
import Icon from "./Icon";
import Picture from "./Picture";

const Techs = ({ techs }: { techs: string[] }) => (
	<ul className="techs">
		{techs.map((tech) => (
			<li key={tech}>{tech}</li>
		))}
	</ul>
);

const iconFor = (url: string) => {
	if (url.startsWith("mailto:")) return "mail";
	return url.endsWith(".pdf") ? "download" : "external";
};

function Links({ links, stacked }: { links: Link[]; stacked?: boolean }) {
	return (
		<div className={stacked ? "links links-stacked" : "links"}>
			{links.map(({ label, detail, url }) => (
				<a
					key={url}
					href={url}
					{...(url.startsWith("http")
						? { target: "_blank", rel: "noreferrer" }
						: {})}
					download={url.endsWith(".pdf") || undefined}
				>
					<span>
						{label}
						{detail && <small>{detail}</small>}
					</span>
					<Icon name={iconFor(url)} />
				</a>
			))}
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
				<Picture
					className="picture"
					src={section.picture}
					alt={`Aperçu de ${section.name}`}
					width={1120}
					height={630}
				/>
			)}
			<p className="text">{section.text}</p>
			{section.techs && <Techs techs={section.techs} />}
			{section.links && (
				<Links links={section.links} stacked={section.id === "contact"} />
			)}
			{section.apps?.map((app) => (
				<article
					key={app.name}
					className={`app ${app.name === "RidersMap" ? "app-riders" : "app-sombre"}`}
				>
					<div className="screens">
						{app.screens.map(({ src, alt }) => (
							<Picture
								key={src}
								src={src}
								alt={alt}
								width={560}
								height={1215}
							/>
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
