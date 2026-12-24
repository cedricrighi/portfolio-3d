import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { Group } from "three";
import Car from "./car/Car";
import ChaseCamera, { VIEWS } from "./car/ChaseCamera";
import { CARS, type Garage, loadGarage, saveGarage } from "./car/cars";
import { restingCar } from "./car/handling";
import { IslandReflections } from "./car/reflections";
import { CV_URL, sectionById, sections } from "./content";
import { listenToKeyboard, pauseInput } from "./input";
import { SECRETS, type SecretId, loadSecrets, saveSecrets } from "./secrets";
import { isTouch, settings, updateSettings, useGraphics } from "./settings";
import GaragePanel from "./ui/GaragePanel";
import Icon from "./ui/Icon";
import SecretsPanel from "./ui/SecretsPanel";
import SectionContent from "./ui/SectionContent";
import Sheet from "./ui/Sheet";
import SoundButton from "./ui/SoundButton";
import Speed from "./ui/Speed";
import StationWatcher from "./ui/StationWatcher";
import TouchControls from "./ui/TouchControls";
import Effects from "./world/Effects";
import Island from "./world/Island";
import SteadyFrames from "./world/SteadyFrames";
import Sun from "./world/Sun";
import type { StationId } from "./world/layout";
import "./world/atmosphere";
import { EXPOSURE, HAZE } from "./world/palette";

const nextView = () => {
	const at = VIEWS.findIndex(({ id }) => id === settings.get().view);
	updateSettings({ view: VIEWS[(at + 1) % VIEWS.length].id });
};

export default function World({ onLeave }: { onLeave: () => void }) {
	const car = useRef<Group>(null);
	const dynamics = useRef(restingCar());
	const graphics = useGraphics();
	const [resets, setResets] = useState(0);
	const [sheet, setSheet] = useState<StationId | "menu" | "secrets" | null>(
		null,
	);
	const [garage, setGarage] = useState(loadGarage);
	const updateGarage = useCallback((next: Garage) => {
		setGarage(next);
		saveGarage(next);
	}, []);
	const [found, setFound] = useState(loadSecrets);
	const [news, setNews] = useState("");
	const updateSecrets = useCallback((next: SecretId[]) => {
		setFound(next);
		saveSecrets(next);
	}, []);
	const find = useCallback(
		(id: SecretId) => {
			const next = [...found.filter((other) => other !== id), id];
			updateSecrets(next);
			const name = SECRETS.find((secret) => secret.id === id)?.name;
			setNews(
				next.length === SECRETS.length
					? `${name} ! Tu as les cinq secrets : la peinture Or t'attend au garage.`
					: `Secret trouvé : ${name}. ${next.length} sur ${SECRETS.length}.`,
			);
		},
		[found, updateSecrets],
	);
	const reset = useCallback(() => setResets((count) => count + 1), []);
	const close = useCallback(() => setSheet(null), []);

	useEffect(
		() =>
			listenToKeyboard((shortcut) => {
				if (shortcut === "reset") reset();
				if (shortcut === "camera") nextView();
			}),
		[reset],
	);
	useEffect(() => {
		if (!news) return;
		const timer = setTimeout(() => setNews(""), 6000);
		return () => clearTimeout(timer);
	}, [news]);
	useEffect(() => {
		pauseInput(sheet !== null);
		return () => pauseInput(false);
	}, [sheet]);

	return (
		<div className="world">
			<Canvas
				shadows="soft"
				dpr={[Math.min(1, graphics.dpr), graphics.dpr]}
				gl={{ toneMappingExposure: EXPOSURE }}
				camera={{ near: 0.5, far: 700, fov: 52 }}
			>
				<color attach="background" args={[HAZE]} />
				<fog attach="fog" args={[HAZE, 40, 200 + 420 * graphics.distance]} />
				<SteadyFrames />
				{graphics.bloom && (
					<Effects occlusion={graphics.occlusion} samples={graphics.samples} />
				)}
				<Suspense fallback={null}>
					<Physics timeStep={1 / 60} interpolate>
						<IslandReflections car={car} live={graphics.liveReflections}>
							<Island
								garage={garage}
								car={car}
								found={found}
								onFind={find}
								plants={graphics.plants}
								distance={graphics.distance}
							/>
							<Car
								car={car}
								dynamics={dynamics}
								resets={resets}
								spec={CARS[garage.car]}
								look={garage.looks[garage.car]}
							/>
						</IslandReflections>
						<ChaseCamera
							car={car}
							dynamics={dynamics}
							spec={CARS[garage.car]}
							inGarage={sheet === "garage"}
						/>
					</Physics>
					<Sun car={car} shadow={graphics.shadow} />
				</Suspense>
			</Canvas>

			<div className="hud" hidden={sheet === "garage"}>
				<nav aria-label="Accès direct">
					<button
						type="button"
						className="button"
						onClick={() => setSheet("menu")}
					>
						<Icon name="list" />
						Projets
					</button>
					<a className="button" href={CV_URL} download>
						<Icon name="download" />
						CV
					</a>
					<button
						type="button"
						className="button"
						onClick={() => setSheet("contact")}
					>
						<Icon name="mail" />
						Contact
					</button>
					<SoundButton
						dynamics={dynamics}
						carId={garage.car}
						quiet={sheet !== null}
					/>
				</nav>
				<StationWatcher car={car} dynamics={dynamics} onPark={setSheet} />
				<button type="button" className="button reset" onClick={reset}>
					Revenir sur la piste
				</button>
				{!isTouch && (
					<p className="help">
						Flèches ou ZQSD pour rouler, Espace pour déraper, R pour revenir sur
						la piste
					</p>
				)}
				<Speed dynamics={dynamics} />
				<button
					type="button"
					className="button secrets-count"
					onClick={() => setSheet("secrets")}
				>
					<Icon name="star" />
					<span>
						Secrets {found.length}/{SECRETS.length}
					</span>
				</button>
				<output className="news">{news}</output>
			</div>
			{isTouch && !sheet && <TouchControls />}

			{sheet === "menu" && (
				<Sheet key="menu" labelledBy="menu-title" onClose={close}>
					<h2 id="menu-title">Projets</h2>
					<ul className="menu">
						{sections.map(({ id, name, summary }) => (
							<li key={id}>
								<button type="button" onClick={() => setSheet(id)}>
									<strong>{name}</strong>
									<span>{summary}</span>
								</button>
							</li>
						))}
					</ul>
					<button
						type="button"
						className="quiet"
						onClick={() => setSheet("garage")}
					>
						Changer de voiture
					</button>
					<button type="button" className="quiet" onClick={onLeave}>
						Voir le site sans 3D
					</button>
				</Sheet>
			)}
			{sheet === "garage" && (
				<Sheet key="garage" labelledBy="garage-title" onClose={close} docked>
					<GaragePanel
						hasGold={found.length === SECRETS.length}
						garage={garage}
						onChange={updateGarage}
					/>
				</Sheet>
			)}
			{sheet === "secrets" && (
				<Sheet key="secrets" labelledBy="secrets-title" onClose={close}>
					<SecretsPanel found={found} onHideAgain={() => updateSecrets([])} />
				</Sheet>
			)}
			{sheet &&
				sheet !== "menu" &&
				sheet !== "garage" &&
				sheet !== "secrets" && (
					<Sheet key={sheet} labelledBy="sheet-title" onClose={close}>
						<SectionContent
							section={sectionById(sheet)}
							titleId="sheet-title"
						/>
					</Sheet>
				)}
		</div>
	);
}
