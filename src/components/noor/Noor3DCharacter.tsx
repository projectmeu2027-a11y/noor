import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { getSpeechState, subscribeSpeechState } from "@/lib/audio";
import { getNoorStateSpec, type NoorState } from "@/lib/noor-states";
import { cn } from "@/lib/utils";

const NOOR_SHEET_REF = "/assets/aistudio/Screenshot_2026-12-25_at_4.57.17_PM_a9635383.png";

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

// Reusable scratch vectors outside render loop to guarantee zero per-frame allocations
const _shadowScaleVec = new THREE.Vector3();
const _defaultCamPos = new THREE.Vector3(0, 1.44, 5.05);
const _defaultTarget = new THREE.Vector3(0, 1.15, 0);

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
// Procedural Sculpted Clay & Feather Textures (matching the 7 3D references)
// ---------------------------------------------------------------------------

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(58, 30, 98, 0.36)");
    grad.addColorStop(0.55, "rgba(58, 30, 98, 0.14)");
    grad.addColorStop(1, "rgba(58, 30, 98, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft sculpted feather bump map (subtle carved clay strokes). */
function createFeatherBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      const x = (i * 37) % size;
      const y = (i * 61) % size;
      const len = 18 + (i % 18);
      const bright = i % 2 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
      ctx.strokeStyle = bright;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (i % 5) - 2, y + len);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** Gradient purple-to-lavender back wing/mantle texture matching back & side references. */
function createMantleGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#8E5EC8");
    grad.addColorStop(0.38, "#A680DA");
    grad.addColorStop(0.75, "#CDB5EC");
    grad.addColorStop(1.0, "#EFE6FB");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Fine vertical feather brush lines
    for (let x = 8; x < 256; x += 9) {
      ctx.strokeStyle = x % 18 === 0 ? "rgba(255,255,255,0.12)" : "rgba(95,48,155,0.09)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + Math.sin(x * 0.08) * 6, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Gradient purple-to-soft-lavender flight feather texture matching Screenshot 1, 6, 7. */
function createWingTipGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#BBA0E6");
    grad.addColorStop(0.45, "#9A6CD1");
    grad.addColorStop(1.0, "#7D4BB8");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);
    // Subtle satin center quill highlight
    const sheen = ctx.createLinearGradient(32, 0, 96, 0);
    sheen.addColorStop(0, "rgba(255,255,255,0)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.16)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Glossy high-contrast plum-purple iris texture matching front & 3/4 references. */
function createEyeIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Deep plum base iris
    const baseGrad = ctx.createRadialGradient(cx, cy + 16, 18, cx, cy, size * 0.5);
    baseGrad.addColorStop(0.0, "#140724");
    baseGrad.addColorStop(0.56, "#2C104A");
    baseGrad.addColorStop(0.76, "#5C2A96");
    baseGrad.addColorStop(0.92, "#321354");
    baseGrad.addColorStop(1.0, "#1A0830");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Warm violet-rose lower crescent reflection
    const glow = ctx.createRadialGradient(cx, cy + 62, 6, cx, cy + 56, 78);
    glow.addColorStop(0.0, "rgba(182, 126, 240, 0.72)");
    glow.addColorStop(0.55, "rgba(128, 68, 196, 0.25)");
    glow.addColorStop(1.0, "rgba(128, 68, 196, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    // Deep velvet pupil center
    ctx.fillStyle = "#11051F";
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 64, 0, Math.PI * 2);
    ctx.fill();

    // Big crisp upper catchlight
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(cx + 38, cy - 42, 26, 22, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Tiny lower sparkle dot
    ctx.beginPath();
    ctx.arc(cx - 42, cy + 40, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft airbrushed rosy cheek blush texture (no hard oval edge!). */
function createBlushTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, "rgba(248, 148, 186, 0.78)");
    grad.addColorStop(0.5, "rgba(248, 168, 198, 0.36)");
    grad.addColorStop(1.0, "rgba(248, 168, 198, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBookCoverTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#6E38B5";
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = "#F5C443";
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

/** Sculpted plump rounded feather lobe geometry (extruded teardrop with smooth bevels). */
function createFeatherLobeGeometry(
  width: number,
  length: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.62, -length * 0.08, width * 0.65, -length * 0.68, 0, -length);
  shape.bezierCurveTo(-width * 0.65, -length * 0.68, -width * 0.62, -length * 0.08, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.55,
    bevelSize: width * 0.14,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth * 0.5);
  // Normalize UVs vertically (top=1 -> tip=0) so gradient textures paint tip-to-root!
  const pos = geo.attributes["position"];
  const uv = geo.attributes["uv"];
  if (pos && uv) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      uv.setXY(i, x / (width * 1.3) + 0.5, 1 + y / length);
    }
    uv.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

/** Rounded-corner square mortarboard geometry matching top/front/side views. */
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
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.center();
  return geo;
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
  beakUpper: THREE.Mesh;
  beakLower: THREE.Mesh;
  lidLeft: THREE.Mesh;
  lidRight: THREE.Mesh;
  eyeLeftGroup: THREE.Group;
  eyeRightGroup: THREE.Group;
  pupilLeft: THREE.Group;
  pupilRight: THREE.Group;
  browLeft: THREE.Mesh;
  browRight: THREE.Mesh;
  lashGroupLeft: THREE.Group;
  lashGroupRight: THREE.Group;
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

  // Procedural sculpted PBR maps
  const featherBump = createFeatherBumpTexture();
  featherBump.anisotropy = maxAniso;
  const mantleTex = createMantleGradientTexture();
  mantleTex.anisotropy = maxAniso;
  const wingTipTex = createWingTipGradientTexture();
  wingTipTex.anisotropy = maxAniso;
  const irisTex = createEyeIrisTexture();
  irisTex.anisotropy = maxAniso;
  const blushTex = createBlushTexture();

  // Exact Meshy clay-satin materials tuned to all 7 screenshots
  const matHeadPurple = new THREE.MeshPhysicalMaterial({
    color: 0x9b70cf,
    bumpMap: featherBump,
    bumpScale: 0.014,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.56,
    sheenColor: new THREE.Color(0xf1e1ff),
    sheenRoughness: 0.65,
  });
  const matMantle = new THREE.MeshPhysicalMaterial({
    map: mantleTex,
    bumpMap: featherBump,
    bumpScale: 0.018,
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xf4ebff),
  });
  const matWingTip = new THREE.MeshPhysicalMaterial({
    map: wingTipTex,
    bumpMap: featherBump,
    bumpScale: 0.012,
    roughness: 0.68,
    metalness: 0.0,
    sheen: 0.52,
    sheenColor: new THREE.Color(0xead6ff),
  });
  const matPurpleDeep = new THREE.MeshPhysicalMaterial({
    color: 0x6f31ab,
    roughness: 0.66,
    metalness: 0.02,
    sheen: 0.42,
    sheenColor: new THREE.Color(0xdcb4ff),
  });
  const matCapBoard = new THREE.MeshPhysicalMaterial({
    color: 0x672ea2,
    roughness: 0.64,
    metalness: 0.02,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xcfa5f7),
  });
  const matPurpleSoft = new THREE.MeshPhysicalMaterial({
    color: 0xb18be0,
    bumpMap: featherBump,
    bumpScale: 0.014,
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.42,
    sheenColor: new THREE.Color(0xf6eeff),
  });
  const matWhite = new THREE.MeshPhysicalMaterial({
    color: 0xfbf7ff,
    bumpMap: featherBump,
    bumpScale: 0.015,
    roughness: 0.8,
    metalness: 0.0,
    sheen: 0.36,
    sheenColor: new THREE.Color(0xffffff),
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xfcb52e,
    roughness: 0.34,
    metalness: 0.38,
  });
  const matGoldRich = new THREE.MeshStandardMaterial({
    color: 0xf5c03c,
    roughness: 0.24,
    metalness: 0.78,
  });
  const matOrangeFeet = new THREE.MeshPhysicalMaterial({
    color: 0xfca82b,
    roughness: 0.46,
    metalness: 0.02,
    sheen: 0.2,
    sheenColor: new THREE.Color(0xffdfa3),
  });
  const matBeakUpper = new THREE.MeshStandardMaterial({
    color: 0xffb32c,
    roughness: 0.38,
    metalness: 0.03,
  });
  const matBeakLower = new THREE.MeshStandardMaterial({
    color: 0xe69119,
    roughness: 0.46,
    metalness: 0.03,
  });
  const matTongue = new THREE.MeshStandardMaterial({
    color: 0xef728a,
    roughness: 0.56,
  });
  const matGlassesFrame = new THREE.MeshStandardMaterial({
    color: 0x3f176d,
    roughness: 0.24,
    metalness: 0.16,
  });
  const matGlassLens = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.14,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const matSclera = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.18,
    clearcoat: 0.65,
  });
  const matIris = new THREE.MeshPhysicalMaterial({
    map: irisTex,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const matDarkPlum = new THREE.MeshStandardMaterial({
    color: 0x260d42,
    roughness: 0.32,
    metalness: 0.05,
  });
  const matBlush = new THREE.MeshBasicMaterial({
    map: blushTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
  });

  // Shared geometries across repeating parts (deduplicated disposal on unmount!)
  const geoToe = new THREE.CapsuleGeometry(0.056, 0.19, 8, 14);
  const geoAnkle = new THREE.CylinderGeometry(0.072, 0.084, 0.18, 14);
  const geoBellyPetal = createFeatherLobeGeometry(0.185, 0.21, 0.06);
  const geoTailPetal = createFeatherLobeGeometry(0.19, 0.26, 0.07);
  const geoCheekTuft = createFeatherLobeGeometry(0.19, 0.25, 0.08);
  const geoShoulderFeather = createFeatherLobeGeometry(0.24, 0.34, 0.09);
  const geoMidWhiteFeather = createFeatherLobeGeometry(0.205, 0.36, 0.085);
  const geoOuterFlightFeather = createFeatherLobeGeometry(0.185, 0.44, 0.08);
  const geoTasselStrand = new THREE.CapsuleGeometry(0.022, 0.17, 6, 10);
  const geoBlush = new THREE.PlaneGeometry(0.27, 0.18);
  const geoSclera = new THREE.SphereGeometry(0.195, 28, 22);
  const geoIris = new THREE.CircleGeometry(0.145, 32);
  const geoLid = new THREE.SphereGeometry(0.204, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.68);
  const geoLashArc = new THREE.TorusGeometry(0.182, 0.019, 10, 24, Math.PI * 0.72);
  const geoLashFlick = new THREE.CapsuleGeometry(0.013, 0.06, 4, 8);
  const geoHappyArc = new THREE.TorusGeometry(0.115, 0.026, 10, 24, Math.PI);
  const geoBrowArc = new THREE.TorusGeometry(0.145, 0.022, 10, 24, Math.PI * 0.56);
  const geoRim = new THREE.TorusGeometry(0.246, 0.024, 16, 42);
  const geoLens = new THREE.CircleGeometry(0.236, 36);
  const geoHinge = new THREE.BoxGeometry(0.056, 0.052, 0.056);
  const geoTemple = new THREE.BoxGeometry(0.028, 0.04, 0.44);
  const geoBookCover = new THREE.BoxGeometry(0.46, 0.56, 0.05);
  const geoTrophyHandle = new THREE.TorusGeometry(0.09, 0.02, 8, 16, Math.PI);
  const geoHpCup = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20);
  const geoHpCushion = new THREE.TorusGeometry(0.13, 0.04, 10, 20);

  const root = new THREE.Group();

  // ---- Feet (exact wide-spread golden-orange 3-toe feet flush at y = 0) ----
  const buildFoot = (side: -1 | 1) => {
    const foot = new THREE.Group();
    foot.position.set(side * 0.27, 0.0, 0.05);

    const toeAngles = [-0.52, 0.0, 0.5];
    const toeLengths = [0.95, 1.08, 0.9];
    for (let i = 0; i < 3; i++) {
      const toe = new THREE.Mesh(geoToe, matOrangeFeet);
      toe.scale.set(1.04, toeLengths[i]!, 0.88);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = -toeAngles[i]! * side;
      toe.position.set(
        Math.sin(toeAngles[i]! * side) * 0.125,
        0.052,
        0.09 + Math.cos(toeAngles[i]!) * 0.035,
      );
      toe.castShadow = true;
      toe.receiveShadow = true;
      foot.add(toe);
    }

    // Plump heel pad on underside (matches Screenshot 3!)
    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), matOrangeFeet);
    heel.scale.set(1.05, 0.65, 1.12);
    heel.position.set(0, 0.058, -0.02);
    heel.castShadow = true;
    foot.add(heel);

    // Stubby vertical leg joining flush into torso bottom
    const ankle = new THREE.Mesh(geoAnkle, matOrangeFeet);
    ankle.position.set(0, 0.14, -0.02);
    ankle.castShadow = true;
    foot.add(ankle);

    return foot;
  };
  const footLeft = buildFoot(-1);
  const footRight = buildFoot(1);
  root.add(footLeft, footRight);

  // ---- Body Pivot (plump pear body, scalloped white belly, back mantle, draped scarf) ----
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.7;
  root.add(bodyPivot);

  // Smooth plump rounded owl body (all-white base matching underside Screenshot 3!)
  const torsoPoints = [
    new THREE.Vector2(0.0, -0.54),
    new THREE.Vector2(0.32, -0.52),
    new THREE.Vector2(0.55, -0.35),
    new THREE.Vector2(0.64, -0.08),
    new THREE.Vector2(0.59, 0.2),
    new THREE.Vector2(0.46, 0.44),
    new THREE.Vector2(0.0, 0.5),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPoints, 42), matWhite);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Soft purple-to-lavender back mantle wrapping behind the shoulders (Screenshot 6!)
  const backMantle = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 32, 24, Math.PI * 0.14, Math.PI * 0.72, 0.2, Math.PI * 0.62),
    matMantle,
  );
  backMantle.rotation.y = Math.PI;
  backMantle.scale.set(1.06, 0.96, 1.03);
  backMantle.position.set(0, 0.08, -0.05);
  backMantle.castShadow = true;
  backMantle.receiveShadow = true;
  bodyPivot.add(backMantle);

  // Sculpted scalloped creamy-white belly feather petals (front 3 overlapping rows!)
  const bellyRows = [
    { y: 0.24, count: 5, radius: 0.535, scale: 0.95 },
    { y: 0.06, count: 6, radius: 0.595, scale: 1.0 },
    { y: -0.14, count: 5, radius: 0.57, scale: 1.05 },
  ];
  for (const row of bellyRows) {
    for (let i = 0; i < row.count; i++) {
      const frac = row.count === 1 ? 0 : i / (row.count - 1) - 0.5;
      const angle = frac * 1.48;
      const petal = new THREE.Mesh(geoBellyPetal, matWhite);
      petal.scale.setScalar(row.scale);
      petal.position.set(Math.sin(angle) * row.radius, row.y, Math.cos(angle) * row.radius + 0.02);
      petal.rotation.y = angle;
      petal.rotation.x = 0.24;
      petal.receiveShadow = true;
      bodyPivot.add(petal);
    }
  }

  // Fluffy rounded white tail tuft peeking out cleanly at the bottom back (Screenshot 6!)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.34, -0.44);
  for (let i = -1; i <= 1; i++) {
    const tuft = new THREE.Mesh(geoTailPetal, matWhite);
    tuft.position.set(i * 0.14, 0.06, -0.06 - Math.abs(i) * -0.02);
    tuft.rotation.y = Math.PI + i * 0.3;
    tuft.rotation.x = 0.42;
    tuft.scale.set(1.05, i === 0 ? 1.08 : 0.92, 1.0);
    tuft.castShadow = true;
    tailGroup.add(tuft);
  }
  bodyPivot.add(tailGroup);

  // Draped plump purple neck scarf wrapping cleanly 360° (Screenshots 1, 4, 5, 6, 7!)
  const scarfCollarPivot = new THREE.Group();
  scarfCollarPivot.position.set(0, 0.42, 0.02);

  const scarfMain = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.125, 22, 48), matPurpleDeep);
  scarfMain.scale.set(1.08, 1.0, 0.92);
  scarfMain.rotation.x = Math.PI / 2 + 0.06;
  scarfMain.castShadow = true;
  scarfMain.receiveShadow = true;
  scarfCollarPivot.add(scarfMain);

  // Soft front V-fold bib drape matching Screenshot 1 & 4
  const scarfFoldCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.42, 0.0, 0.22),
    new THREE.Vector3(-0.18, -0.15, 0.48),
    new THREE.Vector3(0.05, -0.2, 0.52),
    new THREE.Vector3(0.28, -0.11, 0.45),
    new THREE.Vector3(0.44, 0.02, 0.18),
  ]);
  const scarfFold = new THREE.Mesh(
    new THREE.TubeGeometry(scarfFoldCurve, 28, 0.105, 16, false),
    matPurpleDeep,
  );
  scarfFold.castShadow = true;
  scarfFold.receiveShadow = true;
  scarfCollarPivot.add(scarfFold);

  bodyPivot.add(scarfCollarPivot);

  // ---- Sculpted Layered 3D Wings (Front, Side, Back Cape Wrap!) ----
  const buildWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.49, 0.24, -0.02);

    // Core inner curved wing base to keep silhouettes solid from every angle
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), matPurpleSoft);
    core.scale.set(0.54, 1.38, 1.15);
    core.position.set(side * 0.16, -0.26, -0.04);
    core.rotation.z = side * 0.34;
    core.rotation.y = -side * 0.22;
    core.castShadow = true;
    pivot.add(core);

    // Layer 1: Purple-to-lavender shoulder covert feathers (wrapping front-to-back!)
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const feather = new THREE.Mesh(geoShoulderFeather, matMantle);
      const zOff = 0.16 - f * 0.44;
      feather.position.set(side * (0.14 + Math.sin(f * Math.PI) * 0.08), -0.02 - f * 0.02, zOff);
      feather.rotation.z = side * (0.48 - f * 0.16);
      feather.rotation.y = side * (Math.PI / 2 + 0.55 - f * 1.15);
      feather.castShadow = true;
      pivot.add(feather);
    }

    // Layer 2: Crisp creamy-white scalloped mid-row feathers (Screenshots 1, 5, 6, 7!)
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const feather = new THREE.Mesh(geoMidWhiteFeather, matWhite);
      const zOff = 0.2 - f * 0.5;
      feather.position.set(
        side * (0.2 + Math.sin(f * Math.PI) * 0.09),
        -0.18 + Math.cos(f * Math.PI) * 0.04,
        zOff,
      );
      feather.rotation.z = side * (0.58 - f * 0.22);
      feather.rotation.y = side * (Math.PI / 2 + 0.62 - f * 1.25);
      feather.castShadow = true;
      pivot.add(feather);
    }

    // Layer 3: Plump violet-lavender gradient outer flight feathers fanning down & back!
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      const feather = new THREE.Mesh(geoOuterFlightFeather, matWingTip);
      const zOff = 0.18 - f * 0.56;
      feather.position.set(side * (0.26 + Math.sin(f * Math.PI) * 0.1), -0.28 - f * 0.03, zOff);
      feather.scale.set(1.0, 0.94 + Math.sin(f * Math.PI) * 0.18, 1.0);
      feather.rotation.z = side * (0.64 - f * 0.28);
      feather.rotation.y = side * (Math.PI / 2 + 0.65 - f * 1.38);
      feather.castShadow = true;
      pivot.add(feather);
    }

    return pivot;
  };
  const wingLeft = buildWing(-1);
  const wingRight = buildWing(1);
  bodyPivot.add(wingLeft, wingRight);

  // ---- Head Pivot (large plump round owl head matching all 7 views) ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.9, 0.03);
  bodyPivot.add(headPivot);

  // Main rounded head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.635, 48, 36), matHeadPurple);
  head.scale.set(1.1, 0.94, 0.96);
  head.castShadow = true;
  head.receiveShadow = true;
  headPivot.add(head);

  // Soft scalloped cheek tufts flanking left & right (curved slightly backward like Screenshot 6 & 7)
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      const tuft = new THREE.Mesh(geoCheekTuft, i < 2 ? matPurpleSoft : matHeadPurple);
      const angle = 0.35 - f * 0.85;
      tuft.position.set(
        side * (0.62 - Math.abs(f - 0.45) * 0.07),
        0.22 - f * 0.42,
        -0.02 - f * 0.09,
      );
      tuft.rotation.z = side * (1.28 + angle * 0.45);
      tuft.rotation.y = -side * (0.28 + f * 0.14);
      tuft.scale.setScalar(0.86 + Math.sin(f * Math.PI) * 0.2);
      tuft.castShadow = true;
      headPivot.add(tuft);
    }
  }

  // Heart-shaped creamy-white facial mask (two rounded eye lobes + chin + crisp central forehead dip)
  const geoDiscLobe = new THREE.SphereGeometry(0.39, 32, 26);
  for (const side of [-1, 1] as const) {
    const lobe = new THREE.Mesh(geoDiscLobe, matWhite);
    lobe.scale.set(1.0, 0.99, 0.44);
    lobe.position.set(side * 0.21, 0.015, 0.45);
    lobe.receiveShadow = true;
    headPivot.add(lobe);
  }
  const discChin = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 20), matWhite);
  discChin.scale.set(1.24, 0.86, 0.4);
  discChin.position.set(0, -0.175, 0.455);
  headPivot.add(discChin);

  // Subtle purple widow's-peak feather chevron at top-center between the eyebrows!
  const foreheadPeak = new THREE.Mesh(geoCheekTuft, matHeadPurple);
  foreheadPeak.scale.set(0.95, 0.92, 0.85);
  foreheadPeak.position.set(0, 0.41, 0.56);
  foreheadPeak.rotation.x = -0.34;
  headPivot.add(foreheadPeak);

  // Airbrushed rosy cheek blush pads under lower outer glasses rims
  for (const side of [-1, 1] as const) {
    const blush = new THREE.Mesh(geoBlush, matBlush);
    blush.position.set(side * 0.41, -0.15, 0.565);
    blush.rotation.y = side * 0.46;
    blush.rotation.x = 0.08;
    headPivot.add(blush);
  }

  // ---- Glossy Eyes + Movable Pupils + Delicate Lashes + Eyelids + Happy Arcs ----
  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.23, 0.04, 0.545);

    const sclera = new THREE.Mesh(geoSclera, matSclera);
    sclera.scale.set(1.0, 1.03, 0.52);
    eyeGroup.add(sclera);

    // Movable iris/pupil group (with painted high-res glossy plum iris texture!)
    const pupilGroup = new THREE.Group();
    pupilGroup.position.set(0, 0, 0.104);
    const iris = new THREE.Mesh(geoIris, matIris);
    pupilGroup.add(iris);
    eyeGroup.add(pupilGroup);

    // Dark-plum upper lash line hugging top rim of eye
    const lashArc = new THREE.Mesh(geoLashArc, matDarkPlum);
    lashArc.rotation.z = Math.PI * 0.14;
    lashArc.position.set(0, 0.005, 0.095);

    // Cute delicate outer flicked eyelash pair (Screenshots 1 & 4!)
    const lashGroup = new THREE.Group();
    lashGroup.add(lashArc);
    for (let i = 0; i < 2; i++) {
      const flick = new THREE.Mesh(geoLashFlick, matDarkPlum);
      flick.position.set(side * (0.14 + i * 0.028), 0.12 - i * 0.045, 0.092);
      flick.rotation.z = -side * (0.68 + i * 0.36);
      lashGroup.add(flick);
    }
    eyeGroup.add(lashGroup);

    // Eyelid (scales smoothly along Y for natural auto-blink)
    const lid = new THREE.Mesh(geoLid, matHeadPurple);
    lid.scale.set(1.02, 0.08, 0.6);
    lid.position.set(0, 0.12, 0.032);
    eyeGroup.add(lid);

    // Happy smiling arc eye (visible during Happy / Celebrate / Wink)
    const arc = new THREE.Mesh(geoHappyArc, matDarkPlum);
    arc.position.set(0, -0.02, 0.125);
    arc.visible = false;
    eyeGroup.add(arc);

    headPivot.add(eyeGroup);
    return { eyeGroup, pupilGroup, lid, lashGroup, arc };
  };
  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);

  // Expressive thin arched eyebrows floating neatly above the glasses rims
  const browLeft = new THREE.Mesh(geoBrowArc, matPurpleDeep);
  browLeft.rotation.z = Math.PI * 0.22 - 0.12;
  browLeft.position.set(-0.23, 0.25, 0.59);
  const browRight = new THREE.Mesh(geoBrowArc, matPurpleDeep);
  browRight.rotation.z = Math.PI * 0.22 + 0.12;
  browRight.position.set(0.23, 0.25, 0.59);
  headPivot.add(browLeft, browRight);

  // ---- Deep Dark-Purple Round Glasses with Hinges & Straight Temple Arms ----
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.035, 0.655);
  for (const side of [-1, 1] as const) {
    const rim = new THREE.Mesh(geoRim, matGlassesFrame);
    rim.position.set(side * 0.246, 0, 0);
    glasses.add(rim);

    const lens = new THREE.Mesh(geoLens, matGlassLens);
    lens.position.set(side * 0.246, 0, 0.004);
    glasses.add(lens);

    // Hinge block on outer rim
    const hinge = new THREE.Mesh(geoHinge, matGlassesFrame);
    hinge.position.set(side * 0.505, 0.015, -0.01);
    glasses.add(hinge);

    // Straight flat temple arm running cleanly into cheek feathers (Screenshots 5 & 7!)
    const temple = new THREE.Mesh(geoTemple, matGlassesFrame);
    temple.position.set(side * 0.545, 0.015, -0.23);
    temple.rotation.y = side * 0.16;
    glasses.add(temple);
  }
  const bridge = new THREE.Mesh(
    new THREE.TorusGeometry(0.056, 0.019, 10, 18, Math.PI),
    matGlassesFrame,
  );
  bridge.position.set(0, 0.025, 0.004);
  glasses.add(bridge);
  headPivot.add(glasses);

  // ---- Articulated Two-Part Golden-Orange Beak + Coral Tongue ----
  const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.22, 20), matBeakUpper);
  beakUpper.scale.set(1.08, 1.0, 0.85);
  beakUpper.rotation.x = Math.PI / 2 + 0.14;
  beakUpper.position.set(0, -0.068, 0.665);
  beakUpper.castShadow = true;
  headPivot.add(beakUpper);

  const beakLower = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.165, 20), matBeakLower);
  beakLower.scale.set(0.95, 1.0, 0.78);
  beakLower.rotation.x = Math.PI / 2 + 0.52;
  beakLower.position.set(0, -0.148, 0.625);
  headPivot.add(beakLower);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), matTongue);
  tongue.scale.set(1.02, 0.52, 0.92);
  tongue.position.set(0, 0.015, -0.018);
  beakLower.add(tongue);

  // ---- Graduation Cap (tilted upward in front!) & Ribbed Sculpted Gold Tassel ----
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.45, -0.04);
  capGroup.rotation.set(-0.18, 0.08, 0.04);

  const skullcap = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.54, 0.24, 38), matPurpleDeep);
  skullcap.position.y = 0.02;
  skullcap.castShadow = true;
  skullcap.receiveShadow = true;
  capGroup.add(skullcap);

  const boardGeo = createRoundedSquareBoardGeometry(1.16, 0.09, 0.065);
  const board = new THREE.Mesh(boardGeo, matCapBoard);
  board.rotation.x = Math.PI / 2;
  board.rotation.z = Math.PI / 4;
  board.position.y = 0.17;
  board.castShadow = true;
  board.receiveShadow = true;
  capGroup.add(board);

  // Top gold button
  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), matGoldRich);
  capButton.scale.set(1.05, 0.55, 1.05);
  capButton.position.y = 0.22;
  capGroup.add(capButton);

  // Thick curved gold cord draping smoothly over the left rim (viewer's left!)
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.22, 0.0),
    new THREE.Vector3(-0.34, 0.22, 0.06),
    new THREE.Vector3(-0.61, 0.18, 0.11),
    new THREE.Vector3(-0.67, 0.07, 0.13),
  ]);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 22, 0.032, 10, false), matGold);
  cord.castShadow = true;
  capGroup.add(cord);

  // Sculpted ribbed golden tassel pivot (matches Screenshots 1 & 7!)
  const tasselPivot = new THREE.Group();
  tasselPivot.position.set(-0.67, 0.07, 0.13);

  const tasselDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 10), matGold);
  tasselDrop.position.y = -0.09;
  tasselDrop.castShadow = true;
  tasselPivot.add(tasselDrop);

  const tasselRing = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.018, 10, 18), matGoldRich);
  tasselRing.rotation.x = Math.PI / 2;
  tasselRing.position.y = -0.18;
  tasselPivot.add(tasselRing);

  const tasselCore = new THREE.Mesh(new THREE.ConeGeometry(0.096, 0.26, 16), matGold);
  tasselCore.position.y = -0.32;
  tasselCore.castShadow = true;
  tasselPivot.add(tasselCore);

  // 8 sculpted golden tassel strands around the bell
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const strand = new THREE.Mesh(geoTasselStrand, i % 2 === 0 ? matGold : matGoldRich);
    strand.position.set(Math.cos(a) * 0.056, -0.31, Math.sin(a) * 0.056);
    strand.rotation.z = Math.cos(a) * 0.2;
    strand.rotation.x = -Math.sin(a) * 0.2;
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
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 12), matGoldRich);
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
  const starMesh = new THREE.Mesh(starGeo, matGoldRich);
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
    matGoldRich,
  );
  propTrophy.add(cup);
  for (const s of [-1, 1] as const) {
    const handle = new THREE.Mesh(geoTrophyHandle, matGoldRich);
    handle.rotation.z = s === 1 ? -Math.PI / 2 : Math.PI / 2;
    handle.position.set(s * 0.2, 0.39, 0);
    propTrophy.add(handle);
  }
  propTrophy.visible = false;
  bodyPivot.add(propTrophy);

  const propHeadphones = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 12, 32, Math.PI), matPurpleDeep);
  band.position.set(0, 0.05, -0.02);
  propHeadphones.add(band);
  for (const s of [-1, 1] as const) {
    const cupOuter = new THREE.Mesh(geoHpCup, matPurpleDeep);
    cupOuter.rotation.z = Math.PI / 2;
    cupOuter.position.set(s * 0.67, 0.02, 0);
    const cushion = new THREE.Mesh(geoHpCushion, matPurpleSoft);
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
    const ms = new THREE.Mesh(miniStarGeo, matGoldRich);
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
    lashGroupLeft: leftEye.lashGroup,
    lashGroupRight: rightEye.lashGroup,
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

    // Sync declarative state prop changes cleanly
    useEffect(() => {
      if (stateRef.current !== state) {
        stateRef.current = state;
        stateElapsedRef.current = 0;
        setDisplayState(state);
      }
    }, [state]);

    // Subscribe to live TTS / Web Speech speaking state for beak lip-sync
    useEffect(() => {
      globalSpeakingRef.current = getSpeechState().speaking;
      return subscribeSpeechState((s) => {
        globalSpeakingRef.current = s.speaking;
      });
    }, []);

    // Stable imperative API object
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
      scene.background = new THREE.Color(0xf3eefb);
      scene.fog = new THREE.Fog(0xf3eefb, 8.0, 17);

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
      camera.position.copy(_defaultCamPos);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      // Studio PBR environment reflections
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      pmremGenerator.dispose();

      // Soft studio clay 3-point lighting rig (matching Meshy preview warmth + crisp rim)
      const hemi = new THREE.HemisphereLight(0xfaf6ff, 0xdcc7f2, 1.15);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.0);
      keyLight.position.set(3.4, 5.2, 4.6);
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

      const rimLight = new THREE.DirectionalLight(0xd1b8ff, 1.05);
      rimLight.position.set(-3.4, 3.0, -3.5);
      scene.add(rimLight);

      // Soft circular studio floor & contact shadow
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(6.5, 48),
        new THREE.MeshStandardMaterial({ color: 0xeae2f8, roughness: 0.96, metalness: 0.0 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const stageRing = new THREE.Mesh(
        new THREE.RingGeometry(1.12, 1.2, 48),
        new THREE.MeshBasicMaterial({
          color: 0xd0baf4,
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide,
        }),
      );
      stageRing.rotation.x = -Math.PI / 2;
      stageRing.position.y = 0.005;
      scene.add(stageRing);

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
      controls.minDistance = 2.8;
      controls.maxDistance = 7.6;
      // Allow crisp 360° top, front, side, and back inspection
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

        // Smooth return of transient states to idle (paused while speaking)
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

        // Natural automatic random blinking
        if (t >= nextBlinkAt) {
          blinkAmount = 1;
          nextBlinkAt = t + 2.4 + Math.random() * 2.6;
        }
        blinkAmount = THREE.MathUtils.damp(blinkAmount, 0, 15, dt);

        const gazeX = pointerRef.current.active ? pointerRef.current.x : 0;
        const gazeY = pointerRef.current.active ? pointerRef.current.y : 0;

        let bodyY = 0.7 + Math.sin(t * 2.1) * 0.02;
        let bodyScaleY = 1 + Math.sin(t * 2.1) * 0.016;
        let bodyRotZ = Math.sin(t * 1.1) * 0.02;
        let headRotX = 0.02 - gazeY * 0.07;
        let headRotY = Math.sin(t * 0.85) * 0.05 + gazeX * 0.14;
        let headRotZ = Math.sin(t * 1.2) * 0.025;
        let wingLZ = 0.08 + Math.sin(t * 2.1) * 0.03;
        let wingLX = 0;
        let wingRZ = -0.08 - Math.sin(t * 2.1) * 0.03;
        let wingRX = 0;
        let footLY = 0.0;
        let footRY = 0.0;
        let footLRotX = 0;
        let footRRotX = 0;
        let browAngle = 0.12;
        let browY = 0.25;
        let useHappyEyes = false;
        let winkRight = false;
        let forceLid = blinkAmount * 0.94;
        let eyeScale = 1.0;
        let pupilOffsetX = gazeX * 0.026;
        let pupilOffsetY = gazeY * 0.02;

        // Context props
        rig.propBook.visible = active === "reading" || active === "writing";
        rig.propStar.visible = active === "happy" || active === "encouraging";
        rig.propTrophy.visible = active === "celebrate";
        rig.propHeadphones.visible = active === "listening";
        rig.sparkles.visible = active === "excited" || active === "celebrate";

        switch (active) {
          case "greeting":
            wingRZ = -1.55 + Math.sin(t * 9.5) * 0.32;
            headRotZ = -0.09;
            bodyY += Math.abs(Math.sin(t * 4.2)) * 0.04;
            footRY = Math.max(0, Math.sin(t * 4.2)) * 0.04;
            footRRotX = Math.max(0, Math.sin(t * 4.2)) * -0.16;
            break;
          case "happy":
            useHappyEyes = true;
            bodyY += Math.abs(Math.sin(t * 5.2)) * 0.075;
            wingLZ = 0.58 + Math.sin(t * 6.5) * 0.18;
            wingRZ = -0.58 - Math.sin(t * 6.5) * 0.18;
            footLY = Math.max(0, Math.sin(t * 5.2)) * 0.055;
            footRY = Math.max(0, -Math.sin(t * 5.2)) * 0.055;
            browY = 0.29;
            break;
          case "thinking":
            headRotZ = 0.16;
            headRotY = 0.16 + Math.sin(t * 1.2) * 0.08;
            wingRZ = -1.2;
            wingRX = -0.58;
            browAngle = -0.22;
            browY = 0.285;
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
            eyeScale = 1.1;
            browY = 0.3;
            winkRight = Math.sin(t * 2.5) > 0.72;
            break;
          case "surprised":
            eyeScale = 1.16;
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
            browY = 0.28;
            footLY = Math.max(0, Math.sin(t * 3.0)) * 0.025;
            break;
          case "incorrect":
            headRotZ = -0.14;
            headRotY = Math.sin(t * 4.5) * 0.11;
            browAngle = -0.3;
            browY = 0.23;
            wingLZ = 0.04;
            wingRZ = -0.04;
            bodyScaleY = 0.96;
            pupilOffsetY = -0.015;
            break;
          case "hint":
            headRotZ = 0.12;
            wingLZ = 1.18 + Math.sin(t * 4.8) * 0.14;
            wingLX = -0.28;
            browY = 0.295;
            browAngle = 0.05;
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
            wingLZ = 0.36 + Math.sin(t * 4.8) * 0.14;
            wingRZ = -0.36 - Math.sin(t * 4.8) * 0.14;
            break;
          case "teaching":
            wingRZ = -1.32 + Math.sin(t * 3.6) * 0.18;
            wingRX = -0.35;
            headRotY = -0.08 + Math.sin(t * 1.6) * 0.08;
            browY = 0.285;
            break;
          case "writing":
            headRotX = 0.22;
            wingRX = -0.62;
            wingRZ = -0.45 + Math.sin(t * 6.0) * 0.16;
            wingLX = -0.45;
            wingLZ = 0.34;
            pupilOffsetY = -0.022;
            break;
          case "goodbye":
            wingLZ = 1.55 + Math.sin(t * 8.0) * 0.32;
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
          Math.PI * 0.22 - browAngle,
          d,
          dt,
        );
        rig.browRight.rotation.z = THREE.MathUtils.damp(
          rig.browRight.rotation.z,
          Math.PI * 0.22 + browAngle,
          d,
          dt,
        );
        rig.browLeft.position.y = THREE.MathUtils.damp(rig.browLeft.position.y, browY, d, dt);
        rig.browRight.position.y = THREE.MathUtils.damp(rig.browRight.position.y, browY, d, dt);

        rig.happyArcLeft.visible = useHappyEyes;
        rig.happyArcRight.visible = useHappyEyes || winkRight;
        rig.lashGroupLeft.visible = !useHappyEyes;
        rig.lashGroupRight.visible = !useHappyEyes && !winkRight;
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
          useHappyEyes ? 0.01 : Math.max(0.08, forceLid),
          18,
          dt,
        );
        rig.lidRight.scale.y = THREE.MathUtils.damp(
          rig.lidRight.scale.y,
          useHappyEyes || winkRight ? 0.01 : Math.max(0.08, forceLid),
          18,
          dt,
        );
        rig.eyeLeftGroup.scale.setScalar(
          THREE.MathUtils.damp(rig.eyeLeftGroup.scale.x, eyeScale, 10, dt),
        );
        rig.eyeRightGroup.scale.setScalar(
          THREE.MathUtils.damp(rig.eyeRightGroup.scale.x, eyeScale, 10, dt),
        );

        // Two-part beak lip-sync synced with speaking API or live TTS audio
        const beakOpen = isTalking
          ? 0.22 + Math.abs(Math.sin(t * 16.5)) * 0.44
          : active === "surprised"
            ? 0.42
            : active === "happy" || active === "celebrate" || active === "greeting"
              ? 0.22
              : 0.08;
        rig.beakLower.rotation.x = THREE.MathUtils.damp(
          rig.beakLower.rotation.x,
          Math.PI / 2 + 0.36 + beakOpen,
          20,
          dt,
        );
        rig.beakUpper.rotation.x = THREE.MathUtils.damp(
          rig.beakUpper.rotation.x,
          Math.PI / 2 + 0.14 - beakOpen * 0.2,
          20,
          dt,
        );

        // Secondary motion: tassel pendulum, tail wag & gentle scarf bounce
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

        // Deduplicated disposal for shared geometries, materials, and textures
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
            src={NOOR_SHEET_REF}
            alt="المرجع ثلاثي الأبعاد الرسمي لشخصية نور"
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
