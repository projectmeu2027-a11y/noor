import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { getSpeechState, subscribeSpeechState } from "@/lib/audio";
import { getNoorStateSpec, type NoorState } from "@/lib/noor-states";
import { cn } from "@/lib/utils";

const NOOR_HERO_REF = "/assets/aistudio/8371ac85-8ec9-4793-816b-236f34ea7b5a_bc909f91.png";

/** Imperative API exposed via ref and onReady for direct state & lip-sync control. */
export interface Noor3DCharacterHandle {
  setNoorState: (state: NoorState) => void;
  setSpeaking: (speaking: boolean) => void;
  getState: () => NoorState;
  resetCamera: () => void;
}

export interface Noor3DCharacterProps {
  state: NoorState;
  speaking?: boolean | undefined;
  interactive?: boolean | undefined;
  /** Smoothly return transient emotion states to `idle` after their animation finishes. */
  autoReturnToIdle?: boolean | undefined;
  onStateChange?: ((state: NoorState) => void) | undefined;
  onReady?: ((api: Noor3DCharacterHandle) => void) | undefined;
  heightClassName?: string | undefined;
  className?: string | undefined;
}

/** Transient emotion durations (seconds) before returning smoothly to idle. */
const TRANSIENT_STATE_DURATIONS: Partial<Record<NoorState, number>> = {
  greeting: 3.8,
  happy: 3.6,
  excited: 4.0,
  surprised: 2.8,
  encouraging: 3.6,
  incorrect: 3.2,
  hint: 3.6,
  celebrate: 4.8,
  goodbye: 3.8,
};

// Pre-allocated scratch vectors (zero per-frame GC allocations)
const _shadowScaleVec = new THREE.Vector3();
const _defaultCamPos = new THREE.Vector3(0, 1.58, 5.35);
const _defaultTarget = new THREE.Vector3(0, 1.23, 0);

function detectSoftwareGl(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function canCreateWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// High-fidelity procedural textures matched to the exact hero close-up image
// ---------------------------------------------------------------------------

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(72, 42, 112, 0.28)");
    grad.addColorStop(0.55, "rgba(72, 42, 112, 0.11)");
    grad.addColorStop(1, "rgba(72, 42, 112, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Delicate radial clay-sculpted feather groove bump map for forehead & body. */
function createFineFeatherBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 480; i++) {
      const x = (i * 29) % size;
      const y = (i * 53) % size;
      const len = 14 + (i % 16);
      ctx.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.065)" : "rgba(0,0,0,0.065)";
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ((i % 3) - 1) * 1.5, y + len);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** Vivid orchid-to-soft-lavender gradient for back wing mantle & shoulders. */
function createOrchidGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#B775EB");
    grad.addColorStop(0.55, "#A862DE");
    grad.addColorStop(1.0, "#8E49C9");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 8; x < 256; x += 10) {
      ctx.strokeStyle = x % 20 === 0 ? "rgba(255,255,255,0.1)" : "rgba(95,38,145,0.08)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + Math.sin(x * 0.08) * 4, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Smooth orchid-lavender outer flight feather gradient matching close-up. */
function createFlightFeatherTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#BA78EC");
    grad.addColorStop(0.55, "#A258DC");
    grad.addColorStop(1.0, "#853FC0");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Exact close-up eye texture: huge glossy dark pupil + vivid royal-purple iris halo. */
function createEyeIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Vivid royal-purple outer iris ring
    const irisGrad = ctx.createRadialGradient(cx, cy + 12, 46, cx, cy, size * 0.5);
    irisGrad.addColorStop(0.0, "#0D0714");
    irisGrad.addColorStop(0.52, "#190C28");
    irisGrad.addColorStop(0.68, "#5A219B");
    irisGrad.addColorStop(0.84, "#7A34C2");
    irisGrad.addColorStop(0.95, "#3E146B");
    irisGrad.addColorStop(1.0, "#240B42");
    ctx.fillStyle = irisGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle soft lilac bottom iris glow
    const lowerGlow = ctx.createRadialGradient(cx, cy + 72, 6, cx, cy + 68, 66);
    lowerGlow.addColorStop(0.0, "rgba(180, 114, 244, 0.55)");
    lowerGlow.addColorStop(1.0, "rgba(180, 114, 244, 0)");
    ctx.fillStyle = lowerGlow;
    ctx.fillRect(0, 0, size, size);

    // Huge glossy black pupil center
    ctx.fillStyle = "#0E0715";
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 72, 0, Math.PI * 2);
    ctx.fill();

    // Big crisp upper-right catchlight
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(cx + 42, cy - 42, 24, 20, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Tiny lower-left sparkle dot
    ctx.beginPath();
    ctx.arc(cx - 46, cy + 40, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Ultra-soft feathered rosy blush matching close-up cheeks. */
function createBlushTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, "rgba(248, 162, 198, 0.62)");
    grad.addColorStop(0.55, "rgba(248, 184, 210, 0.28)");
    grad.addColorStop(1.0, "rgba(248, 184, 210, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft vinyl ribbed gold tassel lathe profile matching the smooth bell in close-up. */
function createTasselBellGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.052, -0.05),
    new THREE.Vector2(0.072, -0.14),
    new THREE.Vector2(0.095, -0.25),
    new THREE.Vector2(0.106, -0.32),
    new THREE.Vector2(0.088, -0.34),
    new THREE.Vector2(0.0, -0.32),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

/** A continuous rounded facial mask, rather than three visibly intersecting spheres. */
function createFacialDiscGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.265);
  shape.bezierCurveTo(-0.15, 0.46, -0.39, 0.48, -0.54, 0.29);
  shape.bezierCurveTo(-0.68, 0.10, -0.66, -0.16, -0.46, -0.29);
  shape.bezierCurveTo(-0.27, -0.42, 0.27, -0.42, 0.46, -0.29);
  shape.bezierCurveTo(0.66, -0.16, 0.68, 0.10, 0.54, 0.29);
  shape.bezierCurveTo(0.39, 0.48, 0.15, 0.46, 0, 0.265);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.035,
    bevelSegments: 8,
    curveSegments: 32,
  });
  const positions = geometry.attributes['position'];
  if (positions) {
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const bulge = Math.max(0, 1 - (x / 0.68) ** 2) * Math.max(0, 1 - ((y + 0.02) / 0.5) ** 2);
      positions.setZ(i, positions.getZ(i) + bulge * 0.065);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Rounded plump pillowy feather lobe geometry (smooth clay vinyl bevels!). */
function createPillowyFeatherGeometry(
  width: number,
  length: number,
  depth: number,
): THREE.LatheGeometry {
  const profile = new THREE.SplineCurve([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(width * 0.36, -length * 0.08),
    new THREE.Vector2(width * 0.5, -length * 0.3),
    new THREE.Vector2(width * 0.44, -length * 0.6),
    new THREE.Vector2(width * 0.25, -length * 0.88),
    new THREE.Vector2(0, -length),
  ]);
  const geometry = new THREE.LatheGeometry(profile.getPoints(32), 28);
  geometry.scale(1, 1, depth * 2.4 / width);
  geometry.computeVertexNormals();
  return geometry;
}

/** Thick rounded-corner square mortarboard matching close-up cap silhouette. */
function createRoundedSquareBoardGeometry(
  size: number,
  radius: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const h = size / 2;
  const r = Math.min(radius, h * 0.35);
  const shape = new THREE.Shape();
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h);
  shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r);
  shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h);
  shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r);
  shape.quadraticCurveTo(-h, -h, -h + r, -h);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.028,
    bevelSegments: 5,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

function createBookCoverTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#7B31BA";
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = "#FFC01A";
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 220, 284);
    ctx.fillStyle = "#FFF9EC";
    ctx.font = 'bold 68px "Cairo", "Tajawal", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 155);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

interface NoorRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  wingLeft: THREE.Group;
  wingRight: THREE.Group;
  footLeft: THREE.Group;
  footRight: THREE.Group;
  beakUpper: THREE.Group;
  beakLower: THREE.Group;
  lidLeft: THREE.Mesh;
  lidRight: THREE.Mesh;
  eyeLeftGroup: THREE.Group;
  eyeRightGroup: THREE.Group;
  pupilLeft: THREE.Group;
  pupilRight: THREE.Group;
  browLeft: THREE.Mesh;
  browRight: THREE.Mesh;
  happyArcLeft: THREE.Mesh;
  happyArcRight: THREE.Mesh;
  tasselPivot: THREE.Group;
  tailGroup: THREE.Group;
  scarfCollarPivot: THREE.Group;
  propBook: THREE.Group;
  propStar: THREE.Group;
  propTrophy: THREE.Group;
  propHeadphones: THREE.Group;
  sparkles: THREE.Group;
}

function buildNoorRig(renderer: THREE.WebGLRenderer): NoorRig {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const featherBump = createFineFeatherBumpTexture();
  featherBump.anisotropy = maxAniso;
  const orchidTex = createOrchidGradientTexture();
  orchidTex.anisotropy = maxAniso;
  const flightTex = createFlightFeatherTexture();
  flightTex.anisotropy = maxAniso;
  const irisTex = createEyeIrisTexture();
  irisTex.anisotropy = maxAniso;
  const blushTex = createBlushTexture();

  // Exact vivid orchid-lavender & clean ivory vinyl-clay palette from close-up
  const matOrchid = new THREE.MeshPhysicalMaterial({
    color: 0xb672ea,
    bumpMap: featherBump,
    bumpScale: 0.01,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xf6e6ff),
    sheenRoughness: 0.6,
  });
  const matOrchidFlank = new THREE.MeshPhysicalMaterial({
    color: 0xa458dc,
    roughness: 0.6,
    metalness: 0.0,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xeed4ff),
  });
  const matMantle = new THREE.MeshPhysicalMaterial({
    map: orchidTex,
    bumpMap: featherBump,
    bumpScale: 0.012,
    roughness: 0.64,
    metalness: 0.0,
    sheen: 0.42,
    sheenColor: new THREE.Color(0xf5e8ff),
  });
  const matWingTip = new THREE.MeshPhysicalMaterial({
    map: flightTex,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.48,
    sheenColor: new THREE.Color(0xf1dcff),
  });
  const matCapPurple = new THREE.MeshPhysicalMaterial({
    color: 0x7b31ba,
    roughness: 0.52,
    metalness: 0.02,
    sheen: 0.36,
    sheenColor: new THREE.Color(0xd5a4ff),
  });
  const matScarfPurple = new THREE.MeshPhysicalMaterial({
    color: 0x8a36c8,
    roughness: 0.56,
    metalness: 0.02,
    sheen: 0.44,
    sheenColor: new THREE.Color(0xe6b8ff),
  });
  const matWhite = new THREE.MeshPhysicalMaterial({
    color: 0xfdfbff,
    bumpMap: featherBump,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.0,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffffff),
  });
  const matVinylGold = new THREE.MeshPhysicalMaterial({
    color: 0xffc01a,
    roughness: 0.32,
    metalness: 0.14,
    clearcoat: 0.28,
    clearcoatRoughness: 0.38,
  });
  const matRichGold = new THREE.MeshStandardMaterial({
    color: 0xf6bc24,
    roughness: 0.22,
    metalness: 0.78,
  });
  const matYellowFeet = new THREE.MeshPhysicalMaterial({
    color: 0xffb71c,
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.18,
    clearcoatRoughness: 0.45,
  });
  const matBeak = new THREE.MeshPhysicalMaterial({
    color: 0xffb81d,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.22,
    clearcoatRoughness: 0.4,
  });
  const matBeakInner = new THREE.MeshStandardMaterial({
    color: 0x5c1926,
    roughness: 0.8,
  });
  const matTongue = new THREE.MeshStandardMaterial({
    color: 0xe66e80,
    roughness: 0.52,
  });
  const matGlasses = new THREE.MeshPhysicalMaterial({
    color: 0x5a278f,
    roughness: 0.28,
    metalness: 0.12,
    clearcoat: 0.35,
  });
  const matGlassLens = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.0,
    transparent: true,
    opacity: 0.12,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const matSclera = new THREE.MeshPhysicalMaterial({
    color: 0xfefdff,
    roughness: 0.18,
    clearcoat: 0.6,
  });
  const matIris = new THREE.MeshPhysicalMaterial({
    map: irisTex,
    roughness: 0.04,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const matBrow = new THREE.MeshStandardMaterial({
    color: 0x58248c,
    roughness: 0.48,
  });
  const matEyeArc = new THREE.MeshStandardMaterial({
    color: 0x260c42,
    roughness: 0.36,
  });
  const matBlush = new THREE.MeshBasicMaterial({
    map: blushTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.86,
  });

  // Shared geometries across repeating sculpted parts
  const geoToe = new THREE.CapsuleGeometry(0.066, 0.185, 8, 16);
  const geoAnkle = new THREE.CylinderGeometry(0.072, 0.088, 0.19, 16);
  const geoBellyPetal = createPillowyFeatherGeometry(0.205, 0.23, 0.065);
  const geoTailPetal = createPillowyFeatherGeometry(0.19, 0.25, 0.07);
  const geoCheekPillow = createPillowyFeatherGeometry(0.2, 0.24, 0.085);
  const geoShoulderLobe = createPillowyFeatherGeometry(0.24, 0.32, 0.095);
  const geoMidWhiteLobe = createPillowyFeatherGeometry(0.205, 0.34, 0.09);
  const geoFlightLobe = createPillowyFeatherGeometry(0.19, 0.42, 0.085);
  const geoBlush = new THREE.PlaneGeometry(0.27, 0.17);
  const geoSclera = new THREE.SphereGeometry(0.202, 28, 22);
  const geoIris = new THREE.CircleGeometry(0.164, 48);
  const geoLid = new THREE.SphereGeometry(0.21, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.68);
  const geoHappyArc = new THREE.TorusGeometry(0.118, 0.025, 10, 24, Math.PI);
  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.115, -0.015, 0),
    new THREE.Vector3(-0.055, 0.038, 0),
    new THREE.Vector3(0.035, 0.044, 0),
    new THREE.Vector3(0.105, 0.007, 0),
  ]);
  const geoBrowArc = new THREE.TubeGeometry(browCurve, 24, 0.018, 12, false);
  const geoRim = new THREE.TorusGeometry(0.258, 0.029, 18, 48);
  const geoLens = new THREE.CircleGeometry(0.244, 36);
  const geoHinge = new THREE.BoxGeometry(0.06, 0.064, 0.056);
  const geoTemple = new THREE.BoxGeometry(0.032, 0.044, 0.44);
  const geoBookCover = new THREE.BoxGeometry(0.46, 0.56, 0.05);
  const geoTrophyHandle = new THREE.TorusGeometry(0.09, 0.02, 8, 16, Math.PI);
  const geoHpCup = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20);
  const geoHpCushion = new THREE.TorusGeometry(0.13, 0.04, 10, 20);

  const root = new THREE.Group();

  // ---- Plump Golden-Yellow 3-Toe Feet (closer stance, flush at y = 0) ----
  const buildFoot = (side: -1 | 1) => {
    const foot = new THREE.Group();
    foot.position.set(side * 0.24, 0.0, 0.04);
    foot.scale.set(1.22, 1.12, 1.26);

    const toeAngles = [-0.52, 0.0, 0.48];
    const toeScales = [0.96, 1.1, 0.9];
    for (let i = 0; i < 3; i++) {
      const toe = new THREE.Mesh(geoToe, matYellowFeet);
      toe.scale.set(1.06, toeScales[i]!, 0.88);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = -toeAngles[i]! * side;
      toe.position.set(
        Math.sin(toeAngles[i]! * side) * 0.132,
        0.058,
        0.092 + Math.cos(toeAngles[i]!) * 0.036,
      );
      toe.castShadow = true;
      toe.receiveShadow = true;
      foot.add(toe);
    }

    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), matYellowFeet);
    heel.scale.set(1.08, 0.68, 1.1);
    heel.position.set(0, 0.064, -0.02);
    heel.castShadow = true;
    foot.add(heel);

    const ankle = new THREE.Mesh(geoAnkle, matYellowFeet);
    ankle.position.set(0, 0.15, -0.015);
    ankle.castShadow = true;
    foot.add(ankle);

    return foot;
  };
  const footLeft = buildFoot(-1);
  const footRight = buildFoot(1);
  root.add(footLeft, footRight);

  // ---- Body Pivot (vivid purple side flanks + plump pillowy white belly!) ----
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.7;
  root.add(bodyPivot);

  // Outer torso in vivid orchid-purple so the signature purple side flanks appear beside the belly!
  const torsoPoints = [
    new THREE.Vector2(0.0, -0.54),
    new THREE.Vector2(0.32, -0.52),
    new THREE.Vector2(0.56, -0.35),
    new THREE.Vector2(0.65, -0.08),
    new THREE.Vector2(0.6, 0.2),
    new THREE.Vector2(0.46, 0.44),
    new THREE.Vector2(0.0, 0.5),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPoints, 42), matOrchidFlank);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Wide plump warm ivory belly pad leaving vivid purple side flanks visible on left & right!
  const bellyPad = new THREE.Mesh(new THREE.SphereGeometry(0.535, 36, 28), matWhite);
  bellyPad.scale.set(0.95, 1.0, 0.76);
  bellyPad.position.set(0, -0.095, 0.285);
  bellyPad.receiveShadow = true;
  bodyPivot.add(bellyPad);

  // Bottom rounded white tummy cap matching underside & between-feet rim
  const bellyBottom = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), matWhite);
  bellyBottom.scale.set(1.02, 0.65, 0.96);
  bellyBottom.position.set(0, -0.305, 0.08);
  bodyPivot.add(bellyBottom);

  // Pillowy overlapping scalloped white belly feather rows (soft wavy arc!)
  const bellyRows = [
    { y: 0.25, count: 4, radius: 0.61, scale: 1.05 },
    { y: 0.07, count: 5, radius: 0.67, scale: 1.05 },
    { y: -0.12, count: 4, radius: 0.62, scale: 1.04 },
    { y: -0.28, count: 3, radius: 0.48, scale: 0.86 },
  ];
  for (const row of bellyRows) {
    for (let i = 0; i < row.count; i++) {
      const frac = row.count === 1 ? 0 : i / (row.count - 1) - 0.5;
      const angle = frac * 1.18;
      const arcDrop = Math.cos(frac * Math.PI) * 0.04;
      const petal = new THREE.Mesh(geoBellyPetal, matWhite);
      petal.scale.setScalar(row.scale);
      petal.position.set(
        Math.sin(angle) * row.radius,
        row.y - arcDrop,
        Math.cos(angle) * row.radius + 0.04,
      );
      petal.rotation.y = angle;
      petal.rotation.x = 0.26;
      petal.receiveShadow = true;
      bodyPivot.add(petal);
    }
  }

  // Soft purple-to-lavender back mantle wrapping smoothly behind shoulders
  const backMantle = new THREE.Mesh(
    new THREE.SphereGeometry(0.63, 32, 24, Math.PI * 0.14, Math.PI * 0.72, 0.2, Math.PI * 0.62),
    matMantle,
  );
  backMantle.rotation.y = Math.PI;
  backMantle.scale.set(1.05, 0.95, 1.02);
  backMantle.position.set(0, 0.08, -0.04);
  backMantle.castShadow = true;
  backMantle.receiveShadow = true;
  bodyPivot.add(backMantle);

  // Feather mantle wraps the back; its scalloped edge remains visible when orbiting.
  for (const row of [{ y: 0.31, count: 9, length: 1.25 }, { y: 0.03, count: 8, length: 1.05 }]) {
    for (let i = 0; i < row.count; i++) {
      const angle = Math.PI + (i / (row.count - 1) - 0.5) * 2.25;
      const feather = new THREE.Mesh(geoShoulderLobe, matMantle);
      feather.scale.set(0.9, row.length, 1);
      feather.position.set(Math.sin(angle) * 0.60, row.y, Math.cos(angle) * 0.59);
      feather.rotation.y = angle;
      feather.rotation.x = 0.18;
      feather.castShadow = true;
      feather.receiveShadow = true;
      bodyPivot.add(feather);
    }
  }

  // Fluffy rounded white tail tuft peeking out cleanly at lower back
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.34, -0.45);
  for (let i = -1; i <= 1; i++) {
    const tuft = new THREE.Mesh(geoTailPetal, matWhite);
    tuft.position.set(i * 0.14, 0.06, -0.06 + Math.abs(i) * 0.02);
    tuft.rotation.y = Math.PI + i * 0.3;
    tuft.rotation.x = 0.42;
    tuft.scale.set(1.05, i === 0 ? 1.08 : 0.92, 1.0);
    tuft.castShadow = true;
    tailGroup.add(tuft);
  }
  bodyPivot.add(tailGroup);

  // ---- Plush Velvety Double-Fold Purple Scarf ----
  const scarfCollarPivot = new THREE.Group();
  scarfCollarPivot.position.set(0, 0.415, 0.02);

  const scarfMain = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.125, 22, 48), matScarfPurple);
  scarfMain.scale.set(1.12, 0.96, 0.92);
  scarfMain.rotation.x = Math.PI / 2 + 0.05;
  scarfMain.castShadow = true;
  scarfMain.receiveShadow = true;
  scarfCollarPivot.add(scarfMain);

  // Soft wide draped U-fold bib across the chest matching exact close-up!
  const scarfFoldCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 0.02, 0.2),
    new THREE.Vector3(-0.22, -0.14, 0.49),
    new THREE.Vector3(0.0, -0.21, 0.54),
    new THREE.Vector3(0.24, -0.14, 0.49),
    new THREE.Vector3(0.46, 0.02, 0.2),
  ]);
  const scarfFold = new THREE.Mesh(
    new THREE.TubeGeometry(scarfFoldCurve, 32, 0.105, 18, false),
    matScarfPurple,
  );
  scarfFold.castShadow = true;
  scarfFold.receiveShadow = true;
  scarfCollarPivot.add(scarfFold);
  bodyPivot.add(scarfCollarPivot);

  // ---- Sculpted 3-Layer Pillowy Wings (exact vivid orchid / crisp white / violet tips) ----
  const buildWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.47, 0.23, 0.0);

    // Solid inner cushion so zero gap shows from any orbit angle
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), matOrchid);
    core.scale.set(0.54, 1.36, 1.12);
    core.position.set(side * 0.16, -0.25, -0.04);
    core.rotation.z = side * 0.36;
    core.rotation.y = -side * 0.2;
    core.castShadow = true;
    pivot.add(core);

    // Layer 1: Vivid soft orchid-lavender shoulder scallops
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const lobe = new THREE.Mesh(geoShoulderLobe, matMantle);
      const zOff = 0.25 - f * 0.13;
      lobe.position.set(side * (0.09 + f * 0.09), -0.01 - f * 0.045, zOff);
      lobe.rotation.z = side * (0.35 + f * 0.18);
      lobe.rotation.y = side * (0.15 + f * 0.22);
      lobe.castShadow = true;
      pivot.add(lobe);
    }

    // Layer 2: Crisp bright creamy-white scalloped mid-band (4 pillowy lobes)
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const lobe = new THREE.Mesh(geoMidWhiteLobe, matWhite);
      const zOff = 0.30 - f * 0.13;
      lobe.position.set(
        side * (0.12 + f * 0.10),
        -0.17 - f * 0.045,
        zOff,
      );
      lobe.rotation.z = side * (0.35 + f * 0.20);
      lobe.rotation.y = side * (0.12 + f * 0.22);
      lobe.castShadow = true;
      pivot.add(lobe);
    }

    // Layer 3: Plump rounded orchid-violet outer finger feathers curving gracefully downward
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      const lobe = new THREE.Mesh(geoFlightLobe, matWingTip);
      const zOff = 0.24 - f * 0.16;
      lobe.position.set(side * (0.15 + f * 0.09), -0.30 - f * 0.035, zOff);
      lobe.scale.set(1.0, 0.94 + Math.sin(f * Math.PI) * 0.2, 1.0);
      lobe.rotation.z = side * (0.38 + f * 0.16);
      lobe.rotation.y = side * (0.12 + f * 0.24);
      lobe.castShadow = true;
      pivot.add(lobe);
    }

    return pivot;
  };
  const wingLeft = buildWing(-1);
  const wingRight = buildWing(1);
  bodyPivot.add(wingLeft, wingRight);

  // ---- Head Pivot (big plump vivid orchid head with 7 pillowy cheek scallops!) ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.9, 0.03);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.64, 48, 36), matOrchid);
  head.scale.set(1.1, 0.95, 0.96);
  head.castShadow = true;
  head.receiveShadow = true;
  headPivot.add(head);

  // 7 soft pillowy scalloped cheek plumes wrapping from cap brim down to scarf!
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 7; i++) {
      const f = i / 6;
      const pillow = new THREE.Mesh(geoCheekPillow, matOrchid);
      const yOff = 0.29 - f * 0.58;
      const bulge = Math.sin(f * Math.PI);
      pillow.position.set(side * (0.58 + bulge * 0.095), yOff, -0.01 - f * 0.06);
      pillow.rotation.z = side * (0.9 + f * 0.22);
      pillow.rotation.y = -side * (0.22 + f * 0.12);
      pillow.scale.setScalar(0.76 + bulge * 0.34);
      pillow.castShadow = true;
      headPivot.add(pillow);
    }
  }

  const facialDisc = new THREE.Mesh(createFacialDiscGeometry(), matWhite);
  facialDisc.position.z = 0.435;
  facialDisc.castShadow = true;
  facialDisc.receiveShadow = true;
  headPivot.add(facialDisc);

  // Ultra-soft feathered rosy blush pads tucked under lower glasses rims
  for (const side of [-1, 1] as const) {
    const blush = new THREE.Mesh(geoBlush, matBlush);
    blush.position.set(side * 0.41, -0.155, 0.585);
    blush.rotation.y = side * 0.46;
    blush.rotation.x = 0.06;
    headPivot.add(blush);
  }

  // ---- BIG Clean Glossy Eyes (no spiky lashes — matching close-up!) ----
  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.245, 0.04, 0.548);

    const sclera = new THREE.Mesh(geoSclera, matSclera);
    sclera.scale.set(1.0, 1.02, 0.52);
    eyeGroup.add(sclera);

    const pupilGroup = new THREE.Group();
    pupilGroup.position.set(0, 0, 0.108);
    pupilGroup.scale.y = 1.10;
    const iris = new THREE.Mesh(geoIris, matIris);
    pupilGroup.add(iris);
    eyeGroup.add(pupilGroup);

    // Smooth upper eyelid for natural auto-blink
    const lid = new THREE.Mesh(geoLid, matOrchid);
    lid.scale.set(1.02, 0.07, 0.6);
    lid.position.set(0, 0.12, 0.032);
    eyeGroup.add(lid);

    // Happy crescent smiling arc eye (visible during Happy / Celebrate / Wink)
    const arc = new THREE.Mesh(geoHappyArc, matEyeArc);
    arc.position.set(0, -0.02, 0.126);
    arc.visible = false;
    eyeGroup.add(arc);

    headPivot.add(eyeGroup);
    return { eyeGroup, pupilGroup, lid, arc };
  };
  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);

  // Cute thin curved comma-shaped eyebrows nestled above inner upper glasses rims
  const browLeft = new THREE.Mesh(geoBrowArc, matBrow);
  browLeft.position.set(-0.265, 0.345, 0.59);
  const browRight = new THREE.Mesh(geoBrowArc, matBrow);
  browRight.scale.x = -1;
  browRight.position.set(0.265, 0.345, 0.59);
  headPivot.add(browLeft, browRight);

  // ---- Thick Rounded Royal-Violet Glasses with Side Hinge Tabs ----
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.038, 0.665);
  for (const side of [-1, 1] as const) {
    const rim = new THREE.Mesh(geoRim, matGlasses);
    rim.position.set(side * 0.262, 0, 0);
    glasses.add(rim);

    const lens = new THREE.Mesh(geoLens, matGlassLens);
    lens.position.set(side * 0.262, 0, 0.004);
    glasses.add(lens);

    // Chunky short horizontal side tab (hinge) matching close-up!
    const hinge = new THREE.Mesh(geoHinge, matGlasses);
    hinge.position.set(side * 0.535, 0.015, -0.01);
    glasses.add(hinge);

    // Flat temple arm extending back into cheek feathers
    const temple = new THREE.Mesh(geoTemple, matGlasses);
    temple.position.set(side * 0.56, 0.015, -0.23);
    temple.rotation.y = side * 0.14;
    glasses.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.022, 12, 20, Math.PI), matGlasses);
  bridge.position.set(0, 0.032, 0.004);
  glasses.add(bridge);
  headPivot.add(glasses);

  // ---- Iconic Open Happy Beak (hooked upper + U-rim lower + dark cavity + pink tongue) ----
  const beakUpper = new THREE.Group();
  beakUpper.position.set(0, -0.04, 0.66);
  const beakProfile = new THREE.SplineCurve([
    new THREE.Vector2(0, -0.115),
    new THREE.Vector2(0.038, -0.085),
    new THREE.Vector2(0.105, -0.02),
    new THREE.Vector2(0.123, 0.055),
    new THREE.Vector2(0.078, 0.13),
    new THREE.Vector2(0, 0.15),
  ]);
  const upperCone = new THREE.Mesh(new THREE.LatheGeometry(beakProfile.getPoints(32), 40), matBeak);
  upperCone.scale.set(1.12, 0.9, 0.85);
  upperCone.rotation.x = -0.24;
  upperCone.position.set(0, -0.028, 0.045);
  upperCone.castShadow = true;
  beakUpper.add(upperCone);
  headPivot.add(beakUpper);

  const beakLower = new THREE.Group();
  beakLower.position.set(0, -0.085, 0.64);
  // Warm yellow outer V/U lip rim
  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.095, 0.01, 0.0),
    new THREE.Vector3(-0.068, -0.095, 0.045),
    new THREE.Vector3(0.0, -0.142, 0.058),
    new THREE.Vector3(0.068, -0.095, 0.045),
    new THREE.Vector3(0.095, 0.01, 0.0),
  ]);
  const lowerLip = new THREE.Mesh(
    new THREE.TubeGeometry(lowerLipCurve, 22, 0.024, 12, false),
    matBeak,
  );
  lowerLip.castShadow = true;
  beakLower.add(lowerLip);

  // Dark warm burgundy mouth interior
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.092, 18, 14), matBeakInner);
  mouthCavity.scale.set(0.95, 1.12, 0.42);
  mouthCavity.position.set(0, -0.062, 0.018);
  beakLower.add(mouthCavity);

  // Plump rosy coral-pink rounded tongue resting inside lower jaw
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), matTongue);
  tongue.scale.set(1.02, 0.85, 0.56);
  tongue.position.set(0, -0.095, 0.036);
  beakLower.add(tongue);
  headPivot.add(beakLower);

  // ---- Snug Royal-Purple Graduation Cap & Smooth Flared Gold Tassel ----
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.47, -0.03);
  // Crisp high front diamond peak tilting upward toward viewer matching close-up!
  capGroup.rotation.set(-0.22, 0.05, 0.03);

  const skullcap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.525, 0.23, 42), matCapPurple);
  skullcap.position.y = 0.01;
  skullcap.castShadow = true;
  skullcap.receiveShadow = true;
  capGroup.add(skullcap);

  const boardGeo = createRoundedSquareBoardGeometry(1.32, 0.085, 0.068);
  const board = new THREE.Mesh(boardGeo, matCapPurple);
  board.rotation.x = Math.PI / 2;
  board.rotation.z = Math.PI / 4;
  board.position.y = 0.165;
  board.castShadow = true;
  board.receiveShadow = true;
  capGroup.add(board);

  // Smooth thick vinyl gold cord emerging under the viewer-left rim (exact close-up arc!)
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.145, 0.1),
    new THREE.Vector3(-0.56, 0.155, 0.12),
    new THREE.Vector3(-0.66, 0.095, 0.14),
    new THREE.Vector3(-0.69, -0.03, 0.16),
  ]);
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 24, 0.033, 12, false),
    matVinylGold,
  );
  cord.castShadow = true;
  capGroup.add(cord);

  // Pendulum tassel pivot: round plump bead + smooth flared bell tassel
  const tasselPivot = new THREE.Group();
  tasselPivot.position.set(-0.69, -0.03, 0.16);

  const tasselBead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), matVinylGold);
  tasselBead.scale.set(1.06, 0.94, 1.06);
  tasselBead.position.y = -0.05;
  tasselBead.castShadow = true;
  tasselPivot.add(tasselBead);

  const tasselBell = new THREE.Mesh(createTasselBellGeometry(), matVinylGold);
  tasselBell.position.y = -0.1;
  tasselBell.castShadow = true;
  tasselPivot.add(tasselBell);

  // Individual rounded strands preserve the tassel silhouette from side and back views.
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const strandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(angle) * 0.035, -0.12, Math.sin(angle) * 0.035),
      new THREE.Vector3(Math.cos(angle) * 0.072, -0.27, Math.sin(angle) * 0.072),
      new THREE.Vector3(Math.cos(angle) * 0.098, -0.42, Math.sin(angle) * 0.098),
    ]);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(strandCurve, 12, 0.009, 6, false), matVinylGold);
    strand.castShadow = true;
    tasselPivot.add(strand);
  }

  capGroup.add(tasselPivot);
  headPivot.add(capGroup);

  // ---- Context Props for Educational States ----
  const propBook = new THREE.Group();
  propBook.position.set(0, -0.05, 0.72);
  propBook.rotation.x = -0.48;
  const bookTexLeft = createBookCoverTexture("أ ب");
  const bookTexRight = createBookCoverTexture("ت ث");
  bookTexLeft.anisotropy = maxAniso;
  bookTexRight.anisotropy = maxAniso;
  const matBookL = new THREE.MeshStandardMaterial({ map: bookTexLeft, roughness: 0.65 });
  const matBookR = new THREE.MeshStandardMaterial({ map: bookTexRight, roughness: 0.65 });
  const coverL = new THREE.Mesh(geoBookCover, matBookL);
  coverL.position.set(-0.24, 0, 0);
  coverL.rotation.y = 0.28;
  const coverR = new THREE.Mesh(geoBookCover, matBookR);
  coverR.position.set(0.24, 0, 0);
  coverR.rotation.y = -0.28;
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 12), matRichGold);
  propBook.add(coverL, coverR, spine);
  propBook.visible = false;
  bodyPivot.add(propBook);

  const propStar = new THREE.Group();
  const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.26, 0.125, 5), {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  starGeo.center();
  const starMesh = new THREE.Mesh(starGeo, matRichGold);
  starMesh.castShadow = true;
  propStar.add(starMesh);
  propStar.position.set(0.55, 0.12, 0.52);
  propStar.visible = false;
  bodyPivot.add(propStar);

  const propTrophy = new THREE.Group();
  propTrophy.position.set(-0.78, 0.26, 0.36);
  const cup = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.14, 0),
        new THREE.Vector2(0.06, 0.08),
        new THREE.Vector2(0.05, 0.18),
        new THREE.Vector2(0.18, 0.28),
        new THREE.Vector2(0.22, 0.5),
        new THREE.Vector2(0.19, 0.5),
        new THREE.Vector2(0.14, 0.3),
        new THREE.Vector2(0.0, 0.26),
      ],
      24,
    ),
    matRichGold,
  );
  propTrophy.add(cup);
  for (const s of [-1, 1] as const) {
    const handle = new THREE.Mesh(geoTrophyHandle, matRichGold);
    handle.rotation.z = s === 1 ? -Math.PI / 2 : Math.PI / 2;
    handle.position.set(s * 0.2, 0.39, 0);
    propTrophy.add(handle);
  }
  propTrophy.visible = false;
  bodyPivot.add(propTrophy);

  const propHeadphones = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 12, 32, Math.PI), matCapPurple);
  band.position.set(0, 0.05, -0.02);
  propHeadphones.add(band);
  for (const s of [-1, 1] as const) {
    const cupOuter = new THREE.Mesh(geoHpCup, matCapPurple);
    cupOuter.rotation.z = Math.PI / 2;
    cupOuter.position.set(s * 0.67, 0.02, 0);
    const cushion = new THREE.Mesh(geoHpCushion, matOrchid);
    cushion.rotation.y = Math.PI / 2;
    cushion.position.set(s * 0.6, 0.02, 0);
    propHeadphones.add(cupOuter, cushion);
  }
  propHeadphones.visible = false;
  headPivot.add(propHeadphones);

  const sparkles = new THREE.Group();
  const miniStarGeo = new THREE.ExtrudeGeometry(createStarShape(0.09, 0.04, 4), {
    depth: 0.02,
    bevelEnabled: false,
  });
  miniStarGeo.center();
  for (let i = 0; i < 6; i++) {
    const ms = new THREE.Mesh(miniStarGeo, matRichGold);
    const angle = (i / 6) * Math.PI * 2;
    ms.position.set(
      Math.cos(angle) * 1.15,
      1.3 + Math.sin(angle * 2) * 0.35,
      Math.sin(angle) * 0.6,
    );
    sparkles.add(ms);
  }
  sparkles.visible = false;
  root.add(sparkles);

  return {
    root,
    bodyPivot,
    headPivot,
    wingLeft,
    wingRight,
    footLeft,
    footRight,
    beakUpper,
    beakLower,
    lidLeft: leftEye.lid,
    lidRight: rightEye.lid,
    eyeLeftGroup: leftEye.eyeGroup,
    eyeRightGroup: rightEye.eyeGroup,
    pupilLeft: leftEye.pupilGroup,
    pupilRight: rightEye.pupilGroup,
    browLeft,
    browRight,
    happyArcLeft: leftEye.arc,
    happyArcRight: rightEye.arc,
    tasselPivot,
    tailGroup,
    scarfCollarPivot,
    propBook,
    propStar,
    propTrophy,
    propHeadphones,
    sparkles,
  };
}

export const Noor3DCharacter = forwardRef<Noor3DCharacterHandle, Noor3DCharacterProps>(
  function Noor3DCharacter(
    {
      state,
      speaking,
      interactive = true,
      autoReturnToIdle = false,
      onStateChange,
      onReady,
      heightClassName = "h-[24rem] sm:h-[28rem]",
      className,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const stateRef = useRef<NoorState>(state);
    const stateElapsedRef = useRef(0);
    const manualSpeakingRef = useRef<boolean | null>(null);
    const propSpeakingRef = useRef<boolean>(Boolean(speaking));
    const globalSpeakingRef = useRef<boolean>(false);
    const autoReturnRef = useRef<boolean>(autoReturnToIdle);
    const onStateChangeRef = useRef(onStateChange);
    const onReadyRef = useRef(onReady);
    const resetCameraFnRef = useRef<() => void>(() => {});
    const pointerRef = useRef({ x: 0, y: 0, active: false });

    const [displayState, setDisplayState] = useState<NoorState>(state);
    const [webglReady, setWebglReady] = useState(true);

    onStateChangeRef.current = onStateChange;
    onReadyRef.current = onReady;
    autoReturnRef.current = autoReturnToIdle;
    propSpeakingRef.current = Boolean(speaking);

    useEffect(() => {
      if (stateRef.current !== state) {
        stateRef.current = state;
        stateElapsedRef.current = 0;
        setDisplayState(state);
      }
    }, [state]);

    useEffect(() => {
      globalSpeakingRef.current = getSpeechState().speaking;
      return subscribeSpeechState((s) => {
        globalSpeakingRef.current = s.speaking;
      });
    }, []);

    const controllerRef = useRef<Noor3DCharacterHandle>({
      setNoorState(next: NoorState) {
        const changed = stateRef.current !== next;
        stateRef.current = next;
        stateElapsedRef.current = 0;
        setDisplayState(next);
        if (changed) onStateChangeRef.current?.(next);
      },
      setSpeaking(isSpeaking: boolean) {
        manualSpeakingRef.current = isSpeaking;
      },
      getState() {
        return stateRef.current;
      },
      resetCamera() {
        resetCameraFnRef.current();
      },
    });

    useImperativeHandle(ref, () => controllerRef.current, []);

    useEffect(() => {
      onReadyRef.current?.(controllerRef.current);
    }, []);

    useEffect(() => {
      const container = mountRef.current;
      if (!container || !canCreateWebGL()) {
        setWebglReady(false);
        return;
      }

      const isSoftwareGl = detectSoftwareGl();
      const width = Math.max(container.clientWidth, 260);
      const height = Math.max(container.clientHeight, 260);

      const scene = new THREE.Scene();
      // Clean soft bright studio backdrop matching the close-up reference
      scene.background = new THREE.Color(0xefecf6);
      scene.fog = new THREE.Fog(0xefecf6, 8.5, 18);

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
      camera.position.copy(_defaultCamPos);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 0.9;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.32;
      pmremGenerator.dispose();

      // Soft wrap-around clay-render lighting rig
      const hemi = new THREE.HemisphereLight(0xffffff, 0xe4d4f5, 0.65);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.5);
      keyLight.position.set(2.8, 4.8, 5.2);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 15;
      keyLight.shadow.camera.left = -2.8;
      keyLight.shadow.camera.right = 2.8;
      keyLight.shadow.camera.top = 3.6;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xd9c2ff, 1.3);
      rimLight.position.set(-3.2, 3.0, -3.5);
      scene.add(rimLight);

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(6.5, 48),
        new THREE.MeshStandardMaterial({ color: 0xe6e2f0, roughness: 0.96, metalness: 0.0 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const shadowTex = createContactShadowTexture();
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.15, 2.15),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.008;
      scene.add(contactShadow);

      const rig = buildNoorRig(renderer);
      scene.add(rig.root);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.enablePan = false;
      controls.enabled = interactive;
      controls.target.copy(_defaultTarget);
      controls.minDistance = 2.7;
      controls.maxDistance = 7.6;
      controls.minPolarAngle = Math.PI * 0.06;
      controls.maxPolarAngle = Math.PI * 0.56;
      controls.update();

      resetCameraFnRef.current = () => {
        camera.position.copy(_defaultCamPos);
        controls.target.copy(_defaultTarget);
        controls.update();
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      let disposed = false;
      let rafId = 0;
      let timeoutId = 0;
      let lastTime = performance.now();
      let elapsed = 0;
      let nextBlinkAt = 2.4;
      let blinkAmount = 0;

      const handlePointerMove = (e: PointerEvent) => {
        if (isSoftwareGl || !container) return;
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        pointerRef.current.x = THREE.MathUtils.clamp(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -1,
          1,
        );
        pointerRef.current.y = THREE.MathUtils.clamp(
          -(((e.clientY - rect.top) / rect.height) * 2 - 1),
          -1,
          1,
        );
        pointerRef.current.active = true;
      };
      const handlePointerLeave = () => {
        pointerRef.current.active = false;
      };
      if (!isSoftwareGl) {
        container.addEventListener("pointermove", handlePointerMove, { passive: true });
        container.addEventListener("pointerleave", handlePointerLeave, { passive: true });
      }

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync =
          typeof gl.fenceSync === "function"
            ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
            : null;
        if (!sync) {
          timeoutId = window.setTimeout(cb, 80);
          return;
        }
        gl.flush();
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, 80);
          }
        };
        timeoutId = window.setTimeout(poll, 5);
      }

      function applyPose(dt: number, t: number) {
        let active = stateRef.current;
        const isSpeakingOverride = manualSpeakingRef.current;
        const isTalking =
          isSpeakingOverride !== null
            ? isSpeakingOverride || active === "speaking"
            : propSpeakingRef.current || globalSpeakingRef.current || active === "speaking";

        stateElapsedRef.current += dt;
        const transientLimit = TRANSIENT_STATE_DURATIONS[active];
        if (
          autoReturnRef.current &&
          !isTalking &&
          transientLimit !== undefined &&
          stateElapsedRef.current >= transientLimit
        ) {
          active = "idle";
          stateRef.current = "idle";
          stateElapsedRef.current = 0;
          setDisplayState("idle");
          onStateChangeRef.current?.("idle");
        }

        if (t >= nextBlinkAt) {
          blinkAmount = 1;
          nextBlinkAt = t + 2.4 + Math.random() * 2.6;
        }
        blinkAmount = THREE.MathUtils.damp(blinkAmount, 0, 15, dt);

        const gazeX = pointerRef.current.active ? pointerRef.current.x : 0;
        const gazeY = pointerRef.current.active ? pointerRef.current.y : 0;

        let bodyY = 0.7 + Math.sin(t * 2.1) * 0.018;
        let bodyScaleY = 1 + Math.sin(t * 2.1) * 0.014;
        let bodyRotZ = Math.sin(t * 1.1) * 0.018;
        let headRotX = 0.01 - gazeY * 0.07;
        let headRotY = Math.sin(t * 0.85) * 0.045 + gazeX * 0.14;
        let headRotZ = Math.sin(t * 1.2) * 0.022;
        let wingLZ = 0.05 + Math.sin(t * 2.1) * 0.028;
        let wingLX = 0;
        let wingRZ = -0.05 - Math.sin(t * 2.1) * 0.028;
        let wingRX = 0;
        let footLY = 0.0;
        let footRY = 0.0;
        let footLRotX = 0;
        let footRRotX = 0;
        let browAngle = 0.08;
        let browY = 0.265;
        let useHappyEyes = false;
        let winkRight = false;
        let forceLid = blinkAmount * 0.94;
        let eyeScale = 1.0;
        let pupilOffsetX = gazeX * 0.026;
        let pupilOffsetY = gazeY * 0.02;

        rig.propBook.visible = active === "reading" || active === "writing";
        rig.propStar.visible = active === "happy" || active === "encouraging";
        rig.propTrophy.visible = active === "celebrate";
        rig.propHeadphones.visible = active === "listening";
        rig.sparkles.visible = active === "excited" || active === "celebrate";

        switch (active) {
          case "greeting":
            wingRZ = -1.52 + Math.sin(t * 9.5) * 0.32;
            headRotZ = -0.09;
            bodyY += Math.abs(Math.sin(t * 4.2)) * 0.04;
            footRY = Math.max(0, Math.sin(t * 4.2)) * 0.04;
            footRRotX = Math.max(0, Math.sin(t * 4.2)) * -0.16;
            break;
          case "happy":
            useHappyEyes = true;
            bodyY += Math.abs(Math.sin(t * 5.2)) * 0.075;
            wingLZ = 0.56 + Math.sin(t * 6.5) * 0.18;
            wingRZ = -0.56 - Math.sin(t * 6.5) * 0.18;
            footLY = Math.max(0, Math.sin(t * 5.2)) * 0.055;
            footRY = Math.max(0, -Math.sin(t * 5.2)) * 0.055;
            browY = 0.3;
            break;
          case "thinking":
            headRotZ = 0.16;
            headRotY = 0.16 + Math.sin(t * 1.2) * 0.08;
            wingRZ = -1.2;
            wingRX = -0.58;
            browAngle = -0.22;
            browY = 0.295;
            pupilOffsetX = 0.03;
            pupilOffsetY = 0.03;
            break;
          case "excited":
            bodyY += Math.abs(Math.sin(t * 8.5)) * 0.13;
            wingLZ = 1.25 + Math.sin(t * 11) * 0.22;
            wingRZ = -1.25 - Math.sin(t * 11) * 0.22;
            footLY = Math.abs(Math.sin(t * 8.5)) * 0.08;
            footRY = Math.abs(Math.sin(t * 8.5)) * 0.08;
            footLRotX = -0.15;
            footRRotX = -0.15;
            eyeScale = 1.08;
            browY = 0.31;
            winkRight = Math.sin(t * 2.5) > 0.72;
            break;
          case "surprised":
            eyeScale = 1.14;
            browY = 0.33;
            browAngle = 0.0;
            wingLZ = 0.85;
            wingRZ = -0.85;
            bodyScaleY = 1.06;
            bodyY += 0.03;
            footLRotX = 0.08;
            footRRotX = 0.08;
            break;
          case "encouraging":
            headRotZ = -0.08 + Math.sin(t * 2.5) * 0.05;
            winkRight = true;
            wingRZ = -0.9;
            wingRX = -0.35;
            browY = 0.29;
            footLY = Math.max(0, Math.sin(t * 3.0)) * 0.025;
            break;
          case "incorrect":
            headRotZ = -0.14;
            headRotY = Math.sin(t * 4.5) * 0.11;
            browAngle = -0.3;
            browY = 0.24;
            wingLZ = 0.02;
            wingRZ = -0.02;
            bodyScaleY = 0.96;
            pupilOffsetY = -0.015;
            break;
          case "hint":
            headRotZ = 0.12;
            wingLZ = 1.18 + Math.sin(t * 4.8) * 0.14;
            wingLX = -0.28;
            browY = 0.3;
            browAngle = 0.04;
            pupilOffsetX = -0.026;
            break;
          case "celebrate":
            useHappyEyes = true;
            bodyY += Math.abs(Math.sin(t * 6.8)) * 0.14;
            bodyRotZ = Math.sin(t * 3.4) * 0.08;
            wingLZ = 1.35;
            wingRZ = -1.52 + Math.sin(t * 10.5) * 0.28;
            footLY = Math.max(0, Math.sin(t * 6.8)) * 0.09;
            footRY = Math.max(0, -Math.sin(t * 6.8)) * 0.09;
            footLRotX = -0.2;
            footRRotX = -0.1;
            break;
          case "reading":
            headRotX = 0.24 + Math.sin(t * 1.4) * 0.04;
            headRotY = Math.sin(t * 1.8) * 0.12;
            wingLX = -0.6;
            wingRX = -0.6;
            wingLZ = 0.36;
            wingRZ = -0.36;
            pupilOffsetX = Math.sin(t * 2.2) * 0.024;
            pupilOffsetY = -0.024;
            break;
          case "listening":
            forceLid = 0.86;
            headRotZ = Math.sin(t * 2.2) * 0.1;
            headRotX = 0.05;
            wingLX = -0.38;
            wingRX = -0.38;
            wingLZ = 0.6;
            wingRZ = -0.6;
            footRRotX = Math.sin(t * 5.2) * 0.12;
            break;
          case "speaking":
            headRotX = Math.sin(t * 5.2) * 0.05;
            wingLZ = 0.34 + Math.sin(t * 4.8) * 0.14;
            wingRZ = -0.34 - Math.sin(t * 4.8) * 0.14;
            break;
          case "teaching":
            wingRZ = -1.3 + Math.sin(t * 3.6) * 0.18;
            wingRX = -0.35;
            headRotY = -0.08 + Math.sin(t * 1.6) * 0.08;
            browY = 0.295;
            break;
          case "writing":
            headRotX = 0.22;
            wingRX = -0.62;
            wingRZ = -0.44 + Math.sin(t * 6.0) * 0.16;
            wingLX = -0.45;
            wingLZ = 0.34;
            pupilOffsetY = -0.022;
            break;
          case "goodbye":
            wingLZ = 1.52 + Math.sin(t * 8.0) * 0.32;
            headRotZ = 0.1;
            bodyRotZ = Math.sin(t * 3.0) * 0.05;
            footLY = Math.max(0, Math.sin(t * 3.0)) * 0.035;
            break;
          case "idle":
          default:
            break;
        }

        const d = 8.5;
        rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, bodyY, d, dt);
        rig.bodyPivot.scale.y = THREE.MathUtils.damp(rig.bodyPivot.scale.y, bodyScaleY, d, dt);
        rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, bodyRotZ, d, dt);

        rig.headPivot.rotation.x = THREE.MathUtils.damp(rig.headPivot.rotation.x, headRotX, d, dt);
        rig.headPivot.rotation.y = THREE.MathUtils.damp(rig.headPivot.rotation.y, headRotY, d, dt);
        rig.headPivot.rotation.z = THREE.MathUtils.damp(rig.headPivot.rotation.z, headRotZ, d, dt);

        rig.wingLeft.rotation.z = THREE.MathUtils.damp(rig.wingLeft.rotation.z, wingLZ, d, dt);
        rig.wingLeft.rotation.x = THREE.MathUtils.damp(rig.wingLeft.rotation.x, wingLX, d, dt);
        rig.wingRight.rotation.z = THREE.MathUtils.damp(rig.wingRight.rotation.z, wingRZ, d, dt);
        rig.wingRight.rotation.x = THREE.MathUtils.damp(rig.wingRight.rotation.x, wingRX, d, dt);

        rig.footLeft.position.y = THREE.MathUtils.damp(rig.footLeft.position.y, footLY, 12, dt);
        rig.footRight.position.y = THREE.MathUtils.damp(rig.footRight.position.y, footRY, 12, dt);
        rig.footLeft.rotation.x = THREE.MathUtils.damp(rig.footLeft.rotation.x, footLRotX, 12, dt);
        rig.footRight.rotation.x = THREE.MathUtils.damp(
          rig.footRight.rotation.x,
          footRRotX,
          12,
          dt,
        );

        rig.browLeft.rotation.z = THREE.MathUtils.damp(
          rig.browLeft.rotation.z,
          0.08 - browAngle,
          d,
          dt,
        );
        rig.browRight.rotation.z = THREE.MathUtils.damp(
          rig.browRight.rotation.z,
          browAngle - 0.08,
          d,
          dt,
        );
        rig.browLeft.position.y = THREE.MathUtils.damp(rig.browLeft.position.y, browY + 0.08, d, dt);
        rig.browRight.position.y = THREE.MathUtils.damp(rig.browRight.position.y, browY + 0.08, d, dt);

        rig.happyArcLeft.visible = useHappyEyes;
        rig.happyArcRight.visible = useHappyEyes || winkRight;
        rig.pupilLeft.position.x = THREE.MathUtils.damp(
          rig.pupilLeft.position.x,
          pupilOffsetX,
          10,
          dt,
        );
        rig.pupilLeft.position.y = THREE.MathUtils.damp(
          rig.pupilLeft.position.y,
          pupilOffsetY,
          10,
          dt,
        );
        rig.pupilRight.position.x = THREE.MathUtils.damp(
          rig.pupilRight.position.x,
          pupilOffsetX,
          10,
          dt,
        );
        rig.pupilRight.position.y = THREE.MathUtils.damp(
          rig.pupilRight.position.y,
          pupilOffsetY,
          10,
          dt,
        );
        rig.lidLeft.scale.y = THREE.MathUtils.damp(
          rig.lidLeft.scale.y,
          useHappyEyes ? 0.01 : Math.max(0.07, forceLid),
          18,
          dt,
        );
        rig.lidRight.scale.y = THREE.MathUtils.damp(
          rig.lidRight.scale.y,
          useHappyEyes || winkRight ? 0.01 : Math.max(0.07, forceLid),
          18,
          dt,
        );
        rig.lidLeft.visible = !useHappyEyes && rig.lidLeft.scale.y > 0.12;
        rig.lidRight.visible = !useHappyEyes && !winkRight && rig.lidRight.scale.y > 0.12;
        rig.eyeLeftGroup.scale.setScalar(
          THREE.MathUtils.damp(rig.eyeLeftGroup.scale.x, eyeScale, 10, dt),
        );
        rig.eyeRightGroup.scale.setScalar(
          THREE.MathUtils.damp(rig.eyeRightGroup.scale.x, eyeScale, 10, dt),
        );

        // Articulated happy open mouth / beak lip-sync
        const talkWave = isTalking ? Math.abs(Math.sin(t * 16.5)) : 0;
        const lowerScaleY = isTalking
          ? 0.8 + talkWave * 0.48
          : active === "surprised"
            ? 1.24
            : active === "incorrect"
              ? 0.62
              : active === "thinking"
                ? 0.68
                : 1.0;
        const upperTiltX = isTalking ? -talkWave * 0.14 : active === "surprised" ? -0.14 : 0.0;
        rig.beakLower.scale.y = THREE.MathUtils.damp(rig.beakLower.scale.y, lowerScaleY, 20, dt);
        rig.beakUpper.rotation.x = THREE.MathUtils.damp(
          rig.beakUpper.rotation.x,
          upperTiltX,
          20,
          dt,
        );

        const tasselTargetZ =
          Math.sin(t * 2.8) * 0.12 + bodyRotZ * -1.35 - rig.headPivot.rotation.z * 0.6;
        rig.tasselPivot.rotation.z = THREE.MathUtils.damp(
          rig.tasselPivot.rotation.z,
          tasselTargetZ,
          7,
          dt,
        );
        rig.tasselPivot.rotation.x = THREE.MathUtils.damp(
          rig.tasselPivot.rotation.x,
          Math.sin(t * 2.2) * 0.05,
          7,
          dt,
        );
        rig.tailGroup.rotation.y = Math.sin(t * 2.4) * 0.1;
        rig.scarfCollarPivot.rotation.z = THREE.MathUtils.damp(
          rig.scarfCollarPivot.rotation.z,
          -bodyRotZ * 0.4,
          8,
          dt,
        );

        if (rig.propStar.visible) {
          rig.propStar.rotation.y = t * 1.4;
          rig.propStar.position.y = 0.14 + Math.sin(t * 3.2) * 0.06;
        }
        if (rig.sparkles.visible) {
          rig.sparkles.rotation.y = t * 0.9;
          for (let i = 0; i < rig.sparkles.children.length; i++) {
            const child = rig.sparkles.children[i]!;
            child.rotation.z = t * (i % 2 === 0 ? 1.8 : -1.8);
          }
        }

        const shadowScale = 1.0 - (bodyY - 0.7) * 0.75;
        _shadowScaleVec.set(shadowScale, shadowScale, shadowScale);
        contactShadow.scale.lerp(_shadowScaleVec, 0.2);
      }

      function tick() {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        applyPose(dt, elapsed);
        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          rafId = window.requestAnimationFrame(tick);
        }
      }

      const handleResize = () => {
        if (disposed || !container) return;
        const w = Math.max(container.clientWidth, 240);
        const h = Math.max(container.clientHeight, 240);
        camera.aspect = w / h;
        // Fit the complete cap and both wings even in the narrow phone viewport.
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(1.6, 1.12 / camera.aspect) / 5.35));
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      const resizeObserver =
        typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
      resizeObserver?.observe(container);
      window.addEventListener("resize", handleResize);
      tick();

      return () => {
        disposed = true;
        resizeObserver?.disconnect();
        window.removeEventListener("resize", handleResize);
        if (!isSoftwareGl) {
          container.removeEventListener("pointermove", handlePointerMove);
          container.removeEventListener("pointerleave", handlePointerLeave);
        }
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timeoutId);
        controls.dispose();

        const disposedGeos = new Set<THREE.BufferGeometry>();
        const disposedMats = new Set<THREE.Material>();
        const disposedTex = new Set<THREE.Texture>();
        const tryDisposeTex = (tex: unknown) => {
          if (tex instanceof THREE.Texture && !disposedTex.has(tex)) {
            disposedTex.add(tex);
            tex.dispose();
          }
        };
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            if (!disposedGeos.has(obj.geometry)) {
              disposedGeos.add(obj.geometry);
              obj.geometry.dispose();
            }
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!disposedMats.has(m)) {
                disposedMats.add(m);
                if ("map" in m) tryDisposeTex(m.map);
                if ("bumpMap" in m) tryDisposeTex(m.bumpMap);
                m.dispose();
              }
            }
          }
        });
        tryDisposeTex(shadowTex);
        envTarget.dispose();
        renderer.dispose();
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, [interactive]);

    const spec = getNoorStateSpec(displayState);

    if (!webglReady) {
      return (
        <div
          className={cn(
            "flex flex-col items-center justify-center gap-3 rounded-3xl border border-border bg-secondary/45 p-6 text-center",
            heightClassName,
            className,
          )}
          role="img"
          aria-label={`معاينة شخصية نور ثلاثية الأبعاد — حالة: ${spec.label}`}
        >
          <img
            src={NOOR_HERO_REF}
            alt="المرجع الرسمي ثلاثي الأبعاد لشخصية نور"
            className="max-h-48 w-auto rounded-2xl object-contain shadow-soft"
          />
          <p className="font-display text-base font-bold text-primary">
            حالة نور: {spec.label} ({spec.english})
          </p>
          <p className="text-xs text-muted-foreground">
            عرض WebGL ثلاثي الأبعاد غير متاح في هذا المتصفح، لذا تُعرض الصورة المرجعية الرسمية.
          </p>
        </div>
      );
    }

    return (
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-3xl border-2 border-primary/25 bg-secondary/40",
          heightClassName,
          className,
        )}
        role="img"
        aria-label={`نموذج نور ثلاثي الأبعاد — الحالة الحالية: ${spec.label}`}
      >
        <div ref={mountRef} className="size-full cursor-grab active:cursor-grabbing" />
      </div>
    );
  },
);
