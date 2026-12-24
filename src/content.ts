// Tous les textes du site. La 3D et la version simple lisent le même contenu.

const image = (name: string) => `${import.meta.env.BASE_URL}img/${name}.webp`;

export interface Link {
	label: string;
	/** Précision affichée sous le libellé. */
	detail?: string;
	url: string;
}

export interface AppShowcase {
	name: string;
	pitch: string;
	screens: { src: string; alt: string }[];
	links: Link[];
}

export interface Mission {
	title: string;
	text: string;
	techs: string[];
}

export type SectionId =
	| "noctalis"
	| "desktop-polo"
	| "geocode"
	| "carfinder"
	| "systeme-solaire"
	| "contact";

export interface Section {
	id: SectionId;
	name: string;
	/** Une ligne pour le menu. */
	summary: string;
	/** Une ligne pour le stand, si elle diffère du menu. */
	activity?: string;
	text: string;
	picture?: string;
	techs?: string[];
	links?: Link[];
	apps?: AppShowcase[];
	missions?: Mission[];
}

export const CV_URL = `${import.meta.env.BASE_URL}cedric-righi-CV.pdf`;

export const sections: Section[] = [
	{
		id: "noctalis",
		name: "Noctalis",
		summary: "Mon alternance : applis mobiles, AWS, sites web",
		activity: "Développement web et mobile",
		text: "Je suis apprenti développeur chez Noctalis depuis octobre 2025. J'ai participé à la migration des deux applis de l'agence de JavaScript vers TypeScript, refait les panneaux d'administration avec Vite et ajouté des fonctionnalités : abonnements, authentification, jeux.",
		techs: ["React Native", "TypeScript", "Vite"],
		apps: [
			{
				name: "Sombre Soirée",
				pitch: "Jeux de soirée entre amis, téléchargés plus de 300 000 fois.",
				screens: [
					{
						src: image("sombresoiree-1"),
						alt: "Écran d'accueil de Sombre Soirée",
					},
					{
						src: image("sombresoiree-2"),
						alt: "Les jeux proposés dans Sombre Soirée",
					},
				],
				links: [
					{
						label: "App Store",
						url: "https://apps.apple.com/fr/app/id1513892419",
					},
					{
						label: "Google Play",
						url: "https://play.google.com/store/apps/details?id=app.sombresoiree",
					},
				],
			},
			{
				name: "RidersMap",
				pitch:
					"La carte de plus de 5 000 skateparks et pumptracks dans le monde.",
				screens: [
					{ src: image("ridersmap-1"), alt: "Carte des spots dans RidersMap" },
					{
						src: image("ridersmap-2"),
						alt: "Fiche d'un skatepark dans RidersMap",
					},
				],
				links: [
					{
						label: "App Store",
						url: "https://apps.apple.com/fr/app/id1605864849",
					},
					{
						label: "Google Play",
						url: "https://play.google.com/store/apps/details?id=app.ridersmap",
					},
				],
			},
		],
		missions: [
			{
				title: "Socle applicatif AWS",
				text: "Développement du socle commun aux futures applications de l'agence : rôles et permissions, refonte de l'interface, publication en packages.",
				techs: ["React", "Lambda", "DynamoDB", "CDK"],
			},
			{
				title: "IA interne",
				text: "API d'assistant IA qui s'appuie sur le contexte des clients de l'agence.",
				techs: ["TypeScript", "Amazon Bedrock"],
			},
			{
				title: "Sites web",
				text: "Refonte du site de l'agence et des pages de présentation des deux applis, création du site d'une photographe.",
				techs: ["Next.js", "HTML / CSS"],
			},
		],
	},
	{
		id: "desktop-polo",
		name: "Desktop Polo",
		summary: "Une voiture qui roule en bas de l'écran du Mac",
		text: "App macOS qui fait rouler une voiture en bas de l'écran, masquée automatiquement en plein écran. La Polo de cette île en est la cousine en 3D.",
		picture: image("desktop-polo"),
		techs: ["Swift", "AppKit", "Core Animation"],
	},
	{
		id: "geocode",
		name: "Géocode",
		summary: "Trouver et réserver une borne de recharge",
		text: "Localisation et réservation de bornes de recharge, projet à trois. J'ai pris en charge la réinitialisation de mot de passe et l'accessibilité de la connexion.",
		picture: image("geocode"),
		techs: ["React", "TypeScript", "Express", "MySQL"],
		links: [
			{
				label: "Voir le code",
				url: "https://github.com/WildCodeSchool-2024-09/js-toulouse-geocode",
			},
		],
	},
	{
		id: "carfinder",
		name: "CarFinder",
		summary: "Un site de recherche de voitures",
		text: "Site de recherche de voitures, projet individuel. Seule la partie front est en ligne.",
		picture: image("carfinder"),
		techs: ["React", "TypeScript", "Express", "MySQL"],
		links: [
			{
				label: "Voir le site",
				url: "https://car-finder-with-just-front.vercel.app/",
			},
		],
	},
	{
		id: "systeme-solaire",
		name: "Système solaire",
		summary: "Les planètes dans le navigateur",
		text: "Visualisation du système solaire dans le navigateur.",
		picture: image("systeme-solaire"),
		techs: ["React", "TypeScript"],
		links: [
			{
				label: "Voir le site",
				url: "https://cedricrighi.github.io/solar-system/",
			},
		],
	},
	{
		id: "contact",
		name: "CV et contact",
		summary: "Mon CV, mon mail, LinkedIn et GitHub",
		text: "Je suis en master Expert en Développement Fullstack à Ynov, en alternance chez Noctalis. Avant ça : deux ans de licence en maths puis en informatique, la Wild Code School, et une B3 à Ynov.",
		links: [
			{ label: "Télécharger mon CV", detail: "PDF", url: CV_URL },
			{
				label: "M'envoyer un mail",
				detail: "cedric.righi@gmail.com",
				url: "mailto:cedric.righi@gmail.com",
			},
			{
				label: "Voir mon LinkedIn",
				url: "https://www.linkedin.com/in/cedric-righi-64383732b",
			},
			{ label: "Voir mon GitHub", url: "https://github.com/cedricrighi" },
		],
	},
];

export const sectionById = (id: SectionId) =>
	sections.find((section) => section.id === id) ?? sections[0];
