import type { CarShape } from "./bodyShape";
import type { CarSpec } from "./cars";
import {
	BLACK,
	type Pen,
	SEAM,
	arches,
	area,
	daylight,
	glow,
	grille,
	handleRecess,
	line,
	mirrored,
	projector,
	rearGlass,
	rearWiper,
	redLamp,
	shadeEnd,
	shadeSide,
	sideGlass,
	windscreen,
} from "./paint";

const COPPER = "#c07b52";

// Compacte basse de 4,40 m, aux proportions de la Cupra Leon.
const LEON: CarShape = {
	scale: 131,
	middle: 291,
	ground: 184,
	top: [
		[3, 110],
		[6, 102],
		[12, 95],
		[15, 80],
		[19, 66],
		[26, 56],
		[40, 42],
		[54, 28.5],
		[66, 17],
		[76, 9],
		[88, 4.5],
		[110, 0.5],
		[150, -3],
		[200, -5],
		[245, -5],
		[285, -3],
		[315, 1],
		[338, 8],
		[358, 17],
		[380, 28.5],
		[402, 40],
		[422, 50],
		[436, 55],
		[452, 57.5],
		[485, 62.5],
		[520, 70],
		[545, 78],
		[558, 85],
		[568, 94],
		[574, 104],
		[578, 113],
		[579, 121],
	],
	bottom: [
		[3, 153],
		[10, 156],
		[60, 158],
		[150, 161],
		[420, 161],
		[520, 162],
		[570, 162],
		[579, 161],
	],
	halfWidth: 0.9,
	belt: 0.955,
	lean: 0.42,
	wheels: { front: 466, rear: 114.5, axle: 141.5, radius: 42.5 },
};

function drawSide(pen: Pen, lights: string) {
	shadeSide(pen, LEON);
	// Épaule marquée, hanche au-dessus de la roue, bas de porte creusé.
	line(
		pen,
		[
			[72, 68],
			[180, 66],
			[340, 74],
			[505, 89],
		],
		"rgb(255 255 255 / 24%)",
		2,
	);
	line(
		pen,
		[
			[72, 71],
			[180, 69],
			[340, 77.2],
			[503, 92],
		],
		"rgb(0 0 20 / 38%)",
		2.4,
	);
	line(
		pen,
		[
			[166, 122],
			[260, 131],
			[410, 143],
		],
		"rgb(255 255 255 / 24%)",
		2.6,
	);
	line(
		pen,
		[
			[166, 126.2],
			[260, 135.2],
			[410, 147],
		],
		"rgb(0 0 20 / 34%)",
		2.6,
	);

	area(
		pen,
		[
			[126, 45],
			[138, 28],
			[156, 11],
			[172, 5.5],
			[225, 3],
			[275, 4.5],
			[306, 9],
			[334, 19],
			[362, 34],
			[390, 50],
			[406, 59.5],
			[388, 61.5],
			[320, 59.5],
			[240, 56.5],
			[170, 52.5],
			[140, 48.5],
		],
		BLACK,
		"gloss",
		-0.1,
	);
	sideGlass(pen, [
		[133, 43],
		[143, 29],
		[159, 14],
		[164, 13],
		[153, 45.5],
	]);
	sideGlass(pen, [
		[160, 47.5],
		[171, 12.5],
		[178, 8.8],
		[228, 6.2],
		[242, 6.8],
		[245, 53.5],
		[195, 50.6],
	]);
	sideGlass(pen, [
		[271, 55.5],
		[259, 8.4],
		[300, 12],
		[326, 20.6],
		[350, 34],
		[362, 42],
		[362, 58.5],
		[320, 57],
	]);
	sideGlass(pen, [
		[368, 46],
		[394, 58.2],
		[368, 58.4],
	]);

	line(
		pen,
		[
			[146, 50],
			[143, 74],
			[154, 96],
			[172, 120],
			[184, 150],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[256, 57.5],
			[261, 92],
			[259, 150],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[402, 63],
			[408, 100],
			[406, 150],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[184, 150],
			[406, 150],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[12, 86],
			[40, 92],
			[64, 108],
		],
		SEAM,
		0.8,
	);
	line(
		pen,
		[
			[508, 104],
			[520, 98],
		],
		SEAM,
		0.8,
	);
	handleRecess(pen, 167, 74.5);
	handleRecess(pen, 287, 79.5);

	redLamp(pen, [
		[11, 64],
		[40, 62.5],
		[68, 66],
		[54, 77],
		[32, 82],
		[11, 82],
	]);
	glow(
		pen,
		[
			[12, 69],
			[58, 68],
		],
		2.4,
	);
	glow(
		pen,
		[
			[16, 76.5],
			[42, 75],
		],
		2,
	);
	// Phare triangulaire, souligné de deux traits.
	area(
		pen,
		[
			[498, 79.5],
			[545, 82.5],
			[581, 92],
			[581, 107],
			[548, 106],
			[518, 96],
		],
		"#151b21",
		"gloss",
		0.1,
	);
	projector(pen, 541, 94.5, 5, lights);
	projector(pen, 560, 99, 4.8, lights);
	daylight(
		pen,
		[
			[546, 104.4],
			[519, 94.6],
			[502, 81.6],
			[540, 84.6],
		],
		1.4,
	);
	grille(
		pen,
		[
			[532, 126],
			[566, 121],
			[560, 151],
			[540, 151],
		],
		"lames",
		6.4,
	);
	line(
		pen,
		[
			[536, 124],
			[542, 152],
		],
		"rgb(255 255 255 / 30%)",
		2.4,
	);
	area(
		pen,
		[
			[8, 113],
			[28, 110],
			[30, 113],
			[10, 117],
		],
		"#a81a24",
		"lamp",
		0.4,
	);
	arches(pen, LEON);
}

const MESH: [number, number][] = [
	[-60, 95],
	[60, 95],
	[68, 101],
	[46, 125],
	[-46, 125],
	[-68, 101],
];

function drawFront(pen: Pen, lights: string) {
	shadeEnd(pen, 80);
	line(
		pen,
		[
			[-118, 83],
			[-66, 91],
			[66, 91],
			[118, 83],
		],
		SEAM,
		0.9,
	);
	// Grande calandre, large en haut, à mailles en losange.
	grille(pen, MESH, "losanges", 9, "#4a545d");
	line(pen, [...MESH, MESH[0]], "#8b949c", 2, "chrome", 0.6);
	mirrored(pen, () => {
		area(
			pen,
			[
				[71, 101],
				[92, 92],
				[122, 83],
				[122, 104],
				[100, 107],
				[78, 107],
			],
			"#151b21",
			"gloss",
			0.1,
		);
		projector(pen, 90, 101, 4.8, lights);
		projector(pen, 106, 97.5, 5.6, lights);
		daylight(
			pen,
			[
				[76, 102.4],
				[96, 93.6],
				[119, 87],
				[119, 101.6],
				[98, 105.4],
				[80, 105.2],
			],
			1.4,
		);
		// Prise d'air latérale, sa lame verticale et l'antibrouillard.
		grille(
			pen,
			[
				[62, 131],
				[108, 123],
				[108, 148],
				[72, 149],
			],
			"lames",
			6.4,
		);
		projector(pen, 92, 134, 3.4, lights);
		area(
			pen,
			[
				[110, 118],
				[115, 118],
				[116, 146],
				[109, 150],
			],
			"rgb(255 255 255 / 20%)",
		);
		line(
			pen,
			[
				[72, 117],
				[114, 110],
			],
			"rgb(255 255 255 / 22%)",
			1.8,
		);
		line(
			pen,
			[
				[54, 128],
				[70, 152],
			],
			"rgb(255 255 255 / 24%)",
			2,
		);
	});
	grille(
		pen,
		[
			[-50, 139],
			[50, 139],
			[58, 153],
			[-58, 153],
		],
		"losanges",
		7,
	);
	line(
		pen,
		[
			[-118, 159.5],
			[118, 159.5],
		],
		"#0b0e12",
		3.4,
		"plastic",
		0.2,
	);
	line(
		pen,
		[
			[-100, 157],
			[100, 157],
		],
		COPPER,
		0.9,
		"chrome",
		0.5,
	);
}

function drawRear(pen: Pen) {
	shadeEnd(pen, 54);
	area(
		pen,
		[
			[-74, 11],
			[74, 11],
			[92, 50],
			[78, 55],
			[-78, 55],
			[-92, 50],
		],
		BLACK,
		"gloss",
		-0.1,
	);
	rearGlass(pen, [
		[-56, 17],
		[56, 17],
		[70, 48.5],
		[64, 51],
		[-64, 51],
		[-70, 48.5],
	]);
	area(
		pen,
		[
			[-18, 12.6],
			[18, 12.6],
			[17, 15.4],
			[-17, 15.4],
		],
		"#8d1019",
		"lamp",
		0.4,
	);
	rearWiper(pen, 52);
	// Le bandeau lumineux, d'un feu à l'autre.
	area(
		pen,
		[
			[-70, 65.5],
			[70, 65.5],
			[70, 70.5],
			[-70, 70.5],
		],
		"#5c0a11",
		"lamp",
		0.3,
	);
	mirrored(pen, () => {
		redLamp(pen, [
			[123, 63],
			[92, 63.5],
			[60, 66],
			[68, 72],
			[88, 82],
			[123, 83.5],
		]);
		glow(
			pen,
			[
				[114, 77.8],
				[92, 77],
				[78, 71.4],
			],
			2,
		);
		line(
			pen,
			[
				[82, 55],
				[86, 62],
			],
			SEAM,
			0.9,
		);
		line(
			pen,
			[
				[87, 82],
				[84, 94],
				[74, 101.5],
				[0, 103],
			],
			SEAM,
			1,
		);
		area(
			pen,
			[
				[74, 114],
				[108, 107.5],
				[108, 111],
				[78, 118],
			],
			"#a81a24",
			"lamp",
			0.4,
		);
		// Plis du pare-chocs.
		line(
			pen,
			[
				[122, 98],
				[92, 122],
				[104, 146],
			],
			"rgb(255 255 255 / 20%)",
			2,
		);
		line(
			pen,
			[
				[118, 100],
				[88, 123],
				[100, 147],
			],
			"rgb(0 0 20 / 28%)",
			2,
		);
	});
	glow(
		pen,
		[
			[-116, 68],
			[116, 68],
		],
		2,
	);
	area(
		pen,
		[
			[-42, 107],
			[42, 107],
			[38, 128],
			[-38, 128],
		],
		"rgb(0 0 20 / 34%)",
	);
	// Diffuseur à ailettes.
	area(
		pen,
		[
			[-104, 150],
			[-84, 139],
			[84, 139],
			[104, 150],
			[84, 170],
			[-84, 170],
		],
		"#14191e",
		"plastic",
		-0.45,
	);
	for (const x of [-28, -14, 0, 14, 28])
		line(
			pen,
			[
				[x, 145],
				[x * 1.12, 168],
			],
			"#39424a",
			2,
			"plastic",
			0.6,
		);
	line(
		pen,
		[
			[-82, 139],
			[82, 139],
		],
		COPPER,
		1,
		"chrome",
		0.5,
	);
}

function drawTop(pen: Pen) {
	windscreen(pen, 324, 434, 96);
	// Capot nervuré.
	line(
		pen,
		[
			[440, 44],
			[500, 40],
			[560, 28],
		],
		"rgb(255 255 255 / 20%)",
		2.6,
	);
	line(
		pen,
		[
			[440, 48.4],
			[500, 44.4],
			[560, 32.4],
		],
		"rgb(0 0 20 / 32%)",
		2.4,
	);
	line(
		pen,
		[
			[440, 76],
			[500, 73],
			[540, 64],
		],
		"rgb(255 255 255 / 15%)",
		2.2,
	);
	line(
		pen,
		[
			[440, 80],
			[500, 77],
			[540, 68],
		],
		"rgb(0 0 20 / 24%)",
		2,
	);
	line(
		pen,
		[
			[438, 99],
			[485, 98],
			[535, 84],
			[558, 66],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[86, 70],
			[318, 72],
		],
		"rgb(5 10 25 / 50%)",
		1.3,
	);
	line(
		pen,
		[
			[98, 0],
			[98, 60],
			[80, 76],
		],
		SEAM,
		0.9,
	);
	// Toit panoramique.
	area(
		pen,
		[
			[176, -5],
			[176, 50],
			[184, 56],
			[300, 56],
			[308, 50],
			[308, -5],
		],
		"rgb(10 15 19 / 82%)",
		"glass",
		-0.1,
	);
}

export const leon: CarSpec = {
	id: "leon",
	name: "Cupra Leon",
	shape: LEON,
	views: { side: drawSide, front: drawFront, rear: drawRear, top: drawTop },
	brakes: {
		side: [
			[12, 66],
			[60, 65.5],
			[50, 75],
			[12, 79],
		],
		rear: [
			[120, 65.5],
			[0, 66.4],
			[0, 69.8],
			[72, 71],
			[90, 80],
			[120, 80],
		],
	},
	mirrors: { x: 0.98, at: 378, y: 56, color: null },
	spoiler: { at: 84, y: 6, width: 1.22, length: 0.27, tilt: 0.3 },
	antenna: { at: 120, y: 0, kind: "requin" },
	handles: [
		{ at: 167, y: 74.5 },
		{ at: 287, y: 79.5 },
	],
	exhausts: { x: [-0.57, 0.57], y: 0.27, color: COPPER, kind: "rectangle" },
	windscreen: 434,
	roof: 324,
	plates: { front: 131, rear: 117.5 },
	calipers: COPPER,
	look: { color: "#474e57", rim: "etoile", lights: "blanc" },
};
