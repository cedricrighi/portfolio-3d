import { SECRETS, type SecretId } from "../secrets";
import Icon from "./Icon";

export default function SecretsPanel({
	found,
	onHideAgain,
}: { found: SecretId[]; onHideAgain: () => void }) {
	const complete = found.length === SECRETS.length;
	return (
		<>
			<h2 id="secrets-title">
				Secrets : {found.length} sur {SECRETS.length}
			</h2>
			<p className="text">
				{complete
					? "Vous avez tout trouvé. La peinture Or est disponible au garage."
					: "Cinq objets sont cachés sur l'île. Roulez dessus pour les ramasser. Une surprise vous attend au garage si vous les trouvez tous."}
			</p>
			<ul className="secrets">
				{SECRETS.map(({ id, name, clue, story }) => {
					const isFound = found.includes(id);
					return (
						<li key={id} className={isFound ? "secret-found" : undefined}>
							<span className="secret-mark">
								<Icon name={isFound ? "check" : "question"} />
							</span>
							<div>
								<strong>{isFound ? name : "Pas encore trouvé"}</strong>
								<p>{isFound ? story : clue}</p>
							</div>
						</li>
					);
				})}
			</ul>
			{found.length > 0 && (
				<button type="button" className="quiet" onClick={onHideAgain}>
					Tout recacher et recommencer
				</button>
			)}
		</>
	);
}
