// 共享材质。softMat = 哑光 Lambert + 柔和边缘光（避免塑料高光）；glowMat = 发光通道（灯罩/窗户，夜晚变亮）。
import * as THREE from 'three';
import type { ItemGeo } from './geo';

export const gfxUniforms = {
  uRimColor: { value: new THREE.Color(0xfff4e0) },
  uRimStrength: { value: 0.16 },
  /** 0 = 白天, 1 = 夜晚（驱动发光通道） */
  uNight: { value: 0 },
};

function patchRim(mat: THREE.MeshLambertMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = gfxUniforms.uRimColor;
    shader.uniforms.uRimStrength = gfxUniforms.uRimStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;')
      .replace(
        '#include <opaque_fragment>',
        'float rimF = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0);\n' +
        'outgoingLight += uRimColor * rimF * uRimStrength * (0.4 + 0.6 * saturate(normal.y * 0.5 + 0.5));\n' +
        '#include <opaque_fragment>',
      );
  };
  mat.customProgramCacheKey = () => 'soft-rim-v1';
  return mat;
}

/** 主材质。双面渲染：镜像/负缩放/旋转体轮廓顺序写反都不会出现“破洞” */
export const softMat = patchRim(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));

const GLOW_VS = [
  'attribute float aGlass;',
  'varying vec3 vColor;',
  'varying float vGlass;',
  'void main() {',
  '  vColor = color; vGlass = aGlass;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');
const GLOW_FS = [
  'uniform float uNight;',
  'uniform vec3 uDayGlass;',
  'varying vec3 vColor;',
  'varying float vGlass;',
  'void main() {',
  '  vec3 day = mix(vColor * 0.92, uDayGlass * (0.85 + 0.15 * vColor.g), vGlass);',
  '  vec3 night = vColor * vec3(1.5, 1.38, 1.02);',
  '  gl_FragColor = vec4(mix(day, night, uNight), 1.0);',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

/** 发光通道：灯罩白天是自身颜色、夜晚提亮；玻璃（aGlass=1）白天是淡蓝、夜晚透出暖光 */
export const glowMat = new THREE.ShaderMaterial({
  vertexColors: true,
  uniforms: { uNight: gfxUniforms.uNight, uDayGlass: { value: new THREE.Color(0xa9d8f2) } },
  vertexShader: GLOW_VS,
  fragmentShader: GLOW_FS,
});
/** 半透明水面/玻璃用 */
export const glassMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false });

/** 根据夜晚程度刷新发光材质 */
export function setNight(n: number) {
  gfxUniforms.uNight.value = n;
}

export function makeItemMesh(geo: ItemGeo, opts: { castShadow?: boolean; receiveShadow?: boolean } = {}) {
  const g = new THREE.Group();
  const main = new THREE.Mesh(geo.main, softMat);
  main.castShadow = opts.castShadow ?? true;
  main.receiveShadow = opts.receiveShadow ?? true;
  g.add(main);
  if (geo.glow) {
    const glow = new THREE.Mesh(geo.glow, glowMat);
    glow.castShadow = false; glow.receiveShadow = false;
    g.add(glow);
  }
  return g;
}
