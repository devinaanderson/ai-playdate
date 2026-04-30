/**
 * Pixel-art player & enemy sprites.
 *
 * Original 16x16 placeholder art designed to read as familiar Pokémon-style
 * creatures via silhouette and palette only. Hand-authored — not copies of
 * any commercial sprite.
 *
 * Each sprite is a 16x16 grid of single-character palette indices. `.` means
 * fully transparent. Other characters reference entries in the sprite's `palette`.
 */
import type { EnemySpriteKey, PlayerSpriteKey } from '@ai-playdate/shared';

export const SPRITE_PIXEL_SIZE = 16;

export interface PixelSprite {
	/** Map from character → CSS color (or '' for transparent). */
	palette: Record<string, string>;
	/** SPRITE_PIXEL_SIZE rows of SPRITE_PIXEL_SIZE characters each. */
	rows: string[];
}

// ---------------------------------------------------------------------------
// Pikachu — yellow mouse, pointed ears with black tips, red cheek dots.
// ---------------------------------------------------------------------------
const PIKACHU: PixelSprite = {
	palette: {
		'.': '',
		o: '#1a0d0d', // outline
		k: '#2a1f0a', // ear tip / dark accents
		y: '#f7d63a', // body main
		s: '#c9a818', // body shade
		h: '#fff09a', // highlight
		c: '#e63946', // cheek
		e: '#ffffff', // eye white
		p: '#1a0d0d', // pupil
	},
	rows: [
		'..ok......ko....',
		'.okko....okko...',
		'.okyko..okyko...',
		'.okyyo..oyyko...',
		'..oyyoooooyyo...',
		'..oyyhhyyyhyyo..',
		'.oyyhyyyyyyyyyo.',
		'oeyyyyooyyooyyyo',
		'oepyyoeyoeyoyyyo',
		'oeyyyyooyyooyyyo',
		'.oyycyyyyycyyyo.',
		'.oyycyyyyycyyo..',
		'..oyysssssyyo...',
		'...osssssso.....',
		'....oo..oo......',
		'................',
	],
};

// ---------------------------------------------------------------------------
// Charmander — orange biped lizard with cream belly and a tail with a flame.
// ---------------------------------------------------------------------------
const CHARMANDER: PixelSprite = {
	palette: {
		'.': '',
		o: '#1a0d0d',
		r: '#f08030', // body main (orange)
		s: '#b85a18', // body shade
		h: '#ffb070', // body highlight
		b: '#fde0a0', // belly cream
		e: '#ffffff',
		p: '#1a0d0d',
		f: '#ffd23a', // flame inner
		l: '#ff7a18', // flame outer
	},
	rows: [
		'....oooo........',
		'...orhhro.......',
		'..orhhrrro....l.',
		'.orrhrrrsro..lf.',
		'.orerorerso.lfl.',
		'.orepoopepso.lo.',
		'.orrrooorrso.lo.',
		'..orrbbbrso.lo..',
		'.orbbbbbbsoolo..',
		'orbbbbbbbsoolo..',
		'orbbbbbbbsolo...',
		'orbbbbbbbsolo...',
		'.orbbbbbsoolo...',
		'..orrooorso.....',
		'..oso..oso......',
		'..oo....oo......',
	],
};

// ---------------------------------------------------------------------------
// Bulbasaur — teal/green quadruped with a pink-tinted bulb on its back.
// ---------------------------------------------------------------------------
const BULBASAUR: PixelSprite = {
	palette: {
		'.': '',
		o: '#0d1a14',
		g: '#5fb89a', // teal body
		s: '#2d7a5e', // body shade
		h: '#a8e0c5', // body highlight
		d: '#163c30', // body spots
		b: '#7ad06a', // bulb green
		t: '#3a8a3a', // bulb shade
		k: '#f0a0c0', // bulb pink tint
		e: '#ffffff',
		p: '#1a0d0d',
	},
	rows: [
		'.....obkbo......',
		'....obktkbo.....',
		'...obtbbbtbo....',
		'...obbtbtbbo....',
		'.oogggsbsggoo...',
		'oghhgggsggggdgo.',
		'oghggdgggdggggo.',
		'ogeggdggdgggsgo.',
		'ogepggggggggsgo.',
		'oggggsssssgsggo.',
		'.oggsoooooosgo..',
		'.oggsoogoogsgo..',
		'..ogoo.oo.oogo..',
		'...oo...oo..o...',
		'................',
		'................',
	],
};

// ---------------------------------------------------------------------------
// Squirtle — pale-blue turtle with brown shell and a small curled tail.
// ---------------------------------------------------------------------------
const SQUIRTLE: PixelSprite = {
	palette: {
		'.': '',
		o: '#0d121a',
		b: '#7fb6e0', // body skin
		s: '#3a6a99', // body shade
		h: '#c8e0f5', // body highlight
		l: '#fde0a0', // belly band
		c: '#a05a28', // shell main
		d: '#5e3010', // shell shade
		t: '#e8c070', // shell trim
		e: '#ffffff',
		p: '#1a0d0d',
	},
	rows: [
		'....oooo........',
		'...obhhbo.......',
		'..obhhhhbo......',
		'.obhbbbbbsoo....',
		'.obeboboebsto...',
		'.obpboboepsoct..',
		'.obbbboobbsoctd.',
		'..obbllllbocctd.',
		'.obllllllbcctdt.',
		'oblllbblloctdcd.',
		'obbblbbbboctdct.',
		'obbboobboctdcdt.',
		'.obboooboctdcd..',
		'.oso.oso..octd..',
		'..o...o....oo...',
		'................',
	],
};

// ---------------------------------------------------------------------------
// Rattata (enemy) — small purple/grey rodent, white belly, large fangs.
// ---------------------------------------------------------------------------
const RATTATA: PixelSprite = {
	palette: {
		'.': '',
		o: '#150a14',
		v: '#9a6ab8', // body main (purple-grey)
		s: '#5a3a78', // body shade
		h: '#c8a8e0', // body highlight
		w: '#f4e8f8', // belly white
		k: '#3a2050', // dark accents (paws/ear interior)
		f: '#ffffff', // fang
		e: '#ffffff',
		p: '#1a0d0d',
	},
	rows: [
		'.o..............',
		'okoo............',
		'okvkoo..........',
		'okvvvkoo........',
		'okvvhhvvkoooo...',
		'.okhvvvvvvhhvko.',
		'.okvevvvvvvvvvo.',
		'okkvpvevvvvvhvo.',
		'okkvvopvvvvvvvo.',
		'okkvvvvffvvvvvo.',
		'.okvvwwwwvvvvo..',
		'.okvwwwwwwvvvo..',
		'..okwwwwwwwvo...',
		'...okkookkoko...',
		'...oo....oo.o...',
		'................',
	],
};

export const PLAYER_SPRITES: Record<PlayerSpriteKey, PixelSprite> = {
	pikachu: PIKACHU,
	charmander: CHARMANDER,
	bulbasaur: BULBASAUR,
	squirtle: SQUIRTLE,
};

// ---------------------------------------------------------------------------
// Zubat (cave) — small blue bat with spread wings, no eyes, fanged mouth.
// ---------------------------------------------------------------------------
const ZUBAT: PixelSprite = {
	palette: {
		'.': '',
		o: '#0a0a14',
		b: '#5a7ad0', // body / wing main
		s: '#2a3a78', // wing shade / outline-ish
		p: '#a060c0', // ear / wing membrane interior
		m: '#3a0a1a', // mouth interior (dark red)
		f: '#ffffff', // fang
	},
	rows: [
		'................',
		'.o............o.',
		'oso..........oso',
		'obso........osbo',
		'obbso......osbbo',
		'obbpso....osbpbo',
		'.obbbpoooopbbbo.',
		'..obbbbssbbbbo..',
		'...obbbmmbbbo...',
		'....obfmmfbo....',
		'....obbmmbbo....',
		'.....obbbbo.....',
		'......osbo......',
		'.......oo.......',
		'................',
		'................',
	],
};

// ---------------------------------------------------------------------------
// Geodude (volcano) — round grey rocky boulder with two stout arms.
// ---------------------------------------------------------------------------
const GEODUDE: PixelSprite = {
	palette: {
		'.': '',
		o: '#0a0a0a',
		g: '#8a8a92', // rock main
		s: '#4a4a52', // rock shade
		h: '#b8b8c0', // rock highlight
		e: '#ffffff', // eye white
		p: '#1a0d0d', // pupil
	},
	rows: [
		'................',
		'....oooooooo....',
		'...ogghhgggso...',
		'..oghghhggggso..',
		'..oghghhgggsso..',
		'..oggehhgegsso..',
		'..oggpgggpgsso..',
		'.ooggggggggsoo..',
		'oghoggggggoogho.',
		'oghooooooooogho.',
		'oghhgggggsggho..',
		'.oggggsssggho...',
		'..ooggggggoo....',
		'....oooooo......',
		'................',
		'................',
	],
};

// ---------------------------------------------------------------------------
// Spheal (ice) — round pale-blue seal pup, white belly, dark eyes.
// ---------------------------------------------------------------------------
const SPHEAL: PixelSprite = {
	palette: {
		'.': '',
		o: '#0a1422',
		b: '#9ec8e8', // body main (pale ice blue)
		s: '#5078a0', // body shade
		h: '#dceefb', // highlight
		w: '#ffffff', // belly
		e: '#ffffff', // eye white (rim)
		p: '#0a1422', // pupil
	},
	rows: [
		'................',
		'................',
		'....oooooooo....',
		'...obhbbbbsoo...',
		'..obhbbbbbssbo..',
		'.obhbbebbebsbbo.',
		'.obhpbbbbpbsbbo.',
		'.obbbbwwwwbbbbo.',
		'obbbbwwwwwwbbbbo',
		'obbwwwwwwwwwwbbo',
		'obwwwwwwwwwwwwbo',
		'obwwwwwwwwwwwwbo',
		'.owwwwwwwwwwwwo.',
		'..oowwwoowwwoo..',
		'....oo....oo....',
		'................',
	],
};

export const ENEMY_SPRITES: Record<EnemySpriteKey, PixelSprite> = {
	rattata: RATTATA,
	zubat: ZUBAT,
	geodude: GEODUDE,
	spheal: SPHEAL,
};

/**
 * Generate Phaser textures for every sprite key. Idempotent.
 *
 * Each texture is keyed by the sprite key and is SPRITE_PIXEL_SIZE × SPRITE_PIXEL_SIZE.
 * Phaser's `pixelArt: true` config keeps them crisp when scaled up to TILE_SIZE.
 */
export function generatePlayerSpriteTextures(scene: Phaser.Scene): void {
	const all: Record<string, PixelSprite> = { ...PLAYER_SPRITES, ...ENEMY_SPRITES };
	for (const [key, sprite] of Object.entries(all)) {
		if (scene.textures.exists(key)) continue;
		const tex = scene.textures.createCanvas(key, SPRITE_PIXEL_SIZE, SPRITE_PIXEL_SIZE);
		if (!tex) continue;
		const ctx = tex.getContext();
		ctx.clearRect(0, 0, SPRITE_PIXEL_SIZE, SPRITE_PIXEL_SIZE);
		for (let y = 0; y < SPRITE_PIXEL_SIZE; y++) {
			const row = sprite.rows[y] ?? '';
			for (let x = 0; x < SPRITE_PIXEL_SIZE; x++) {
				const ch = row[x] ?? '.';
				const color = sprite.palette[ch];
				if (!color) continue;
				ctx.fillStyle = color;
				ctx.fillRect(x, y, 1, 1);
			}
		}
		tex.refresh();
	}
}

