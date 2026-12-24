// Hasard et bruit reproductibles : l'île est la même à chaque visite.

export function seededRandom(seed: number) {
	let state = seed;
	return () => {
		state = (state * 16807) % 2147483647;
		return state / 2147483647;
	};
}

function lattice(x: number, y: number) {
	const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return value - Math.floor(value);
}

/** Bruit doux entre 0 et 1. Avec une période, il se répète sans couture. */
export function noise(x: number, y: number, period = 0) {
	const [left, top] = [Math.floor(x), Math.floor(y)];
	const wrap = (value: number) =>
		period ? ((value % period) + period) % period : value;
	const ease = (t: number) => t * t * (3 - 2 * t);
	const [u, v] = [ease(x - left), ease(y - top)];
	const corner = (dx: number, dy: number) =>
		lattice(wrap(left + dx), wrap(top + dy));
	return (
		(corner(0, 0) * (1 - u) + corner(1, 0) * u) * (1 - v) +
		(corner(0, 1) * (1 - u) + corner(1, 1) * u) * v
	);
}

export const clamp = (value: number, low = 0, high = 1) =>
	Math.min(high, Math.max(low, value));

export const smoothstep = (from: number, to: number, value: number) => {
	const t = clamp((value - from) / (to - from));
	return t * t * (3 - 2 * t);
};

export const lerp = (from: number, to: number, t: number) =>
	from + (to - from) * t;
