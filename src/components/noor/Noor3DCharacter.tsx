import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { getSpeechState, subscribeSpeechState } from "@/lib/audio";
import { getNoorStateSpec, type NoorState } from "@/lib/noor-states";
import { cn } from "@/lib/utils";

const NOOR_SHEET_REF = "/assets/aistudio/WhatsApp_Image_2026-12-05_at_9.02.50_PM_477d9ccf.jpeg";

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
const _defaultCamPos = new THREE.Vector3(0, 1.48, 5.15);
const _defaultTarget = new THREE.Vector3(0, 1.18, 0);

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

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(74, 38, 120, 0.34)");
    grad.addColorStop(0.55, "rgba(74, 38, 120, 0.14)");
    grad.addColorStop(1, "rgba(74, 38, 120, 0)");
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

function createSatchelEmblemTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#5B2D90";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#F6C445";
    ctx.lineWidth = 16;
    ctx.strokeRect(16, 16, 224, 224);
    ctx.fillStyle = "#F6C445";
    ctx.beginPath();
    ctx.moveTo(128, 92);
    ctx.quadraticCurveTo(90, 74, 56, 86);
    ctx.lineTo(56, 174);
    ctx.quadraticCurveTo(90, 162, 128, 180);
    ctx.quadraticCurveTo(166, 162, 200, 174);
    ctx.lineTo(200, 86);
    ctx.quadraticCurveTo(166, 74, 128, 92);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#5B2D90";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 94);
    ctx.lineTo(128, 178);
    ctx.stroke();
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
  lashLeft: THREE.Mesh;
  lashRight: THREE.Mesh;
  happyArcLeft: THREE.Mesh;
  happyArcRight: THREE.Mesh;
  tasselPivot: THREE.Group;
  tailGroup: THREE.Group;
  satchelPivot: THREE.Group;
  scarfTailPivot: THREE.Group;
  propBook: THREE.Group;
  propStar: THREE.Group;
  propTrophy: THREE.Group;
  propHeadphones: THREE.Group;
  sparkles: THREE.Group;
}

function buildNoorRig(renderer: THREE.WebGLRenderer): NoorRig {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Official clay-inspired Noor palette matching attached reference sheets
  const matPurple = new THREE.MeshPhysicalMaterial({
    color: 0x8f5cc9,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.52,
    sheenColor: new THREE.Color(0xedd9ff),
    sheenRoughness: 0.62,
  });
  const matPurpleDeep = new THREE.MeshPhysicalMaterial({
    color: 0x6934ac,
    roughness: 0.66,
    metalness: 0.02,
    sheen: 0.44,
    sheenColor: new THREE.Color(0xdcb9ff),
  });
  const matPurpleLight = new THREE.MeshPhysicalMaterial({
    color: 0xad84de,
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.38,
    sheenColor: new THREE.Color(0xf4ebff),
  });
  const matWhite = new THREE.MeshPhysicalMaterial({
    color: 0xfcf9ff,
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.28,
    sheenColor: new THREE.Color(0xffffff),
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xf6c445,
    roughness: 0.24,
    metalness: 0.82,
  });
  const matBeak = new THREE.MeshStandardMaterial({
    color: 0xf7b92e,
    roughness: 0.4,
    metalness: 0.04,
  });
  const matBeakDark = new THREE.MeshStandardMaterial({
    color: 0xde9116,
    roughness: 0.46,
    metalness: 0.04,
  });
  const matGlassesFrame = new THREE.MeshStandardMaterial({
    color: 0x512385,
    roughness: 0.26,
    metalness: 0.18,
  });
  const matGlassLens = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.18,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const matIris = new THREE.MeshStandardMaterial({
    color: 0x24103c,
    roughness: 0.06,
    metalness: 0.14,
  });
  const matIrisRing = new THREE.MeshStandardMaterial({
    color: 0x7a3ec2,
    roughness: 0.14,
    metalness: 0.1,
  });
  const matShine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const matBlush = new THREE.MeshStandardMaterial({
    color: 0xf8a6c7,
    roughness: 0.9,
    transparent: true,
    opacity: 0.58,
  });
  const matTongue = new THREE.MeshStandardMaterial({
    color: 0xe86c8c,
    roughness: 0.58,
  });

  const satchelTex = createSatchelEmblemTexture();
  satchelTex.anisotropy = maxAniso;
  const matSatchelFront = new THREE.MeshStandardMaterial({
    map: satchelTex,
    roughness: 0.68,
    metalness: 0.05,
  });

  // Shared geometries to minimize GPU memory and shader overhead
  const geoToe = new THREE.CapsuleGeometry(0.068, 0.17, 6, 12);
  const geoAnkle = new THREE.CylinderGeometry(0.072, 0.092, 0.17, 12);
  const geoBellyTuft = new THREE.SphereGeometry(0.118, 12, 10);
  const geoTailFeather = new THREE.CapsuleGeometry(0.11, 0.28, 6, 12);
  const geoWingTip = new THREE.CapsuleGeometry(0.078, 0.22, 6, 10);
  const geoCheekTuft = new THREE.ConeGeometry(0.11, 0.24, 10);
  const geoDiscHalf = new THREE.SphereGeometry(0.365, 22, 18);
  const geoBlush = new THREE.SphereGeometry(0.088, 12, 10);
  const geoSclera = new THREE.SphereGeometry(0.188, 22, 18);
  const geoIrisRing = new THREE.SphereGeometry(0.148, 18, 14);
  const geoPupil = new THREE.SphereGeometry(0.122, 18, 14);
  const geoShineBig = new THREE.SphereGeometry(0.044, 10, 8);
  const geoShineSmall = new THREE.SphereGeometry(0.021, 8, 6);
  const geoLid = new THREE.SphereGeometry(0.198, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.66);
  const geoHappyArc = new THREE.TorusGeometry(0.115, 0.026, 10, 20, Math.PI);
  const geoLash = new THREE.CapsuleGeometry(0.016, 0.075, 4, 8);
  const geoBrow = new THREE.CapsuleGeometry(0.027, 0.155, 6, 10);
  const geoRim = new THREE.TorusGeometry(0.242, 0.028, 14, 36);
  const geoLens = new THREE.CircleGeometry(0.23, 32);
  const geoTemple = new THREE.BoxGeometry(0.034, 0.034, 0.42);
  const geoBookCover = new THREE.BoxGeometry(0.46, 0.56, 0.05);
  const geoTrophyHandle = new THREE.TorusGeometry(0.09, 0.02, 8, 16, Math.PI);
  const geoHpCup = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20);
  const geoHpCushion = new THREE.TorusGeometry(0.13, 0.04, 10, 20);

  const root = new THREE.Group();

  // ---- Feet (left & right articulated independently, grounded flush at y = 0) ----
  const buildFoot = (side: -1 | 1) => {
    const foot = new THREE.Group();
    foot.position.set(side * 0.27, 0.07, 0.06);
    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(geoToe, matBeak);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = -i * 0.34;
      toe.position.set(i * 0.09, 0, 0.11 - Math.abs(i) * 0.03);
      toe.castShadow = true;
      foot.add(toe);
    }
    const ankle = new THREE.Mesh(geoAnkle, matBeakDark);
    ankle.position.set(0, 0.085, -0.02);
    foot.add(ankle);
    return foot;
  };
  const footLeft = buildFoot(-1);
  const footRight = buildFoot(1);
  root.add(footLeft, footRight);

  // ---- Body Pivot (for breathing, hopping & sway) ----
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.72;
  root.add(bodyPivot);

  // Plump clay owl torso (Lathe profile)
  const torsoPoints = [
    new THREE.Vector2(0.0, -0.56),
    new THREE.Vector2(0.34, -0.54),
    new THREE.Vector2(0.58, -0.34),
    new THREE.Vector2(0.66, -0.04),
    new THREE.Vector2(0.59, 0.28),
    new THREE.Vector2(0.45, 0.48),
    new THREE.Vector2(0.0, 0.52),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPoints, 32), matPurple);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // White fluffy belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.52, 26, 20), matWhite);
  belly.scale.set(0.96, 1.0, 0.64);
  belly.position.set(0, -0.08, 0.34);
  belly.receiveShadow = true;
  bodyPivot.add(belly);

  // Scalloped belly feather tufts (reusing shared geometry)
  for (let row = 0; row < 3; row++) {
    const count = 4 - row;
    for (let i = 0; i < count; i++) {
      const tuft = new THREE.Mesh(geoBellyTuft, matWhite);
      tuft.scale.set(1.02, 1.15, 0.5);
      const spread = (i - (count - 1) / 2) * 0.22;
      tuft.position.set(spread, 0.1 - row * 0.18, 0.59 - Math.abs(spread) * 0.18 - row * 0.04);
      bodyPivot.add(tuft);
    }
  }

  // Tail feathers at back
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.36, -0.52);
  for (let i = -1; i <= 1; i++) {
    const feather = new THREE.Mesh(geoTailFeather, i === 0 ? matPurpleDeep : matPurple);
    feather.scale.set(1, 1, 0.45);
    feather.rotation.x = 0.52;
    feather.rotation.z = i * 0.32;
    feather.position.set(i * 0.15, -0.04, -0.06);
    feather.castShadow = true;
    tailGroup.add(feather);
  }
  bodyPivot.add(tailGroup);

  // Crossbody purple satchel with gold book emblem (pivoted for gentle sway)
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 0.42, 0.26),
    new THREE.Vector3(-0.08, 0.14, 0.59),
    new THREE.Vector3(0.28, -0.1, 0.55),
    new THREE.Vector3(0.56, -0.18, 0.24),
  ]);
  const strap = new THREE.Mesh(
    new THREE.TubeGeometry(strapCurve, 22, 0.038, 10, false),
    matPurpleDeep,
  );
  bodyPivot.add(strap);

  const satchelPivot = new THREE.Group();
  satchelPivot.position.set(0.32, -0.12, 0.5);
  satchelPivot.rotation.set(0.08, 0.32, -0.08);
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.12), matPurpleDeep);
  bagBody.position.y = -0.1;
  bagBody.castShadow = true;
  satchelPivot.add(bagBody);
  const bagFront = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.25), matSatchelFront);
  bagFront.position.set(0, -0.1, 0.062);
  satchelPivot.add(bagFront);
  bodyPivot.add(satchelPivot);

  // Purple neck scarf collar + draped fluttering tail
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 16, 36), matPurpleDeep);
  scarf.rotation.x = Math.PI / 2 + 0.08;
  scarf.position.set(0, 0.42, 0.05);
  scarf.castShadow = true;
  bodyPivot.add(scarf);

  const scarfKnot = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 12), matPurple);
  scarfKnot.scale.set(1.22, 0.85, 0.85);
  scarfKnot.position.set(-0.22, 0.35, 0.44);
  bodyPivot.add(scarfKnot);

  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(-0.24, 0.34, 0.45);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.32, 0.06), matPurpleDeep);
  scarfTail.position.set(-0.06, -0.14, 0.03);
  scarfTail.rotation.set(-0.25, 0.2, 0.28);
  scarfTailPivot.add(scarfTail);
  bodyPivot.add(scarfTailPivot);

  // ---- Wings (layered purple + lavender + crisp white tips) ----
  const buildWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.57, 0.22, 0.0);

    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.285, 18, 16), matPurple);
    outer.scale.set(0.55, 1.44, 0.92);
    outer.position.set(side * 0.16, -0.26, 0.0);
    outer.rotation.z = side * 0.28;
    outer.castShadow = true;
    pivot.add(outer);

    for (let i = 0; i < 3; i++) {
      const tip = new THREE.Mesh(geoWingTip, i === 1 ? matWhite : matPurpleLight);
      tip.scale.set(0.75, 1.0, 0.65);
      tip.position.set(side * (0.18 + i * 0.045), -0.5 + i * 0.08, -0.04 + i * 0.06);
      tip.rotation.z = side * (0.4 + i * 0.12);
      tip.castShadow = true;
      pivot.add(tip);
    }

    const whiteLayer = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 12), matWhite);
    whiteLayer.scale.set(0.42, 0.85, 0.72);
    whiteLayer.position.set(side * 0.13, -0.32, 0.08);
    whiteLayer.rotation.z = side * 0.28;
    pivot.add(whiteLayer);

    return pivot;
  };
  const wingLeft = buildWing(-1);
  const wingRight = buildWing(1);
  bodyPivot.add(wingLeft, wingRight);

  // ---- Head Pivot ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.93, 0.04);
  bodyPivot.add(headPivot);

  // Main rounded clay head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.63, 32, 26), matPurple);
  head.scale.set(1.09, 0.95, 0.96);
  head.castShadow = true;
  head.receiveShadow = true;
  headPivot.add(head);

  // Fluffy cheek tufts on left/right
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 3; i++) {
      const tuft = new THREE.Mesh(geoCheekTuft, matPurpleLight);
      tuft.rotation.z = -side * (1.28 + i * 0.16);
      tuft.position.set(side * 0.63, 0.08 - i * 0.12, -0.04);
      headPivot.add(tuft);
    }
  }

  // Heart-shaped white facial disc (two overlapping ovals + lower chin pad)
  for (const side of [-1, 1] as const) {
    const disc = new THREE.Mesh(geoDiscHalf, matWhite);
    disc.scale.set(1.0, 0.98, 0.42);
    disc.position.set(side * 0.2, 0.015, 0.445);
    headPivot.add(disc);
  }
  const discBottom = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 16), matWhite);
  discBottom.scale.set(1.16, 0.85, 0.36);
  discBottom.position.set(0, -0.17, 0.455);
  headPivot.add(discBottom);

  // Soft rosy blush cheeks
  for (const side of [-1, 1] as const) {
    const blush = new THREE.Mesh(geoBlush, matBlush);
    blush.scale.set(1.3, 0.72, 0.25);
    blush.position.set(side * 0.37, -0.16, 0.565);
    headPivot.add(blush);
  }

  // ---- Eyes + Movable Pupils + Eyelids + Eyelashes + Happy Arcs ----
  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.23, 0.04, 0.535);

    const sclera = new THREE.Mesh(geoSclera, matWhite);
    sclera.scale.set(1, 1, 0.52);
    eyeGroup.add(sclera);

    // Movable pupil group for live gaze tracking
    const pupilGroup = new THREE.Group();
    pupilGroup.position.set(0, 0, 0.045);

    const irisRing = new THREE.Mesh(geoIrisRing, matIrisRing);
    irisRing.scale.set(1, 1, 0.45);
    pupilGroup.add(irisRing);

    const pupil = new THREE.Mesh(geoPupil, matIris);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.z = 0.018;
    pupilGroup.add(pupil);

    const shineBig = new THREE.Mesh(geoShineBig, matShine);
    shineBig.position.set(side * 0.04, 0.056, 0.068);
    pupilGroup.add(shineBig);

    const shineSmall = new THREE.Mesh(geoShineSmall, matShine);
    shineSmall.position.set(-side * 0.042, -0.04, 0.066);
    pupilGroup.add(shineSmall);

    eyeGroup.add(pupilGroup);

    // Eyelid (scales smoothly along Y for blinking)
    const lid = new THREE.Mesh(geoLid, matPurple);
    lid.scale.set(1.02, 0.1, 0.6);
    lid.position.set(0, 0.12, 0.032);
    eyeGroup.add(lid);

    // Cute outer upper eyelash accent matching official clay reference
    const lash = new THREE.Mesh(geoLash, matIris);
    lash.position.set(side * 0.145, 0.115, 0.09);
    lash.rotation.z = -side * 0.72;
    eyeGroup.add(lash);

    // Happy smiling arc eye (visible during Happy / Celebrate / Wink)
    const arc = new THREE.Mesh(geoHappyArc, matIris);
    arc.position.set(0, -0.02, 0.125);
    arc.visible = false;
    eyeGroup.add(arc);

    headPivot.add(eyeGroup);
    return { eyeGroup, pupilGroup, lid, lash, arc };
  };
  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);

  // Expressive eyebrows
  const browLeft = new THREE.Mesh(geoBrow, matPurpleDeep);
  browLeft.rotation.z = Math.PI / 2 - 0.12;
  browLeft.position.set(-0.23, 0.29, 0.565);
  const browRight = new THREE.Mesh(geoBrow, matPurpleDeep);
  browRight.rotation.z = Math.PI / 2 + 0.12;
  browRight.position.set(0.23, 0.29, 0.565);
  headPivot.add(browLeft, browRight);

  // ---- Round Purple Glasses ----
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.04, 0.635);
  for (const side of [-1, 1] as const) {
    const rim = new THREE.Mesh(geoRim, matGlassesFrame);
    rim.position.set(side * 0.245, 0, 0);
    glasses.add(rim);

    const lens = new THREE.Mesh(geoLens, matGlassLens);
    lens.position.set(side * 0.245, 0, 0.004);
    glasses.add(lens);

    const temple = new THREE.Mesh(geoTemple, matGlassesFrame);
    temple.position.set(side * 0.5, 0.01, -0.2);
    temple.rotation.y = side * 0.22;
    glasses.add(temple);
  }
  const bridge = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.02, 10, 16, Math.PI),
    matGlassesFrame,
  );
  bridge.position.set(0, 0.02, 0.002);
  glasses.add(bridge);
  headPivot.add(glasses);

  // ---- Articulated Two-Part Beak (lip-sync!) ----
  const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.21, 16), matBeak);
  beakUpper.rotation.x = Math.PI / 2 + 0.15;
  beakUpper.position.set(0, -0.068, 0.655);
  beakUpper.castShadow = true;
  headPivot.add(beakUpper);

  const beakLower = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.16, 16), matBeakDark);
  beakLower.rotation.x = Math.PI / 2 + 0.52;
  beakLower.position.set(0, -0.142, 0.625);
  headPivot.add(beakLower);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), matTongue);
  tongue.scale.set(1.0, 0.45, 0.85);
  tongue.position.set(0, 0.01, -0.02);
  beakLower.add(tongue);

  // ---- Graduation Cap & Swinging Gold Tassel ----
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.49, -0.02);
  capGroup.rotation.set(-0.08, 0.04, 0.06);

  const skullcap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.22, 32), matPurpleDeep);
  skullcap.castShadow = true;
  capGroup.add(skullcap);

  const boardShape = new THREE.Shape();
  const hs = 0.59;
  boardShape.moveTo(-hs, -hs);
  boardShape.lineTo(hs, -hs);
  boardShape.lineTo(hs, hs);
  boardShape.lineTo(-hs, hs);
  boardShape.closePath();
  const boardGeo = new THREE.ExtrudeGeometry(boardShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  boardGeo.center();
  const board = new THREE.Mesh(boardGeo, matPurple);
  board.rotation.x = Math.PI / 2;
  board.rotation.z = Math.PI / 4;
  board.position.y = 0.14;
  board.castShadow = true;
  capGroup.add(board);

  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), matGold);
  capButton.scale.set(1, 0.6, 1);
  capButton.position.y = 0.19;
  capGroup.add(capButton);

  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.19, 0),
    new THREE.Vector3(-0.34, 0.19, 0.12),
    new THREE.Vector3(-0.62, 0.15, 0.18),
  ]);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.02, 8, false), matGold);
  capGroup.add(cord);

  const tasselPivot = new THREE.Group();
  tasselPivot.position.set(-0.62, 0.15, 0.18);
  const tasselDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8), matGold);
  tasselDrop.position.y = -0.14;
  tasselPivot.add(tasselDrop);
  const tasselBall = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), matGold);
  tasselBall.position.y = -0.28;
  tasselPivot.add(tasselBall);
  const tasselBell = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 16), matGold);
  tasselBell.position.y = -0.4;
  tasselPivot.add(tasselBell);
  capGroup.add(tasselPivot);
  headPivot.add(capGroup);

  // ---- Context Props Matching the Official Reference Sheet ----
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
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 12), matGold);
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
  const starMesh = new THREE.Mesh(starGeo, matGold);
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
    matGold,
  );
  propTrophy.add(cup);
  for (const s of [-1, 1] as const) {
    const handle = new THREE.Mesh(geoTrophyHandle, matGold);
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
    const cushion = new THREE.Mesh(geoHpCushion, matPurpleLight);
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
    const ms = new THREE.Mesh(miniStarGeo, matGold);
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
    lashLeft: leftEye.lash,
    lashRight: rightEye.lash,
    happyArcLeft: leftEye.arc,
    happyArcRight: rightEye.arc,
    tasselPivot,
    tailGroup,
    satchelPivot,
    scarfTailPivot,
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
      scene.background = new THREE.Color(0xf4effd);
      scene.fog = new THREE.Fog(0xf4effd, 7.5, 16);

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
      camera.position.copy(_defaultCamPos);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      // Studio PBR environment reflections (gold tassel, trophy, glasses clearcoat)
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      pmremGenerator.dispose();

      // Balanced warm/cool 3-point lighting rig
      const hemi = new THREE.HemisphereLight(0xf6f0ff, 0xd9c2f0, 1.08);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff6e5, 2.05);
      keyLight.position.set(3.2, 5.4, 4.5);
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

      const rimLight = new THREE.DirectionalLight(0xc9b1ff, 0.95);
      rimLight.position.set(-3.4, 3.0, -3.5);
      scene.add(rimLight);

      // Soft pastel studio pedestal & radial contact shadow
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(6.5, 48),
        new THREE.MeshStandardMaterial({ color: 0xebe3fa, roughness: 0.96, metalness: 0.0 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const stageRing = new THREE.Mesh(
        new THREE.RingGeometry(1.12, 1.2, 48),
        new THREE.MeshBasicMaterial({
          color: 0xd3bdf5,
          transparent: true,
          opacity: 0.65,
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
      controls.minDistance = 3.2;
      controls.maxDistance = 7.5;
      controls.minPolarAngle = Math.PI * 0.22;
      controls.maxPolarAngle = Math.PI * 0.52;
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

      // Passive pointer gaze tracking (desktop hover only, zero allocations)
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

        // Auto-return transient emotion states smoothly to idle once finished (paused while talking)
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

        // Pointer look offset (gentle & subtle)
        const gazeX = pointerRef.current.active ? pointerRef.current.x : 0;
        const gazeY = pointerRef.current.active ? pointerRef.current.y : 0;

        // Base targets per state (all 16 states)
        let bodyY = 0.72 + Math.sin(t * 2.1) * 0.022;
        let bodyScaleY = 1 + Math.sin(t * 2.1) * 0.018;
        let bodyRotZ = Math.sin(t * 1.1) * 0.022;
        let headRotX = 0.02 - gazeY * 0.07;
        let headRotY = Math.sin(t * 0.85) * 0.055 + gazeX * 0.14;
        let headRotZ = Math.sin(t * 1.2) * 0.028;
        let wingLZ = 0.14 + Math.sin(t * 2.1) * 0.035;
        let wingLX = 0;
        let wingRZ = -0.14 - Math.sin(t * 2.1) * 0.035;
        let wingRX = 0;
        let footLY = 0.07;
        let footRY = 0.07;
        let footLRotX = 0;
        let footRRotX = 0;
        let browAngle = 0.12;
        let browY = 0.29;
        let useHappyEyes = false;
        let winkRight = false;
        let forceLid = blinkAmount * 0.94;
        let eyeScale = 1.0;
        let pupilOffsetX = gazeX * 0.028;
        let pupilOffsetY = gazeY * 0.022;

        // Context props
        rig.propBook.visible = active === "reading" || active === "writing";
        rig.propStar.visible = active === "happy" || active === "encouraging";
        rig.propTrophy.visible = active === "celebrate";
        rig.propHeadphones.visible = active === "listening";
        rig.sparkles.visible = active === "excited" || active === "celebrate";

        switch (active) {
          case "greeting":
            wingRZ = -1.65 + Math.sin(t * 9.5) * 0.35;
            headRotZ = -0.09;
            bodyY += Math.abs(Math.sin(t * 4.2)) * 0.04;
            footRY = 0.07 + Math.max(0, Math.sin(t * 4.2)) * 0.04;
            footRRotX = Math.max(0, Math.sin(t * 4.2)) * -0.16;
            break;
          case "happy":
            useHappyEyes = true;
            bodyY += Math.abs(Math.sin(t * 5.2)) * 0.075;
            wingLZ = 0.65 + Math.sin(t * 6.5) * 0.18;
            wingRZ = -0.65 - Math.sin(t * 6.5) * 0.18;
            footLY = 0.07 + Math.max(0, Math.sin(t * 5.2)) * 0.055;
            footRY = 0.07 + Math.max(0, -Math.sin(t * 5.2)) * 0.055;
            browY = 0.32;
            break;
          case "thinking":
            headRotZ = 0.16;
            headRotY = 0.16 + Math.sin(t * 1.2) * 0.08;
            wingRZ = -1.25;
            wingRX = -0.58;
            browAngle = -0.22;
            browY = 0.32;
            pupilOffsetX = 0.032;
            pupilOffsetY = 0.032;
            break;
          case "excited":
            bodyY += Math.abs(Math.sin(t * 8.5)) * 0.13;
            wingLZ = 1.35 + Math.sin(t * 11) * 0.25;
            wingRZ = -1.35 - Math.sin(t * 11) * 0.25;
            footLY = 0.07 + Math.abs(Math.sin(t * 8.5)) * 0.08;
            footRY = 0.07 + Math.abs(Math.sin(t * 8.5)) * 0.08;
            footLRotX = -0.15;
            footRRotX = -0.15;
            eyeScale = 1.12;
            browY = 0.34;
            winkRight = Math.sin(t * 2.5) > 0.72;
            break;
          case "surprised":
            eyeScale = 1.18;
            browY = 0.36;
            browAngle = 0.0;
            wingLZ = 0.9;
            wingRZ = -0.9;
            bodyScaleY = 1.06;
            bodyY += 0.03;
            footLRotX = 0.1;
            footRRotX = 0.1;
            break;
          case "encouraging":
            headRotZ = -0.08 + Math.sin(t * 2.5) * 0.05;
            winkRight = true;
            wingRZ = -0.95;
            wingRX = -0.35;
            browY = 0.31;
            footLY = 0.07 + Math.max(0, Math.sin(t * 3.0)) * 0.025;
            break;
          case "incorrect":
            headRotZ = -0.14;
            headRotY = Math.sin(t * 4.5) * 0.11;
            browAngle = -0.3;
            browY = 0.27;
            wingLZ = 0.06;
            wingRZ = -0.06;
            bodyScaleY = 0.96;
            pupilOffsetY = -0.015;
            break;
          case "hint":
            headRotZ = 0.12;
            wingLZ = 1.25 + Math.sin(t * 4.8) * 0.14;
            wingLX = -0.28;
            browY = 0.33;
            browAngle = 0.05;
            pupilOffsetX = -0.028;
            break;
          case "celebrate":
            useHappyEyes = true;
            bodyY += Math.abs(Math.sin(t * 6.8)) * 0.14;
            bodyRotZ = Math.sin(t * 3.4) * 0.08;
            wingLZ = 1.42;
            wingRZ = -1.6 + Math.sin(t * 10.5) * 0.3;
            footLY = 0.07 + Math.max(0, Math.sin(t * 6.8)) * 0.095;
            footRY = 0.07 + Math.max(0, -Math.sin(t * 6.8)) * 0.095;
            footLRotX = -0.22;
            footRRotX = -0.12;
            break;
          case "reading":
            headRotX = 0.26 + Math.sin(t * 1.4) * 0.04;
            headRotY = Math.sin(t * 1.8) * 0.12;
            wingLX = -0.62;
            wingRX = -0.62;
            wingLZ = 0.42;
            wingRZ = -0.42;
            pupilOffsetX = Math.sin(t * 2.2) * 0.024;
            pupilOffsetY = -0.028;
            break;
          case "listening":
            forceLid = 0.85;
            headRotZ = Math.sin(t * 2.2) * 0.1;
            headRotX = 0.05;
            wingLX = -0.38;
            wingRX = -0.38;
            wingLZ = 0.65;
            wingRZ = -0.65;
            footRRotX = Math.sin(t * 5.2) * 0.12;
            break;
          case "speaking":
            headRotX = Math.sin(t * 5.2) * 0.05;
            wingLZ = 0.42 + Math.sin(t * 4.8) * 0.14;
            wingRZ = -0.42 - Math.sin(t * 4.8) * 0.14;
            break;
          case "teaching":
            wingRZ = -1.38 + Math.sin(t * 3.6) * 0.18;
            wingRX = -0.35;
            headRotY = -0.08 + Math.sin(t * 1.6) * 0.08;
            browY = 0.32;
            break;
          case "writing":
            headRotX = 0.22;
            wingRX = -0.65;
            wingRZ = -0.5 + Math.sin(t * 6.0) * 0.16;
            wingLX = -0.45;
            wingLZ = 0.38;
            pupilOffsetY = -0.026;
            break;
          case "goodbye":
            wingLZ = 1.65 + Math.sin(t * 8.0) * 0.35;
            headRotZ = 0.1;
            bodyRotZ = Math.sin(t * 3.0) * 0.05;
            footLY = 0.07 + Math.max(0, Math.sin(t * 3.0)) * 0.035;
            break;
          case "idle":
          default:
            break;
        }

        // Smooth exponential damping across all joints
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
          Math.PI / 2 - browAngle,
          d,
          dt,
        );
        rig.browRight.rotation.z = THREE.MathUtils.damp(
          rig.browRight.rotation.z,
          Math.PI / 2 + browAngle,
          d,
          dt,
        );
        rig.browLeft.position.y = THREE.MathUtils.damp(rig.browLeft.position.y, browY, d, dt);
        rig.browRight.position.y = THREE.MathUtils.damp(rig.browRight.position.y, browY, d, dt);

        // Eyes, gaze pupils, eyelashes, happy arcs & wink
        rig.happyArcLeft.visible = useHappyEyes;
        rig.happyArcRight.visible = useHappyEyes || winkRight;
        rig.lashLeft.visible = !useHappyEyes;
        rig.lashRight.visible = !useHappyEyes && !winkRight;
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
          useHappyEyes ? 0.01 : Math.max(0.1, forceLid),
          18,
          dt,
        );
        rig.lidRight.scale.y = THREE.MathUtils.damp(
          rig.lidRight.scale.y,
          useHappyEyes || winkRight ? 0.01 : Math.max(0.1, forceLid),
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
              ? 0.2
              : 0.0;
        rig.beakLower.rotation.x = THREE.MathUtils.damp(
          rig.beakLower.rotation.x,
          Math.PI / 2 + 0.34 + beakOpen,
          20,
          dt,
        );
        rig.beakUpper.rotation.x = THREE.MathUtils.damp(
          rig.beakUpper.rotation.x,
          Math.PI / 2 + 0.14 - beakOpen * 0.22,
          20,
          dt,
        );

        // Secondary motion: tassel pendulum, tail wag, satchel & scarf flutter
        const tasselTargetZ =
          Math.sin(t * 2.8) * 0.14 + bodyRotZ * -1.4 - rig.headPivot.rotation.z * 0.65;
        rig.tasselPivot.rotation.z = THREE.MathUtils.damp(
          rig.tasselPivot.rotation.z,
          tasselTargetZ,
          7,
          dt,
        );
        rig.tasselPivot.rotation.x = THREE.MathUtils.damp(
          rig.tasselPivot.rotation.x,
          Math.sin(t * 2.2) * 0.06,
          7,
          dt,
        );
        rig.tailGroup.rotation.y = Math.sin(t * 2.4) * 0.12;
        rig.satchelPivot.rotation.z = THREE.MathUtils.damp(
          rig.satchelPivot.rotation.z,
          -0.08 - bodyRotZ * 1.15 + Math.sin(t * 2.6) * 0.04,
          7,
          dt,
        );
        rig.scarfTailPivot.rotation.z = THREE.MathUtils.damp(
          rig.scarfTailPivot.rotation.z,
          Math.sin(t * 3.1) * 0.08 - bodyRotZ * 0.85,
          7,
          dt,
        );

        // Floating props gentle spin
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

        // Ground contact shadow responds to vertical bounce
        const shadowScale = 1.0 - (bodyY - 0.72) * 0.75;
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
                if ("map" in m && m.map instanceof THREE.Texture && !disposedTex.has(m.map)) {
                  disposedTex.add(m.map);
                  m.map.dispose();
                }
                m.dispose();
              }
            }
          }
        });
        if (!disposedTex.has(shadowTex)) shadowTex.dispose();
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
            alt="الورقة المرجعية الرسمية لشخصية نور"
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
