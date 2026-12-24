import { CanvasTexture, SRGBColorSpace } from "three";
import { ATLAS, type CarShape, type Outline, REGIONS } from "./bodyShape";

// Relevé sur la Polo de l'app Desktop Polo : 520 px pour 3,97 m.
export const POLO: CarShape = {
	scale: 131,
	middle: 260,
	ground: 184,
	top: [
		[3, 114],
		[6, 107],
		[13, 100],
		[15.5, 86],
		[17, 72],
		[21, 60],
		[30, 49.5],
		[40, 39],
		[50, 28.5],
		[59, 20],
		[68, 14.5],
		[82, 10.5],
		[102, 7],
		[142, 3.5],
		[182, 1.8],
		[222, 2.4],
		[262, 4.6],
		[282, 7.5],
		[302, 13],
		[322, 22.5],
		[342, 33],
		[362, 44],
		[382, 54.5],
		[394, 59.4],
		[408, 61.4],
		[422, 63],
		[442, 66],
		[462, 70.4],
		[482, 76.4],
		[495, 82],
		[504, 88],
		[511, 95],
		[516, 104],
		[518, 114],
	],
	bottom: [
		[3, 153],
		[7, 154],
		[22, 156],
		[60, 158],
		[140, 161],
		[380, 161],
		[470, 162],
		[508, 161.5],
		[518, 160],
	],
	halfWidth: 0.84,
	belt: 0.95,
	lean: 0.4,
	wheels: { front: 417, rear: 84, axle: 144, radius: 40 },
};

type Pen = CanvasRenderingContext2D;

function path(pen: Pen, points: Outline, closed = true) {
	pen.beginPath();
	points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
	if (closed) pen.closePath();
}

function area(pen: Pen, points: Outline, fill: string | CanvasGradient) {
	path(pen, points);
	pen.fillStyle = fill;
	pen.fill();
	// Un trait de la même couleur arrondit les angles.
	pen.strokeStyle = fill;
	pen.lineWidth = 1.6;
	pen.stroke();
}

function line(pen: Pen, points: Outline, color: string, width: number) {
	path(pen, points, false);
	pen.strokeStyle = color;
	pen.lineWidth = width;
	pen.stroke();
}

function fade(
	pen: Pen,
	from: [number, number],
	to: [number, number],
	stops: [number, string][],
) {
	const gradient = pen.createLinearGradient(...from, ...to);
	for (const [at, color] of stops) gradient.addColorStop(at, color);
	return gradient;
}

const BLACK = "#12161b";
const glass = (pen: Pen, x: number) =>
	fade(
		pen,
		[x, 8],
		[x + 34, 66],
		[
			[0, "#3a4753"],
			[0.36, "#55636f"],
			[0.42, "#2c3640"],
			[1, "#1b232b"],
		],
	);

function drawSide(pen: Pen) {
	// Lumière sur l'épaule, ombre dessous, pli en bas de porte.
	pen.fillStyle = fade(
		pen,
		[0, 58],
		[0, 162],
		[
			[0, "rgb(255 255 255 / 0%)"],
			[0.08, "rgb(255 255 255 / 20%)"],
			[0.18, "rgb(255 255 255 / 0%)"],
			[0.3, "rgb(0 0 20 / 13%)"],
			[0.6, "rgb(0 0 20 / 5%)"],
			[0.78, "rgb(0 0 20 / 16%)"],
			[1, "rgb(0 0 20 / 34%)"],
		],
	);
	pen.fillRect(-10, 56, 545, 110);
	line(
		pen,
		[
			[40, 62],
			[130, 63],
			[235, 68],
			[365, 80],
			[455, 95],
		],
		"rgb(255 255 255 / 22%)",
		2,
	);
	line(
		pen,
		[
			[40, 65],
			[130, 66],
			[235, 71],
			[365, 83],
			[450, 97],
		],
		"rgb(0 0 20 / 22%)",
		1.6,
	);
	line(
		pen,
		[
			[138, 126],
			[165, 122.5],
			[235, 122],
			[330, 126],
			[362, 131],
		],
		"rgb(255 255 255 / 17%)",
		2.2,
	);
	line(
		pen,
		[
			[138, 129.5],
			[165, 126.5],
			[235, 126],
			[330, 130],
			[360, 134],
		],
		"rgb(0 0 20 / 26%)",
		2,
	);

	// Entourage noir puis vitres.
	area(
		pen,
		[
			[79, 48.5],
			[84, 41],
			[100, 23],
			[112, 15.5],
			[130, 11.5],
			[180, 8.8],
			[235, 9],
			[270, 11],
			[292, 16],
			[315, 28],
			[340, 45],
			[369, 67],
			[352, 69],
			[300, 66],
			[230, 62.5],
			[160, 60.5],
			[104, 59.5],
			[92, 56],
		],
		BLACK,
	);
	area(
		pen,
		[
			[84, 47],
			[101, 27],
			[115, 18.5],
			[103, 53],
			[96, 54],
		],
		glass(pen, 84),
	);
	area(
		pen,
		[
			[111, 56],
			[122, 20],
			[130, 15.5],
			[180, 12.5],
			[205, 12.5],
			[210, 58.5],
			[160, 57],
		],
		glass(pen, 130),
	);
	area(
		pen,
		[
			[240, 60],
			[229, 13.5],
			[262, 14.2],
			[288, 19],
			[309, 30],
			[326, 45],
			[326, 64],
			[300, 63],
		],
		glass(pen, 246),
	);

	// Portes, seuil, trappe.
	const seam = "rgb(5 10 25 / 62%)";
	line(
		pen,
		[
			[98, 60],
			[97, 78],
			[106, 94],
			[122, 112],
			[133, 135],
			[146, 150],
		],
		seam,
		0.9,
	);
	line(
		pen,
		[
			[224, 62.5],
			[229, 92],
			[230, 118],
			[227, 150],
		],
		seam,
		0.9,
	);
	line(
		pen,
		[
			[361, 70],
			[363.5, 100],
			[363, 150],
		],
		seam,
		0.9,
	);
	line(
		pen,
		[
			[146, 150],
			[227, 150.6],
			[363, 150],
		],
		seam,
		0.9,
	);
	for (const [x, y] of [
		[111, 77],
		[234, 81.5],
	]) {
		pen.fillStyle = "rgb(0 0 20 / 30%)";
		pen.beginPath();
		pen.ellipse(x + 13, y, 8, 4.6, 0, 0, Math.PI * 2);
		pen.fill();
		line(
			pen,
			[
				[x, y - 0.5],
				[x + 26, y - 0.5],
			],
			"rgb(255 255 255 / 45%)",
			3.4,
		);
		line(
			pen,
			[
				[x, y + 1],
				[x + 26, y + 1],
			],
			"rgb(0 0 20 / 38%)",
			1.2,
		);
	}

	// Feu, phare, prise d'air et catadioptre.
	taillight(pen, [
		[13, 66],
		[47.5, 65],
		[44, 84],
		[39, 92],
		[13, 93],
	]);
	area(
		pen,
		[
			[462, 88.5],
			[480, 88],
			[500, 92],
			[519, 97],
			[519, 110],
			[490, 110],
			[474, 107],
		],
		"#1c242c",
	);
	area(
		pen,
		[
			[469, 91],
			[484, 91],
			[505, 96],
			[517, 99],
			[517, 105],
			[482, 104],
		],
		"#b9c8d4",
	);
	area(
		pen,
		[
			[474, 93],
			[486, 93],
			[492, 102],
			[481, 102],
		],
		"#eef5fa",
	);
	line(
		pen,
		[
			[476, 107.5],
			[517, 108],
		],
		"#ffffff",
		1.7,
	);
	area(
		pen,
		[
			[479, 130],
			[498, 130],
			[494, 149],
			[482, 149],
		],
		BLACK,
	);
	area(
		pen,
		[
			[6, 141],
			[25, 141],
			[22, 145],
			[8, 145],
		],
		"#b3202a",
	);
	pen.fillStyle = "rgb(8 12 20 / 78%)";
	pen.fillRect(120, 157.5, 262, 8);

	// Ailes : reflet au-dessus de la roue, puis découpe.
	const { front, rear, axle, radius } = POLO.wheels;
	for (const x of [rear, front]) {
		pen.beginPath();
		pen.arc(x, axle, radius + 9, Math.PI * 1.08, Math.PI * 1.92);
		pen.strokeStyle = "rgb(255 255 255 / 20%)";
		pen.lineWidth = 3;
		pen.stroke();
		pen.beginPath();
		pen.arc(x, axle, radius + 4.4, Math.PI, 0);
		pen.strokeStyle = "rgb(0 0 15 / 45%)";
		pen.lineWidth = 2;
		pen.stroke();
		pen.save();
		pen.globalCompositeOperation = "destination-out";
		pen.beginPath();
		pen.arc(x, axle, radius + 3.4, 0, Math.PI * 2);
		pen.fill();
		pen.fillRect(x - radius - 3.4, axle, (radius + 3.4) * 2, 40);
		pen.restore();
	}
}

function taillight(pen: Pen, outline: Outline) {
	area(pen, outline, "#8e1119");
	const xs = outline.map(([x]) => x);
	const ys = outline.map(([, y]) => y);
	const [left, right] = [Math.min(...xs), Math.max(...xs)];
	const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
	const at = (u: number, v: number): [number, number] => [
		left + (right - left) * u,
		top + (bottom - top) * v,
	];
	line(
		pen,
		[at(0.72, 0.2), at(0.28, 0.2), at(0.26, 0.66), at(0.64, 0.66)],
		"#ff5a4d",
		3,
	);
	line(pen, [at(0.18, 0.9), at(0.68, 0.9)], "#e9d9d6", 2.2);
}

/** Dessine une moitié, puis l'autre en miroir. */
function mirrored(pen: Pen, draw: () => void) {
	draw();
	pen.save();
	pen.scale(-1, 1);
	draw();
	pen.restore();
}

// Vues avant et arrière : x = 0 au milieu de la voiture.
function drawFront(pen: Pen) {
	pen.fillStyle = fade(
		pen,
		[0, 84],
		[0, 164],
		[
			[0, "rgb(255 255 255 / 0%)"],
			[0.4, "rgb(0 0 20 / 0%)"],
			[1, "rgb(0 0 20 / 34%)"],
		],
	);
	pen.fillRect(-130, 80, 260, 90);
	area(
		pen,
		[
			[-62, 97],
			[62, 97],
			[60, 108.5],
			[-60, 108.5],
		],
		BLACK,
	);
	line(
		pen,
		[
			[-60, 102.8],
			[60, 102.8],
		],
		"#c4ced6",
		1.4,
	);
	mirrored(pen, () => {
		area(
			pen,
			[
				[62, 96],
				[80, 92.5],
				[112, 89],
				[114, 110],
				[66, 110],
			],
			"#1c242c",
		);
		area(
			pen,
			[
				[67, 98.5],
				[84, 95.5],
				[110, 92.5],
				[110, 105],
				[70, 105],
			],
			"#b9c8d4",
		);
		area(
			pen,
			[
				[72, 98.5],
				[84, 96.8],
				[84, 104],
				[73, 104],
			],
			"#eef5fa",
		);
		area(
			pen,
			[
				[89, 96.5],
				[99, 95.3],
				[99, 104],
				[89, 104],
			],
			"#dfe9f0",
		);
		line(
			pen,
			[
				[68, 108],
				[112, 108],
			],
			"#ffffff",
			1.7,
		);
		area(
			pen,
			[
				[80, 130],
				[104, 128],
				[102, 149],
				[86, 149],
			],
			BLACK,
		);
		line(
			pen,
			[
				[84, 139],
				[103, 138],
			],
			"#d8e0e6",
			1.5,
		);
		line(
			pen,
			[
				[75, 124],
				[108, 121],
			],
			"rgb(255 255 255 / 22%)",
			1.6,
		);
	});
	area(
		pen,
		[
			[-72, 129],
			[72, 129],
			[64, 151],
			[-64, 151],
		],
		BLACK,
	);
	for (const y of [135, 140.5, 146])
		line(
			pen,
			[
				[-66, y],
				[66, y],
			],
			"#323b44",
			1.1,
		);
	line(
		pen,
		[
			[-112, 157],
			[112, 157],
		],
		"rgb(5 8 15 / 80%)",
		4,
	);
	plate(pen, 119);
}

function drawRear(pen: Pen) {
	pen.fillStyle = fade(
		pen,
		[0, 58],
		[0, 164],
		[
			[0, "rgb(255 255 255 / 16%)"],
			[0.16, "rgb(0 0 20 / 0%)"],
			[0.62, "rgb(0 0 20 / 14%)"],
			[1, "rgb(0 0 20 / 34%)"],
		],
	);
	pen.fillRect(-130, 56, 260, 110);
	// Lunette arrière.
	area(
		pen,
		[
			[-62, 21],
			[62, 21],
			[78, 52],
			[70, 56],
			[-70, 56],
			[-78, 52],
		],
		BLACK,
	);
	area(
		pen,
		[
			[-57, 24],
			[57, 24],
			[71, 51],
			[64, 53],
			[-64, 53],
			[-71, 51],
		],
		fade(
			pen,
			[-40, 20],
			[40, 60],
			[
				[0, "#3a4753"],
				[0.45, "#55636f"],
				[0.5, "#2c3640"],
				[1, "#1b232b"],
			],
		),
	);
	line(
		pen,
		[
			[-4, 55],
			[18, 49],
		],
		"#0a0d10",
		1.6,
	);
	line(
		pen,
		[
			[-88, 61],
			[88, 61],
		],
		"rgb(255 255 255 / 17%)",
		1.6,
	);
	mirrored(pen, () => {
		taillight(pen, [
			[112, 65],
			[62, 67],
			[66, 92],
			[112, 92],
		]);
		line(
			pen,
			[
				[60, 58],
				[58, 98],
				[66, 106],
			],
			"rgb(5 10 25 / 62%)",
			0.9,
		);
		area(
			pen,
			[
				[80, 141],
				[106, 140],
				[105, 145],
				[82, 145.5],
			],
			"#b3202a",
		);
	});
	line(
		pen,
		[
			[-66, 106],
			[66, 106],
		],
		"rgb(5 10 25 / 62%)",
		1,
	);
	line(
		pen,
		[
			[-104, 111],
			[104, 111],
		],
		"rgb(255 255 255 / 16%)",
		1.8,
	);
	area(
		pen,
		[
			[-40, 114],
			[40, 114],
			[37, 131],
			[-37, 131],
		],
		"rgb(0 0 20 / 34%)",
	);
	plate(pen, 122.5);
	area(
		pen,
		[
			[-76, 149],
			[76, 149],
			[70, 170],
			[-70, 170],
		],
		BLACK,
	);
	for (const x of [-52, -43]) {
		pen.fillStyle = "#aeb8c0";
		pen.beginPath();
		pen.arc(x, 154, 3.6, 0, Math.PI * 2);
		pen.fill();
		pen.fillStyle = "#07090b";
		pen.beginPath();
		pen.arc(x, 154, 2.5, 0, Math.PI * 2);
		pen.fill();
	}
}

function plate(pen: Pen, y: number) {
	pen.fillStyle = "#f7f7f2";
	pen.fillRect(-34, y - 6, 68, 12);
	pen.fillStyle = "#1b4fa8";
	pen.fillRect(-34, y - 6, 5.5, 12);
	pen.fillRect(28.5, y - 6, 5.5, 12);
	pen.fillStyle = "#15181c";
	pen.font = '800 10.5px "Nunito Variable", system-ui, sans-serif';
	pen.textAlign = "center";
	pen.textBaseline = "middle";
	pen.fillText("CÉDRIC", 0, y + 0.8);
}

// Vue de dessus, une seule moitié : y = 0 au milieu de la voiture.
function drawTop(pen: Pen) {
	area(
		pen,
		[
			[292, -5],
			[292, 66],
			[305, 74],
			[394, 92],
			[399, 80],
			[402, -5],
		],
		BLACK,
	);
	area(
		pen,
		[
			[299, -5],
			[299, 62],
			[308, 69],
			[388, 85],
			[393, 74],
			[396, -5],
		],
		fade(
			pen,
			[300, 0],
			[396, 40],
			[
				[0, "#4b5965"],
				[0.4, "#5e6d79"],
				[0.46, "#33404b"],
				[1, "#222c35"],
			],
		),
	);
	line(
		pen,
		[
			[404, 52],
			[450, 48],
			[500, 42],
		],
		"rgb(255 255 255 / 16%)",
		2,
	);
	line(
		pen,
		[
			[404, 55.5],
			[450, 51.5],
			[500, 45.5],
		],
		"rgb(0 0 20 / 24%)",
		1.8,
	);
	line(
		pen,
		[
			[402, 92],
			[440, 92],
			[480, 84],
		],
		"rgb(5 10 25 / 50%)",
		0.9,
	);
	line(
		pen,
		[
			[70, 66],
			[285, 68],
		],
		"rgb(5 10 25 / 34%)",
		1.2,
	);
}

function atlas(
	draw: (pen: Pen, region: keyof typeof REGIONS) => void,
	background: string,
) {
	const canvas = document.createElement("canvas");
	canvas.width = ATLAS.size;
	canvas.height = ATLAS.size;
	const pen = canvas.getContext("2d");
	if (pen) {
		pen.fillStyle = background;
		pen.fillRect(0, 0, ATLAS.size, ATLAS.size);
		pen.lineJoin = "round";
		pen.lineCap = "round";
		const zoom = ATLAS.perMeter / POLO.scale;
		const ground = POLO.ground - ATLAS.height * POLO.scale;
		const rows = ATLAS.height * ATLAS.perMeter;
		for (const [name, { x, y }] of Object.entries(REGIONS)) {
			const region = name as keyof typeof REGIONS;
			const half = region === "front" || region === "rear";
			pen.save();
			pen.beginPath();
			pen.rect(x, y, half ? 1024 : ATLAS.size, rows);
			pen.clip();
			pen.translate(half ? x + 512 : x, region === "top" ? y + 6 : y);
			pen.scale(zoom, zoom);
			if (half) pen.translate(0, -ground);
			else
				pen.translate(
					(ATLAS.length / 2) * POLO.scale - POLO.middle,
					region === "top" ? 0 : -ground,
				);
			draw(pen, region);
			pen.restore();
		}
	}
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 8;
	return texture;
}

export const paintTexture = (color: string) =>
	atlas((pen, region) => {
		const draw = {
			side: drawSide,
			front: drawFront,
			rear: drawRear,
			top: drawTop,
		};
		draw[region](pen);
	}, color);

/** Ce qui s'allume au freinage. */
export const brakeTexture = () =>
	atlas((pen, region) => {
		if (region === "side")
			area(
				pen,
				[
					[13, 68],
					[44, 67],
					[40, 86],
					[13, 87],
				],
				"#ff2a1e",
			);
		if (region === "rear")
			mirrored(pen, () =>
				area(
					pen,
					[
						[110, 68],
						[66, 69],
						[69, 86],
						[110, 86],
					],
					"#ff2a1e",
				),
			);
	}, "#000000");
