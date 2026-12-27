/** Draws one picture out of many: each sample moves the light, the lens and the time a little. Together they give soft shadows, blur in motion and depth. */
import * as THREE from 'three';
import { HAIR, PART } from './animal';
/** Evenly spread numbers that never repeat, for sample i. */
const halton = (i: number, b: number) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
export interface Shot { cam: THREE.PerspectiveCamera; focus: THREE.Vector3; lens: number; /** Middle and half size of what the shadows must cover. */ mid: THREE.Vector3; wide: number }
export interface World { scene: THREE.Scene; /** Walls and ceiling: they stop the sun, not the soft light. */ walls: THREE.Object3D; set: (t: number) => Shot }
export const SUN = { dir: new THREE.Vector3(-0.5, 0.37, -0.92).normalize(), color: new THREE.Color('#ffc78f'), power: 8.6, soft: 0.03 }, SKY = { power: 3.0 }, LOOK = { exposure: 1.0, bloom: 0.085 };
export class Picture {
  r: THREE.WebGLRenderer; private one: THREE.WebGLRenderTarget; private sum: THREE.WebGLRenderTarget; private glare: THREE.WebGLRenderTarget; private light = new THREE.DirectionalLight(0xffffff, 1); private tri: THREE.Mesh; private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private add: THREE.ShaderMaterial; private last: THREE.ShaderMaterial; private stage = new THREE.Scene(); private copy: THREE.ShaderMaterial; private bounce = new THREE.HemisphereLight('#a9c4d6', '#8a6b52', 0);
  constructor(canvas: HTMLCanvasElement, public w: number, public h: number) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.autoClear = true; r.getContext().getExtension('EXT_float_blend');
    this.one = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); this.sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false }); this.glare = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const l = this.light; l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.012; 
    const vs = 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'; this.add = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 u; void main(){gl_FragColor=vec4(min(texture2D(a,u).rgb,vec3(40.))*k,1.);}', uniforms: { a: { value: null }, k: { value: 1 } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false });
    this.copy = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'uniform sampler2D a; varying vec2 u; void main(){vec3 c=texture2D(a,u).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.9,2.6,l),1.);}', uniforms: { a: { value: null } }, depthTest: false, toneMapped: false });
    this.last = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { a: { value: null }, b: { value: null }, e: { value: 1 }, g: { value: 0 }, asp: { value: w / h } }, depthTest: false, toneMapped: false, fragmentShader: `uniform sampler2D a,b; uniform float e,g,asp; varying vec2 u;
      vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      void main(){ vec3 c=texture2D(a,u).rgb; vec3 s=vec3(0.); float n=0.; for(float l=1.;l<7.;l++){ float q=1./(1.+.25*l); for(int i=0;i<4;i++){ vec2 o=(vec2(i%2,i/2)-.5)*pow(2.,l)*1.1/vec2(textureSize(b,0)); s+=textureLod(b,u+o,l).rgb*q; n+=q; } } c+=s/n*g*6.; c*=e; vec2 d=(u-.5)*vec2(min(asp,1.4),1.); c*=1.-.42*smoothstep(.25,1.,dot(d,d)*1.9);
        c=aces(c); float y=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(y),c,1.1); c=mix(c,c*vec3(.93,1.0,1.045)+vec3(0.,.004,.008),1.-smoothstep(0.,.45,y)); c=pow(clamp(c,0.,1.),vec3(1./2.2)); float r=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(r-.5)/255.,1.); }` });
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)), this.add); this.tri.frustumCulled = false; this.stage.add(this.tri);
  }
  private world!: World;
  use(world: World, glowing: Picture['glowing']) { this.world = world; this.glowing = glowing; world.scene.add(this.light, this.light.target, this.bounce); }
  private quad(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.tri.material = m; this.r.setRenderTarget(to); this.r.render(this.stage, this.flat); }
  /** t is in pictures. `open` is how much of one picture the shutter stays open. */
  draw(t: number, suns: number, skies: number, open = 0.55) {
    const { r, light: L, world } = this, N = suns + skies, old = new THREE.Vector3(), rnd = (i: number, b: number) => halton(i, b); r.setRenderTarget(this.sum); r.setClearColor(0, 1); r.clear();
    PART.value = 1 / N;
    for (let i = 0; i < N; i++) {
      const sun = i < suns, k = sun ? i : i - suns, n = sun ? suns : skies, s = this.world.set(t + (((k + 0.5) / n) - 0.5) * open), cam = s.cam; HAIR.value = 0.04 + 0.96 * ((k * 0.618034 + 0.13) % 1);
      const a = rnd(k, 2) * Math.PI * 2, q = Math.sqrt(rnd(k, 3)) * s.lens; old.copy(cam.position); cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; cam.position.x += (e[0] * Math.cos(a) + e[4] * Math.sin(a)) * q; cam.position.y += (e[1] * Math.cos(a) + e[5] * Math.sin(a)) * q; cam.position.z += (e[2] * Math.cos(a) + e[6] * Math.sin(a)) * q;
      // The lens moves, the plane in focus stays where it is.
      const inv = cam.matrixWorld.clone().invert(), f = s.focus.clone().applyMatrix4(inv), z = Math.max(0.3, -f.z), near = cam.near / z, dx = -Math.cos(a) * q * near, dy = -Math.sin(a) * q * near, h = Math.tan((cam.fov * Math.PI) / 360) * cam.near, w = h * cam.aspect, jx = ((rnd(k, 5) - 0.5) * 2 * w) / this.w, jy = ((rnd(k, 7) - 0.5) * 2 * h) / this.h;
      cam.projectionMatrix.makePerspective(-w + dx + jx, w + dx + jx, h + dy + jy, -h + dy + jy, cam.near, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const dir = new THREE.Vector3(); world.walls.traverse(o => { if (o.userData.wall) o.castShadow = sun; });
      if (sun) { const b = rnd(k, 11) * Math.PI * 2, c = Math.sqrt(rnd(k, 13)) * SUN.soft; dir.copy(SUN.dir).add(new THREE.Vector3(Math.cos(b) * c, Math.sin(b * 1.7) * c, Math.sin(b) * c)).normalize(); L.color.copy(SUN.color); L.intensity = SUN.power / n; this.bounce.intensity = 0; }
      else { const u = rnd(k, 2), v = rnd(k, 3), y = Math.sqrt(1 - u * 0.94), p = v * Math.PI * 2, x = Math.sqrt(1 - y * y); dir.set(Math.cos(p) * x, y, Math.sin(p) * x); // brighter and cooler from the windows, warmer and dimmer from the room
        const win = THREE.MathUtils.smoothstep(-dir.z, -0.3, 0.8), top = THREE.MathUtils.smoothstep(y, 0.6, 1), front = THREE.MathUtils.smoothstep(dir.z, -0.1, 0.75) * (1 - 0.55 * top); L.color.set('#d9b48f').lerp(new THREE.Color('#9fc6e6'), win * 0.85).lerp(new THREE.Color('#ffe3bd'), top * 0.5).lerp(new THREE.Color('#fff1df'), front * 0.8); L.intensity = (SKY.power * (0.7 + 0.6 * win + 0.3 * top + 1.5 * front)) / n; this.bounce.intensity = 0.62 / n; }
      const W = s.wide * (sun ? 1.25 : 1); L.target.position.copy(s.mid); L.position.copy(s.mid).addScaledVector(dir, 14); L.target.updateMatrixWorld(); const c = L.shadow.camera; c.left = c.bottom = -W; c.right = c.top = W; c.near = 0.5; c.far = 26; c.updateProjectionMatrix();
      this.sky(sun ? 1 / n : 0); r.setRenderTarget(this.one); r.setClearColor(0, 1); r.clear(); r.render(world.scene, cam); this.add.uniforms.a.value = this.one.texture; r.autoClear = false; this.quad(this.add, this.sum); r.autoClear = true; cam.position.copy(old);
    }
    this.copy.uniforms.a.value = this.sum.texture; this.quad(this.copy, this.glare); const l = this.last.uniforms; l.a.value = this.sum.texture; l.b.value = this.glare.texture; l.e.value = LOOK.exposure; l.g.value = LOOK.bloom; this.quad(this.last, null);
  }
  /** Things that shine by themselves are only added in the sun passes. */
  glowing: { m: THREE.MeshBasicMaterial; base: THREE.Color }[] = [];
  private sky(k: number) { for (const g of this.glowing) g.m.color.copy(g.base).multiplyScalar(k); }
  pixels() { const g = this.r.getContext(), b = new Uint8Array(this.w * this.h * 4); this.r.setRenderTarget(null); g.readPixels(0, 0, this.w, this.h, g.RGBA, g.UNSIGNED_BYTE, b); return b; }
}
