// 统一调色板：温暖、柔和、略带奶油感的卡通色。所有模型只从这里取色，保证整体视觉统一。
import * as THREE from 'three';

export const C = {
  // ---- 草木 ----
  grass: 0x8ccf63, grassLight: 0xa9e07a, grassDark: 0x6db653,
  leaf: 0x62b84a, leafLight: 0x93d866, leafDark: 0x3f9440, leafDeep: 0x2f7a45,
  moss: 0x7fae4e, olive: 0x9aa84f, lime: 0xc5e86a,
  autumn: 0xf08a3c, autumnLight: 0xffb347, autumnRed: 0xd9532f, autumnGold: 0xf6c445, autumnBrown: 0xb5622f,
  sakura: 0xffb7cf, sakuraLight: 0xffd6e3, sakuraDark: 0xf58fb0,
  pine: 0x3d8a5c, pineDark: 0x2c6b4f, pineLight: 0x5aa870,
  bamboo: 0x8fcf6a, bambooDark: 0x5fae52,
  snow: 0xf4f8fc, snowShade: 0xd5e3f2, ice: 0xa9dcf5, iceLight: 0xd6f1ff, iceDark: 0x7fbfe6,
  // ---- 木石土沙 ----
  trunk: 0x9b6b47, trunkDark: 0x7d5236, wood: 0xcf9a63, woodLight: 0xe8bd86, woodDark: 0xa87443, woodRed: 0xb5653f, woodPale: 0xf0d9b5, woodWhite: 0xfaf3e6,
  stone: 0xbdb7ad, stoneLight: 0xd9d4cb, stoneDark: 0x948f88, rock: 0xa7a39c, slate: 0x7c8794, pebble: 0xcfc9bd,
  sand: 0xf5e4b5, sandDark: 0xe6cd96, soil: 0xb98a5e, soilDark: 0x94683f, mud: 0x8a6a4c,
  // ---- 花卉 ----
  red: 0xee5f55, coral: 0xff8a6b, pink: 0xff9dbb, rose: 0xf46f94, orange: 0xffa23f, yellow: 0xffd84a, lemon: 0xfff08a,
  purple: 0xb187f0, violet: 0x8b6fe0, lavender: 0xcbb7f7, blue: 0x6aa9f5, sky: 0x9bd0ff, cyan: 0x7fdde8, white: 0xfffaf0, cream: 0xfff0d2,
  // ---- 建筑 ----
  wall: 0xfff3df, wallWarm: 0xf8e2bd, wallPink: 0xfde0d6, wallBlue: 0xdcecf8, wallGreen: 0xe1f0d5, brick: 0xd9896a, brickDark: 0xb96a50,
  roofRed: 0xe06a55, roofBlue: 0x6b9bd8, roofGreen: 0x77b877, roofPurple: 0x9a82cf, roofYellow: 0xf0bd4a, roofBrown: 0xb37b52, roofGray: 0x8d97a6, roofTeal: 0x5fb7b0, roofPink: 0xf08fa8,
  glass: 0xbfe6f7, glassDark: 0x8fc7e6,
  door: 0xb8734a, doorTeal: 0x4fa6a0, doorBlue: 0x5b8fd0, doorRed: 0xd9634f,
  // ---- 金属 ----
  iron: 0x59616e, ironLight: 0x7f8896, gold: 0xf6c544, goldDark: 0xd99b2b, silver: 0xd3dae2, copper: 0xd28a5a, bronze: 0xa97c4f,
  // ---- 动物 ----
  furWhite: 0xfff8ee, furCream: 0xf6e3c5, furTan: 0xd9a877, furBrown: 0x9c6b48, furDark: 0x5e4334, furGray: 0xb9b3ad, furOrange: 0xf29a4a, furBlack: 0x3b3a40,
  pinkEar: 0xffb3c1, blush: 0xff9aa8, beak: 0xffb347, nose: 0x4a3a36, eye: 0x2e2630,
  // ---- 布料 ----
  cloth: 0xf7efe2, clothRed: 0xe8705f, clothBlue: 0x79a8e0, clothGreen: 0x8fcf8a, clothYellow: 0xf7d35c, clothPink: 0xf7a8bd, clothPurple: 0xb39ddb,
  // ---- 杂项 ----
  candle: 0xfff2c9, flame: 0xffc34d, lantern: 0xffe9a8, charcoal: 0x4b4b52, rubber: 0x3f434a, water: 0x74d4ea, waterDeep: 0x45a8d8,
  black: 0x33313a, shadow: 0x5a5670,
} as const;
export type PaletteName = keyof typeof C;

/** 调色：amt>0 提亮（向白），amt<0 压暗（向黑）。返回 THREE.Color，可直接传给 Kit */
export function shade(c: number, amt: number): THREE.Color {
  const col = new THREE.Color(c);
  if (amt >= 0) col.lerp(new THREE.Color(0xffffff), amt);
  else col.lerp(new THREE.Color(0x3a2f45), -amt);
  return col;
}
