// 动物骨架：由若干“刚体部件”组成的一棵关节树。
// 每个部件是一块合并好的几何体（1~2 次绘制调用），挂在自己的关节节点上；动画只需要改关节的旋转/位移/缩放。
// 部件几何体按物种缓存，同一种动物的多只实例共享几何体。
import * as THREE from 'three';
import { Kit, hashStr, type V3 } from '../gfx/geo';
import { softMat, glowMat } from '../gfx/mat';

export type BuildFn = (k: Kit) => void;

export interface PartDef {
  name: string;
  parent: string | null;
  /** 关节在父部件坐标系中的位置 */
  pivot: V3;
  /** 静止姿态的旋转（欧拉角，XYZ 顺序） */
  rest: V3;
  build: BuildFn;
}

/** 物种建模时拿到的构建器：声明部件（必须先声明父部件，再声明子部件；第一个必须是 body） */
export interface RigBuilder {
  /**
   * @param name 部件名（动画片段通过它驱动这个关节）
   * @param parent 父部件名；根部件（body）传 null
   * @param pivot 关节在父部件坐标系中的位置
   * @param build 用 Kit 以“关节为原点”添加零件
   * @param rest 静止姿态旋转
   */
  part(name: string, parent: string | null, pivot: V3, build: BuildFn, rest?: V3): void;
}

interface PartGeo { main: THREE.BufferGeometry; glow: THREE.BufferGeometry | null }
const partDefs = new Map<string, PartDef[]>();
const partGeos = new Map<string, PartGeo>();

function defsOf(species: string): PartDef[] {
  const d = partDefs.get(species);
  if (!d) throw new Error('未知物种: ' + species + '（需要先 defineSpecies）');
  return d;
}
function geoOf(species: string, i: number, def: PartDef): PartGeo {
  const key = species + '#' + i;
  let g = partGeos.get(key);
  if (!g) {
    const k = new Kit(hashStr(key));
    def.build(k);
    g = k.build();
    partGeos.set(key, g);
  }
  return g;
}

/** 登记物种的部件表（几何体在首次实例化时构建并缓存） */
export function defineSpecies(species: string, build: (r: RigBuilder) => void) {
  const defs: PartDef[] = [];
  const names = new Set<string>();
  build({
    part(name, parent, pivot, fn, rest) {
      if (names.has(name)) throw new Error(species + ': 部件重名 ' + name);
      if (parent !== null && !names.has(parent)) throw new Error(species + ': 部件 ' + name + ' 的父部件 ' + parent + ' 尚未声明');
      names.add(name);
      defs.push({ name, parent, pivot, rest: rest ?? [0, 0, 0], build: fn });
    },
  });
  if (!names.has('body')) throw new Error(species + ': 必须有名为 body 的根部件');
  partDefs.set(species, defs);
}

/** 一只动物的模型实例（关节树 + 网格）。所有动物的面朝方向是 +Z，脚底在 y=0。 */
export class AnimalModel {
  /** 由 AI 控制：世界位置与朝向 */
  readonly root = new THREE.Group();
  /** 由动画控制：整体抬起 / 俯仰 / 侧倾 / 挤压 */
  readonly pivot = new THREE.Group();
  readonly joints: THREE.Group[] = [];
  readonly names: string[] = [];
  readonly index = new Map<string, number>();
  readonly restRot: Float32Array;
  readonly restPos: Float32Array;
  readonly species: string;

  constructor(species: string) {
    const defs = defsOf(species);
    this.species = species;
    this.root.name = 'animal:' + species;
    this.root.add(this.pivot);
    const n = defs.length;
    this.restRot = new Float32Array(n * 3);
    this.restPos = new Float32Array(n * 3);
    defs.forEach((d, i) => {
      const j = new THREE.Group();
      j.name = d.name;
      j.position.set(d.pivot[0], d.pivot[1], d.pivot[2]);
      j.rotation.set(d.rest[0], d.rest[1], d.rest[2]);
      (d.parent === null ? this.pivot : this.joints[this.index.get(d.parent) as number]).add(j);
      const geo = geoOf(species, i, d);
      const m = new THREE.Mesh(geo.main, softMat);
      m.castShadow = true;
      m.receiveShadow = true;
      j.add(m);
      if (geo.glow) j.add(new THREE.Mesh(geo.glow, glowMat));
      this.joints.push(j);
      this.names.push(d.name);
      this.index.set(d.name, i);
      this.restRot.set(d.rest, i * 3);
      this.restPos.set(d.pivot, i * 3);
    });
  }

  /** 统计复杂度（调试用） */
  get stats() {
    let verts = 0, meshes = 0;
    for (let i = 0; i < this.joints.length; i++) {
      const g = geoOf(this.species, i, defsOf(this.species)[i]);
      verts += (g.main?.attributes.position?.count ?? 0) + (g.glow?.attributes.position?.count ?? 0);
      meshes += g.glow ? 2 : 1;
    }
    return { parts: this.joints.length, meshes, verts };
  }
}
