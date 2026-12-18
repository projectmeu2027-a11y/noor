import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { getSpeechState, subscribeSpeechState } from "@/lib/audio";
import { getNoorStateSpec, type NoorState } from "@/lib/noor-states";
import { cn } from "@/lib/utils";

const NOOR_SHEET_REF = "/assets/aistudio/WhatsApp_Image_2026-12-05_at_9.02.50_PM_477d9ccf.jpeg";

export interface Noor3DCharacterProps {
  state: NoorState;
  speaking?: boolean | undefined;
  interactive?: boolean | undefined;
  heightClassName?: string | undefined;
  className?: string | undefined;
}

// Reusable scratch colors/vectors outside render loop
const _targetVec = new THREE.Vector3();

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
    // Open book icon in gold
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
  beakUpper: THREE.Mesh;
  beakLower: THREE.Mesh;
  lidLeft: THREE.Mesh;
  lidRight: THREE.Mesh;
  eyeLeftGroup: THREE.Group;
  eyeRightGroup: THREE.Group;
  browLeft: THREE.Mesh;
  browRight: THREE.Mesh;
  happyArcLeft: THREE.Mesh;
  happyArcRight: THREE.Mesh;
  tasselPivot: THREE.Group;
  tailGroup: THREE.Group;
  propBook: THREE.Group;
  propStar: THREE.Group;
  propTrophy: THREE.Group;
  propHeadphones: THREE.Group;
  sparkles: THREE.Group;
}

function buildNoorRig(renderer: THREE.WebGLRenderer): NoorRig {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Official Noor palette matching the attached reference sheets
  const matPurple = new THREE.MeshPhysicalMaterial({
    color: 0x8d5cc7,
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.48,
    sheenColor: new THREE.Color(0xe9d5ff),
    sheenRoughness: 0.65,
  });
  const matPurpleDeep = new THREE.MeshPhysicalMaterial({
    color: 0x6734a8,
    roughness: 0.72,
    metalness: 0.02,
    sheen: 0.42,
    sheenColor: new THREE.Color(0xd8b4fe),
  });
  const matPurpleLight = new THREE.MeshPhysicalMaterial({
    color: 0xa982da,
    roughness: 0.82,
    metalness: 0.0,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xf3e8ff),
  });
  const matWhite = new THREE.MeshPhysicalMaterial({
    color: 0xfbf8ff,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffffff),
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xf6c445,
    roughness: 0.24,
    metalness: 0.82,
  });
  const matBeak = new THREE.MeshStandardMaterial({
    color: 0xf7b92e,
    roughness: 0.42,
    metalness: 0.04,
  });
  const matBeakDark = new THREE.MeshStandardMaterial({
    color: 0xde9116,
    roughness: 0.48,
    metalness: 0.04,
  });
  const matGlassesFrame = new THREE.MeshStandardMaterial({
    color: 0x512385,
    roughness: 0.28,
    metalness: 0.18,
  });
  const matGlassLens = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.2,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const matIris = new THREE.MeshStandardMaterial({
    color: 0x261240,
    roughness: 0.08,
    metalness: 0.12,
  });
  const matIrisRing = new THREE.MeshStandardMaterial({
    color: 0x6f39ad,
    roughness: 0.15,
    metalness: 0.1,
  });
  const matShine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const matBlush = new THREE.MeshStandardMaterial({
    color: 0xf8a7c7,
    roughness: 0.9,
    transparent: true,
    opacity: 0.55,
  });
  const matTongue = new THREE.MeshStandardMaterial({
    color: 0xe86c8c,
    roughness: 0.6,
  });

  const satchelTex = createSatchelEmblemTexture();
  satchelTex.anisotropy = maxAniso;
  const matSatchelFront = new THREE.MeshStandardMaterial({
    map: satchelTex,
    roughness: 0.68,
    metalness: 0.05,
  });

  const root = new THREE.Group();

  // ---- Feet (grounded flush at y = 0) ----
  const feetGroup = new THREE.Group();
  const buildFoot = (side: -1 | 1) => {
    const foot = new THREE.Group();
    foot.position.set(side * 0.28, 0.07, 0.06);
    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.17, 6, 12), matBeak);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = -i * 0.32;
      toe.position.set(i * 0.09, 0, 0.11 - Math.abs(i) * 0.03);
      toe.castShadow = true;
      foot.add(toe);
    }
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.16, 12), matBeakDark);
    ankle.position.set(0, 0.08, -0.02);
    foot.add(ankle);
    return foot;
  };
  feetGroup.add(buildFoot(-1), buildFoot(1));
  root.add(feetGroup);

  // ---- Body Pivot (for breathing & hopping) ----
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.72;
  root.add(bodyPivot);

  // Plump owl torso (Lathe profile for soft pear shape)
  const torsoPoints = [
    new THREE.Vector2(0.0, -0.56),
    new THREE.Vector2(0.32, -0.54),
    new THREE.Vector2(0.56, -0.34),
    new THREE.Vector2(0.64, -0.04),
    new THREE.Vector2(0.58, 0.28),
    new THREE.Vector2(0.45, 0.48),
    new THREE.Vector2(0.0, 0.52),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPoints, 32), matPurple);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // White fluffy belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.51, 28, 22), matWhite);
  belly.scale.set(0.95, 1.0, 0.62);
  belly.position.set(0, -0.08, 0.33);
  belly.receiveShadow = true;
  bodyPivot.add(belly);

  // Scalloped belly feather tufts (3 rows)
  for (let row = 0; row < 3; row++) {
    const count = 4 - row;
    for (let i = 0; i < count; i++) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), matWhite);
      tuft.scale.set(1.0, 1.15, 0.5);
      const spread = (i - (count - 1) / 2) * 0.22;
      tuft.position.set(spread, 0.1 - row * 0.18, 0.58 - Math.abs(spread) * 0.18 - row * 0.04);
      bodyPivot.add(tuft);
    }
  }

  // Tail feathers at back
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.36, -0.52);
  for (let i = -1; i <= 1; i++) {
    const feather = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.28, 6, 12),
      i === 0 ? matPurpleDeep : matPurple,
    );
    feather.scale.set(1, 1, 0.45);
    feather.rotation.x = 0.52;
    feather.rotation.z = i * 0.32;
    feather.position.set(i * 0.15, -0.04, -0.06);
    feather.castShadow = true;
    tailGroup.add(feather);
  }
  bodyPivot.add(tailGroup);

  // Crossbody purple satchel with gold book emblem (from official sheet!)
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 0.42, 0.26),
    new THREE.Vector3(-0.08, 0.14, 0.58),
    new THREE.Vector3(0.28, -0.1, 0.54),
    new THREE.Vector3(0.56, -0.18, 0.24),
  ]);
  const strap = new THREE.Mesh(
    new THREE.TubeGeometry(strapCurve, 24, 0.038, 10, false),
    matPurpleDeep,
  );
  bodyPivot.add(strap);

  const satchel = new THREE.Group();
  satchel.position.set(0.32, -0.22, 0.5);
  satchel.rotation.set(0.08, 0.32, -0.08);
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.12), matPurpleDeep);
  bagBody.castShadow = true;
  satchel.add(bagBody);
  const bagFront = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.25), matSatchelFront);
  bagFront.position.z = 0.062;
  satchel.add(bagFront);
  bodyPivot.add(satchel);

  // Purple neck scarf collar + draped tail
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.115, 16, 36), matPurpleDeep);
  scarf.rotation.x = Math.PI / 2 + 0.08;
  scarf.position.set(0, 0.42, 0.05);
  scarf.castShadow = true;
  bodyPivot.add(scarf);

  const scarfKnot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), matPurple);
  scarfKnot.scale.set(1.2, 0.85, 0.85);
  scarfKnot.position.set(-0.22, 0.35, 0.43);
  bodyPivot.add(scarfKnot);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.32, 0.06), matPurpleDeep);
  scarfTail.rotation.set(-0.25, 0.2, 0.28);
  scarfTail.position.set(-0.3, 0.2, 0.48);
  bodyPivot.add(scarfTail);

  // ---- Wings (layered purple + white tips) ----
  const buildWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.56, 0.22, 0.0);

    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), matPurple);
    outer.scale.set(0.55, 1.45, 0.92);
    outer.position.set(side * 0.16, -0.26, 0.0);
    outer.rotation.z = side * 0.28;
    outer.castShadow = true;
    pivot.add(outer);

    for (let i = 0; i < 3; i++) {
      const tip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.075, 0.22, 6, 10),
        i === 1 ? matWhite : matPurpleLight,
      );
      tip.scale.set(0.75, 1.0, 0.65);
      tip.position.set(side * (0.18 + i * 0.045), -0.5 + i * 0.08, -0.04 + i * 0.06);
      tip.rotation.z = side * (0.4 + i * 0.12);
      tip.castShadow = true;
      pivot.add(tip);
    }

    // Extra crisp white inner layer
    const whiteLayer = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), matWhite);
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
  headPivot.position.set(0, 0.92, 0.04);
  bodyPivot.add(headPivot);

  // Main rounded head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 26), matPurple);
  head.scale.set(1.08, 0.95, 0.96);
  head.castShadow = true;
  head.receiveShadow = true;
  headPivot.add(head);

  // Fluffy cheek tufts on left/right
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 3; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), matPurpleLight);
      tuft.rotation.z = -side * (1.28 + i * 0.16);
      tuft.position.set(side * 0.62, 0.08 - i * 0.12, -0.04);
      headPivot.add(tuft);
    }
  }

  // Heart-shaped white facial disc (two overlapping ovals)
  for (const side of [-1, 1] as const) {
    const disc = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 20), matWhite);
    disc.scale.set(1.0, 0.98, 0.42);
    disc.position.set(side * 0.2, 0.01, 0.44);
    headPivot.add(disc);
  }
  const discBottom = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), matWhite);
  discBottom.scale.set(1.15, 0.85, 0.36);
  discBottom.position.set(0, -0.17, 0.45);
  headPivot.add(discBottom);

  // Soft rosy blush cheeks
  for (const side of [-1, 1] as const) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), matBlush);
    blush.scale.set(1.3, 0.72, 0.25);
    blush.position.set(side * 0.36, -0.16, 0.56);
    headPivot.add(blush);
  }

  // ---- Eyes + Eyelids + Happy Arcs ----
  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.23, 0.04, 0.53);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.185, 22, 18), matWhite);
    sclera.scale.set(1, 1, 0.52);
    eyeGroup.add(sclera);

    const irisRing = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 16), matIrisRing);
    irisRing.scale.set(1, 1, 0.45);
    irisRing.position.z = 0.045;
    eyeGroup.add(irisRing);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 16), matIris);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.z = 0.062;
    eyeGroup.add(pupil);

    // Big sparkling catchlights (give Pixar-style warmth!)
    const shineBig = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), matShine);
    shineBig.position.set(side * 0.038, 0.055, 0.11);
    eyeGroup.add(shineBig);
    const shineSmall = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), matShine);
    shineSmall.position.set(-side * 0.042, -0.04, 0.108);
    eyeGroup.add(shineSmall);

    // Eyelid (scales smoothly along Y to blink)
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      matPurple,
    );
    lid.scale.set(1.02, 0.12, 0.6);
    lid.position.set(0, 0.12, 0.03);
    eyeGroup.add(lid);

    // Happy smiling arc eye (visible during Happy / Celebrate)
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.026, 10, 20, Math.PI), matIris);
    arc.position.set(0, -0.02, 0.12);
    arc.visible = false;
    eyeGroup.add(arc);

    headPivot.add(eyeGroup);
    return { eyeGroup, lid, arc };
  };
  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);

  // Expressive eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.028, 0.16, 6, 10);
  const browLeft = new THREE.Mesh(browGeo, matPurpleDeep);
  browLeft.rotation.z = Math.PI / 2 - 0.12;
  browLeft.position.set(-0.23, 0.28, 0.56);
  const browRight = new THREE.Mesh(browGeo, matPurpleDeep);
  browRight.rotation.z = Math.PI / 2 + 0.12;
  browRight.position.set(0.23, 0.28, 0.56);
  headPivot.add(browLeft, browRight);

  // ---- Round Purple Glasses ----
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.04, 0.62);
  for (const side of [-1, 1] as const) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 14, 36), matGlassesFrame);
    rim.position.set(side * 0.245, 0, 0);
    glasses.add(rim);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.228, 32), matGlassLens);
    lens.position.set(side * 0.245, 0, 0.004);
    glasses.add(lens);

    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.42), matGlassesFrame);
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
  beakUpper.position.set(0, -0.065, 0.65);
  beakUpper.castShadow = true;
  headPivot.add(beakUpper);

  const beakLower = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.16, 16), matBeakDark);
  beakLower.rotation.x = Math.PI / 2 + 0.52;
  beakLower.position.set(0, -0.14, 0.62);
  headPivot.add(beakLower);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), matTongue);
  tongue.scale.set(1.0, 0.45, 0.85);
  tongue.position.set(0, 0.01, -0.02);
  beakLower.add(tongue);

  // ---- Graduation Cap & Swinging Gold Tassel ----
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.48, -0.02);
  capGroup.rotation.set(-0.08, 0.04, 0.06);

  const skullcap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.22, 32), matPurpleDeep);
  skullcap.castShadow = true;
  capGroup.add(skullcap);

  const boardShape = new THREE.Shape();
  const hs = 0.58;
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

  // Gold cord running to edge + dangling tassel pivot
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
  // 1) Open purple book («أ ب ت») for Reading / Writing
  const propBook = new THREE.Group();
  propBook.position.set(0, -0.05, 0.72);
  propBook.rotation.x = -0.48;
  const bookTexLeft = createBookCoverTexture("أ ب");
  const bookTexRight = createBookCoverTexture("ت ث");
  bookTexLeft.anisotropy = maxAniso;
  bookTexRight.anisotropy = maxAniso;
  const matBookL = new THREE.MeshStandardMaterial({ map: bookTexLeft, roughness: 0.65 });
  const matBookR = new THREE.MeshStandardMaterial({ map: bookTexRight, roughness: 0.65 });
  const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.05), matBookL);
  coverL.position.set(-0.24, 0, 0);
  coverL.rotation.y = 0.28;
  const coverR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.05), matBookR);
  coverR.position.set(0.24, 0, 0);
  coverR.rotation.y = -0.28;
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 12), matGold);
  propBook.add(coverL, coverR, spine);
  propBook.visible = false;
  bodyPivot.add(propBook);

  // 2) Shining Gold Star for Happy / Encouraging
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

  // 3) Gold Trophy Cup for Celebrate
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
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 16, Math.PI), matGold);
    handle.rotation.z = s === 1 ? -Math.PI / 2 : Math.PI / 2;
    handle.position.set(s * 0.2, 0.39, 0);
    propTrophy.add(handle);
  }
  propTrophy.visible = false;
  bodyPivot.add(propTrophy);

  // 4) Purple Headphones for Listening
  const propHeadphones = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 12, 32, Math.PI), matPurpleDeep);
  band.position.set(0, 0.05, -0.02);
  propHeadphones.add(band);
  for (const s of [-1, 1] as const) {
    const cupOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20),
      matPurpleDeep,
    );
    cupOuter.rotation.z = Math.PI / 2;
    cupOuter.position.set(s * 0.67, 0.02, 0);
    const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 10, 20), matPurpleLight);
    cushion.rotation.y = Math.PI / 2;
    cushion.position.set(s * 0.6, 0.02, 0);
    propHeadphones.add(cupOuter, cushion);
  }
  propHeadphones.visible = false;
  headPivot.add(propHeadphones);

  // 5) Floating gold sparkles for Excited / Celebrate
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
    beakUpper,
    beakLower,
    lidLeft: leftEye.lid,
    lidRight: rightEye.lid,
    eyeLeftGroup: leftEye.eyeGroup,
    eyeRightGroup: rightEye.eyeGroup,
    browLeft,
    browRight,
    happyArcLeft: leftEye.arc,
    happyArcRight: rightEye.arc,
    tasselPivot,
    tailGroup,
    propBook,
    propStar,
    propTrophy,
    propHeadphones,
    sparkles,
  };
}

export function Noor3DCharacter({
  state,
  speaking,
  interactive = true,
  heightClassName = "h-[24rem] sm:h-[28rem]",
  className,
}: Noor3DCharacterProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<NoorState>(state);
  const speakingRef = useRef<boolean>(Boolean(speaking));
  const [webglReady, setWebglReady] = useState(true);
  const [globalSpeaking, setGlobalSpeaking] = useState(false);

  stateRef.current = state;
  speakingRef.current = Boolean(speaking) || globalSpeaking;

  useEffect(() => {
    setGlobalSpeaking(getSpeechState().speaking);
    return subscribeSpeechState((s) => setGlobalSpeaking(s.speaking));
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
    camera.position.set(0, 1.48, 5.15);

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

    // Mandatory studio environment map for metallic gold & glass lenses
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Warm/cool 3-point studio lighting rig
    const hemi = new THREE.HemisphereLight(0xf3edff, 0xd9c2f0, 1.05);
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

    // Soft pastel circular stage & radial contact shadow
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 48),
      new THREE.MeshStandardMaterial({ color: 0xebe3fa, roughness: 0.96, metalness: 0.0 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.1),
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
    controls.target.set(0, 1.18, 0);
    controls.minDistance = 3.2;
    controls.maxDistance = 7.5;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.update();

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

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync =
        typeof gl.fenceSync === "function" ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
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
      const active = stateRef.current;
      const isTalking = speakingRef.current || active === "speaking";

      // Natural periodic blinking
      if (t >= nextBlinkAt) {
        blinkAmount = 1;
        nextBlinkAt = t + 2.6 + Math.random() * 2.4;
      }
      blinkAmount = THREE.MathUtils.damp(blinkAmount, 0, 14, dt);

      // Base targets per state (16 states!)
      let bodyY = 0.72 + Math.sin(t * 2.1) * 0.022;
      let bodyScaleY = 1 + Math.sin(t * 2.1) * 0.018;
      let bodyRotZ = Math.sin(t * 1.1) * 0.025;
      let headRotX = 0.02;
      let headRotY = Math.sin(t * 0.85) * 0.06;
      let headRotZ = Math.sin(t * 1.2) * 0.03;
      let wingLZ = 0.14 + Math.sin(t * 2.1) * 0.035;
      let wingLX = 0;
      let wingRZ = -0.14 - Math.sin(t * 2.1) * 0.035;
      let wingRX = 0;
      let browAngle = 0.12;
      let browY = 0.28;
      let useHappyEyes = false;
      let winkRight = false;
      let forceLid = blinkAmount * 0.92;
      let eyeScale = 1.0;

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
          break;
        case "happy":
          useHappyEyes = true;
          bodyY += Math.abs(Math.sin(t * 5.2)) * 0.075;
          wingLZ = 0.65 + Math.sin(t * 6.5) * 0.18;
          wingRZ = -0.65 - Math.sin(t * 6.5) * 0.18;
          browY = 0.31;
          break;
        case "thinking":
          headRotZ = 0.16;
          headRotY = 0.16 + Math.sin(t * 1.2) * 0.08;
          wingRZ = -1.25;
          wingRX = -0.58;
          browAngle = -0.22;
          browY = 0.31;
          break;
        case "excited":
          bodyY += Math.abs(Math.sin(t * 8.5)) * 0.13;
          wingLZ = 1.35 + Math.sin(t * 11) * 0.25;
          wingRZ = -1.35 - Math.sin(t * 11) * 0.25;
          eyeScale = 1.12;
          browY = 0.33;
          winkRight = Math.sin(t * 2.5) > 0.72;
          break;
        case "surprised":
          eyeScale = 1.18;
          browY = 0.35;
          browAngle = 0.0;
          wingLZ = 0.9;
          wingRZ = -0.9;
          bodyScaleY = 1.06;
          break;
        case "encouraging":
          headRotZ = -0.08 + Math.sin(t * 2.5) * 0.05;
          winkRight = true;
          wingRZ = -0.95;
          wingRX = -0.35;
          browY = 0.3;
          break;
        case "incorrect":
          headRotZ = -0.14;
          headRotY = Math.sin(t * 4.5) * 0.11;
          browAngle = -0.3;
          browY = 0.27;
          wingLZ = 0.06;
          wingRZ = -0.06;
          bodyScaleY = 0.96;
          break;
        case "hint":
          headRotZ = 0.12;
          wingLZ = 1.25 + Math.sin(t * 4.8) * 0.14;
          wingLX = -0.28;
          browY = 0.32;
          browAngle = 0.05;
          break;
        case "celebrate":
          useHappyEyes = true;
          bodyY += Math.abs(Math.sin(t * 6.8)) * 0.14;
          bodyRotZ = Math.sin(t * 3.4) * 0.08;
          // Hold trophy with left wing while right wing waves/cheers!
          wingLZ = 1.42;
          wingRZ = -1.6 + Math.sin(t * 10.5) * 0.3;
          break;
        case "reading":
          headRotX = 0.26 + Math.sin(t * 1.4) * 0.04;
          headRotY = Math.sin(t * 1.8) * 0.12;
          wingLX = -0.62;
          wingRX = -0.62;
          wingLZ = 0.42;
          wingRZ = -0.42;
          break;
        case "listening":
          forceLid = 0.85;
          headRotZ = Math.sin(t * 2.2) * 0.1;
          headRotX = 0.05;
          wingLX = -0.38;
          wingRX = -0.38;
          wingLZ = 0.65;
          wingRZ = -0.65;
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
          browY = 0.31;
          break;
        case "writing":
          headRotX = 0.22;
          wingRX = -0.65;
          wingRZ = -0.5 + Math.sin(t * 6.0) * 0.16;
          wingLX = -0.45;
          wingLZ = 0.38;
          break;
        case "goodbye":
          wingLZ = 1.65 + Math.sin(t * 8.0) * 0.35;
          headRotZ = 0.1;
          bodyRotZ = Math.sin(t * 3.0) * 0.05;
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

      // Eyes / happy arcs / wink
      rig.happyArcLeft.visible = useHappyEyes;
      rig.happyArcRight.visible = useHappyEyes || winkRight;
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

      // Beak lip-sync synchronized to live speech state
      const beakOpen = isTalking
        ? 0.25 + Math.abs(Math.sin(t * 16)) * 0.45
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

      // Secondary tassel sway & tail wag
      rig.tasselPivot.rotation.z = Math.sin(t * 2.8) * 0.14 + bodyRotZ * -1.4;
      rig.tailGroup.rotation.y = Math.sin(t * 2.4) * 0.12;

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
      // Gentle ground shadow breathing sync
      const shadowScale = 1.0 - (bodyY - 0.72) * 0.7;
      _targetVec.set(shadowScale, shadowScale, shadowScale);
      contactShadow.scale.lerp(_targetVec, 0.2);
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

    window.addEventListener("resize", handleResize);
    tick();

    return () => {
      disposed = true;
      window.removeEventListener("resize", handleResize);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
            m.dispose();
          }
        }
      });
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [interactive]);

  const spec = getNoorStateSpec(state);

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
}
