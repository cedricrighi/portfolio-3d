// Choix du profil graphique d'après le débit mesuré, sans rien savoir de la 3D.

/** Sous cette part de la cadence visée on descend d'un profil… */
const TOO_SLOW = 0.7;
/** …et au-dessus de celle-ci, on est à l'aise. */
const COMFORTABLE = 0.95;
/** Cadence visée, tant que rien n'indique que l'écran est bridé. */
const TARGET = 60;
/** Gain minimal attendu en baissant d'un profil. */
const WORTH = 1.12;
/** Mesures confortables d'affilée avant d'essayer le profil supérieur. */
const PATIENCE = 4;
/** Mesures ratées d'affilée avant de quitter un profil essayé en plus. */
const STRIKES = 2;

/**
 * Un Mac en économie d'énergie bride Chrome à 30 images par seconde : baisser la
 * qualité n'y change rien. Si une baisse ne rapporte rien, on la reprend et la
 * cadence constatée devient la cible.
 *
 * Un profil atteint en montant doit tenir la cadence visée : c'est du bonus, on
 * n'échange pas de la fluidité contre lui. Un profil jugé trop lourd n'est plus
 * réessayé : la qualité ne fait pas le yoyo.
 */
export function createGovernor(highest: number) {
	let calm = 0;
	let missed = 0;
	let ceiling = highest;
	let target = TARGET;
	/** Profil atteint en montant, donc à l'essai. */
	let trial = -1;
	/** Débit avant la dernière baisse, le temps de juger si elle a servi. */
	let before = 0;

	/** Profil à prendre après une mesure, en images par seconde. */
	return (rate: number, level: number) => {
		const change = (next: number) => {
			calm = 0;
			missed = 0;
			trial = next > level ? next : -1;
			return next;
		};
		if (before) {
			const useless = rate < before * WORTH;
			before = 0;
			if (useless) {
				target = rate;
				ceiling = highest;
				const back = change(level + 1);
				trial = -1;
				return back;
			}
		}
		// Le bridage est levé : retour à la cadence normale.
		if (rate > target * 1.15) target = TARGET;
		if (rate < target * TOO_SLOW && level > 0) {
			before = rate;
			ceiling = level - 1;
			return change(level - 1);
		}
		const comfortable = rate > target * COMFORTABLE;
		calm = comfortable ? calm + 1 : 0;
		missed = comfortable ? 0 : missed + 1;
		if (level === trial && missed >= STRIKES) {
			ceiling = level - 1;
			return change(level - 1);
		}
		if (calm >= PATIENCE && level < ceiling) return change(level + 1);
		return level;
	};
}
