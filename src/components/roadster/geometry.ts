/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { RoadsterTextureSet } from './textures';

export interface RoadsterModelRefs {
  root: THREE.Group;
  bodyMaterials: THREE.MeshPhysicalMaterial[];
  roofGroup: THREE.Group;
  headlightsMat: THREE.MeshStandardMaterial;
  rearPlateGroup: THREE.Group;
  thrusterPlumesGroup: THREE.Group;
  thrusterGlowLight: THREE.PointLight;
  disposables: Array<{ dispose: () => void }>;
}

// Calibrated 1:1 to all 9 orthographic & perspective CAD renders (L = 4.64m, H = 1.295m, W = 2.20m)
const FRONT_AXLE_Z = 1.45;
const REAR_AXLE_Z = -1.62;
const FRONT_TIRE_R = 0.378;
const REAR_TIRE_R = 0.388;
const FRONT_ARCH_R = 0.402;
const REAR_ARCH_R = 0.412;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function gaussian(x: number, center: number, width: number): number {
  const d = (x - center) / width;
  return Math.exp(-d * d);
}

/**
 * Generates a high-density watertight parametric lofted BufferGeometry.
 * UVs:
 * - u in [0, 1] wraps cross-section (0 = top center, 0.25 = right -X, 0.5 = bottom, 0.75 = left +X, 1.0 = top)
 * - v in [0, 1] maps longitudinally from zMin (0) to zMax (1)
 */
function createLoftedGeometry(
  zSamples: number[],
  uSegments: number,
  samplePoint: (z: number, theta: number, out: THREE.Vector3) => void
): THREE.BufferGeometry {
  const nz = zSamples.length;
  const stride = uSegments + 1;
  const vertCount = nz * stride;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const p = new THREE.Vector3();

  const zMin = zSamples[0];
  const zMax = zSamples[nz - 1];
  const zSpan = zMax - zMin || 1;

  for (let i = 0; i < nz; i++) {
    const z = zSamples[i];
    const vCoord = (z - zMin) / zSpan;
    for (let j = 0; j <= uSegments; j++) {
      const uFrac = j / uSegments;
      const theta = uFrac * Math.PI * 2;
      samplePoint(z, theta, p);

      const idx = i * stride + j;
      positions[idx * 3] = p.x;
      positions[idx * 3 + 1] = p.y;
      positions[idx * 3 + 2] = p.z;
      uvs[idx * 2] = uFrac;
      uvs[idx * 2 + 1] = vCoord;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < nz - 1; i++) {
    for (let j = 0; j < uSegments; j++) {
      const a = i * stride + j;
      const b = i * stride + (j + 1);
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + (j + 1);

      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an open smooth curved surface patch across tFrac in [-1, 1].
 */
function createSurfacePatch(
  zSamples: number[],
  tSegments: number,
  samplePoint: (z: number, tFrac: number, out: THREE.Vector3) => void
): THREE.BufferGeometry {
  const nz = zSamples.length;
  const stride = tSegments + 1;
  const vertCount = nz * stride;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const p = new THREE.Vector3();

  const zMin = zSamples[0];
  const zMax = zSamples[nz - 1];
  const zSpan = zMax - zMin || 1;

  for (let i = 0; i < nz; i++) {
    const z = zSamples[i];
    const vCoord = (z - zMin) / zSpan;
    for (let j = 0; j <= tSegments; j++) {
      const uFrac = j / tSegments;
      const tFrac = uFrac * 2 - 1; // -1 (right -X) to +1 (left +X)
      samplePoint(z, tFrac, p);

      const idx = i * stride + j;
      positions[idx * 3] = p.x;
      positions[idx * 3 + 1] = p.y;
      positions[idx * 3 + 2] = p.z;
      uvs[idx * 2] = uFrac;
      uvs[idx * 2 + 1] = vCoord;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < nz - 1; i++) {
    for (let j = 0; j < tSegments; j++) {
      const a = i * stride + j;
      const b = i * stride + (j + 1);
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + (j + 1);

      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildRoadsterModel(
  colorHex: string,
  wheelType: 'turbine' | 'arachnid',
  roofOpen: boolean,
  isSoftwareGl: boolean,
  textures: RoadsterTextureSet
): RoadsterModelRefs {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const car = new THREE.Group();
  const bodyMaterials: THREE.MeshPhysicalMaterial[] = [];

  // ---------------------------------------------------------------------------
  // PBR AUTOMOTIVE MATERIALS
  // ---------------------------------------------------------------------------
  const mainPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      map: textures.bodyAoMap,
      bumpMap: textures.bodyBumpMap,
      bumpScale: 0.0055,
      metalness: 0.62,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      reflectivity: 0.98,
      envMapIntensity: 1.55,
    })
  );
  bodyMaterials.push(mainPaintMat);

  const smoothPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      metalness: 0.62,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      reflectivity: 0.98,
      envMapIntensity: 1.55,
    })
  );
  bodyMaterials.push(smoothPaintMat);

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x14171d,
      map: textures.carbonMap,
      bumpMap: textures.carbonBump,
      bumpScale: 0.005,
      roughness: 0.34,
      metalness: 0.42,
      envMapIntensity: 1.2,
    })
  );

  const glossBlackMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x06070a,
      roughness: 0.07,
      metalness: 0.28,
      clearcoat: 0.95,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.4,
    })
  );

  const satinTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d0f14,
      roughness: 0.62,
      metalness: 0.16,
    })
  );

  const topGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x101622,
      metalness: 0.08,
      roughness: 0.025,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.56 : 0.88,
      ior: 1.52,
      thickness: 0.1,
      reflectivity: 0.98,
      envMapIntensity: 1.65,
      side: THREE.DoubleSide,
    })
  );

  const sideGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x181f2a,
      metalness: 0.12,
      roughness: 0.03,
      transparent: true,
      opacity: 0.64,
      clearcoat: 1.0,
      envMapIntensity: 1.55,
      side: THREE.DoubleSide,
    })
  );

  // ---------------------------------------------------------------------------
  // 1. HIGH-DENSITY SCULPTED BODY HULL MATCHING ALL 9 REFERENCE VIEWS (L=4.64m)
  // ---------------------------------------------------------------------------
  const zStations: number[] = [];
  const pushRange = (start: number, end: number, count: number, includeEnd = false) => {
    for (let i = 0; i < count; i++) {
      zStations.push(start + ((end - start) * i) / count);
    }
    if (includeEnd) zStations.push(end);
  };

  pushRange(-2.32, -2.18, 16);
  pushRange(-2.18, -1.78, 18);
  pushRange(-1.78, -0.82, 30);
  pushRange(-0.82, 0.92, 26);
  pushRange(0.92, 1.62, 20);
  pushRange(1.62, 2.24, 42);
  pushRange(2.24, 2.32, 12, true);

  const evaluateHullPoint = (
    z: number,
    theta: number,
    out: THREE.Vector3,
    skipHeadRecess = false
  ) => {
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const uLat = -sinT; // -1 = right (-X), +1 = left (+X)
    const absU = Math.abs(uLat);

    // 1) Wide Hypercar Planform Width halfW(z) matching Top View (5)
    let halfW = 1.015;
    halfW += 0.072 * gaussian(z, FRONT_AXLE_Z + 0.06, 0.52); // Muscular front fenders ~1.087m
    halfW -= 0.032 * gaussian(z, -0.10, 0.58);               // Coke-bottle door waist ~0.983m
    halfW += 0.066 * gaussian(z, REAR_AXLE_Z + 0.14, 0.50);  // Muscular rear haunches ~1.081m

    // Rounded-square nose (starts gently at z=1.96 so outer fender corners stay full width above headlights!) & rear transom
    if (z > 1.96) {
      const tNose = smoothstep(1.96, 2.32, z);
      halfW *= Math.sqrt(Math.max(0.001, 1 - Math.pow(tNose, 3.4) * 0.996));
    } else if (z < -1.94) {
      const tTail = smoothstep(-1.94, -2.32, z);
      halfW *= Math.sqrt(Math.max(0.001, 1 - Math.pow(tTail, 4.6) * 0.996));
    }

    // 2) Exact Body Deck Height Y_top(z, u) calibrated directly to Side View (2, 4) & Front View (1)
    let yCenter = 0.885;
    if (z >= 0.85) {
      const tHood = smoothstep(0.85, 2.32, z);
      yCenter = 0.885 - 0.435 * Math.pow(tHood, 1.88);
    } else {
      const tDeck = smoothstep(0.85, -2.30, z);
      yCenter = 0.885 + 0.088 * Math.sin(tDeck * Math.PI * 0.70);
      if (z < -2.10) {
        yCenter += 0.015 * smoothstep(-2.10, -2.28, z);
      }
    }

    // Smooth Muscular Fender Crowns & Gentle Center Hood Bowl (1, 5, 6, 7 — clean taut surfacing, zero bumpy creases)
    const frontFenderMask = smoothstep(0.55, 1.15, z) * (1 - smoothstep(2.05, 2.31, z));
    const rearHaunchMask = smoothstep(-0.28, -1.10, z) * (1 - smoothstep(-2.14, -2.31, z));
    const fenderCrown = gaussian(absU, 0.76, 0.25);
    const hoodValley = Math.exp(-Math.pow(absU / 0.38, 2));

    let yTop = yCenter;
    yTop += frontFenderMask * (0.095 * fenderCrown - 0.014 * hoodValley);
    yTop += rearHaunchMask * (0.064 * fenderCrown);

    // Subtle C-pillar rear shoulder intake accent groove (5, 8, 9)
    const intakeZMask = smoothstep(-1.12, -1.40, z) * (1 - smoothstep(-1.58, -1.78, z));
    const intakeUMask = gaussian(absU, 0.76, 0.075);
    yTop -= 0.018 * intakeZMask * intakeUMask * smoothstep(0.25, 0.75, cosT);

    // Crisp outer shoulder bevel only at extreme outer rim
    yTop -= 0.022 * Math.pow(absU, 5.0);

    // 3) Razor-Clean Upward-Sweeping Wedge Headlight Pockets (aligned strictly to 1, 6, 7)
    let headPocket = 0;
    if (!skipHeadRecess && z > 1.56 && z < 2.22 && absU > 0.44 && absU < 0.97 && cosT > 0.04) {
      const sHead = THREE.MathUtils.clamp((absU - 0.48) / (0.94 - 0.48), 0, 1);
      const zHeadCenter = THREE.MathUtils.lerp(2.12, 1.68, sHead);
      const wedgeProfile = Math.sin(Math.pow(sHead, 0.76) * Math.PI * 0.93);
      const zHeadHalf = 0.012 + 0.088 * wedgeProfile;
      const zDist = Math.abs(z - zHeadCenter) / zHeadHalf;
      const uEdgeMask = smoothstep(0.44, 0.49, absU) * (1 - smoothstep(0.92, 0.965, absU));
      const zEdgeMask = 1 - smoothstep(0.74, 1.05, zDist);
      headPocket = uEdgeMask * zEdgeMask * smoothstep(0.06, 0.32, cosT);
      yTop -= 0.056 * headPocket;
    }

    // 4) Low Supercar Underbody Clearance Y_bot(z) matching Side View (2, 4)
    let yBot = 0.155;
    if (z > 2.12) {
      yBot += 0.085 * Math.pow(smoothstep(2.12, 2.32, z), 1.5);
    }
    if (z < -1.98) {
      yBot += 0.150 * Math.pow(smoothstep(-1.98, -2.32, z), 1.4);
    }

    // Large Tight Semicircular Wheel-Arch Cutouts (matching 2, 4)
    const sideArchMask = smoothstep(0.62, 0.80, absU);
    if (sideArchMask > 0.001) {
      const dzF = z - FRONT_AXLE_Z;
      if (Math.abs(dzF) < FRONT_ARCH_R) {
        const archHF = (FRONT_TIRE_R - 0.004) + Math.sqrt(Math.max(0, FRONT_ARCH_R * FRONT_ARCH_R - dzF * dzF));
        yBot = Math.max(yBot, THREE.MathUtils.lerp(yBot, archHF, sideArchMask));
      }

      const dzR = z - REAR_AXLE_Z;
      if (Math.abs(dzR) < REAR_ARCH_R) {
        const archHR = (REAR_TIRE_R - 0.004) + Math.sqrt(Math.max(0, REAR_ARCH_R * REAR_ARCH_R - dzR * dzR));
        yBot = Math.max(yBot, THREE.MathUtils.lerp(yBot, archHR, sideArchMask));
      }
    }

    if (yTop < yBot + 0.025) yTop = yBot + 0.025;

    // 5) Wide-Shouldered Vertical Superellipse Cross-Section (keeps front corners tall & crisp, zero oval pinch!)
    const yMid = 0.5 * (yTop + yBot);
    const ry = 0.5 * (yTop - yBot);

    let x = uLat * halfW;
    const frontShoulderExp = THREE.MathUtils.lerp(0.54, 0.26, smoothstep(0.70, 1.85, z));
    let y = yMid + ry * (cosT >= 0 ? Math.pow(cosT, frontShoulderExp) : -Math.pow(-cosT, 0.36));
    let zOut = z;

    const sideTuckMask = 1 - smoothstep(1.20, 1.85, z);
    if (cosT > 0.10) {
      x *= 1 - (0.014 + 0.048 * sideTuckMask) * Math.pow(cosT, 1.6);
    } else if (cosT < -0.24) {
      x *= 1 - 0.052 * Math.pow(-cosT, 1.8);
    }

    // Sharp Recessed Side Fender Vent & Sweeping Door Channel (2, 4, 6, 7, 8)
    const fenderVentMask =
      smoothstep(1.08, 0.96, z) * smoothstep(0.70, 0.88, z) * smoothstep(0.84, 0.96, absU);
    if (fenderVentMask > 0.001 && y > 0.58 && y < 0.74) {
      const ventCrease = gaussian(y, 0.66, 0.048);
      x -= Math.sign(x) * 0.044 * fenderVentMask * ventCrease;
    }

    const doorRegion =
      smoothstep(0.98, 0.66, z) * smoothstep(-1.18, -0.58, z) * smoothstep(0.72, 0.94, absU);
    if (doorRegion > 0.001 && y > 0.24 && y < 0.76) {
      const channelY = THREE.MathUtils.lerp(0.60, 0.44, smoothstep(-1.10, 0.85, z));
      const verticalCrease = gaussian(y, channelY, 0.145);
      x -= Math.sign(x) * 0.068 * doorRegion * verticalCrease;
    }

    // Taut Front Bumper Outer Cheek Air-Curtain Crease below Headlights (1, 6, 7)
    if (z > 1.92 && z < 2.27 && absU > 0.52 && absU < 0.88 && y > 0.20 && y < 0.54) {
      const cheekTargetU = THREE.MathUtils.lerp(0.62, 0.78, smoothstep(0.22, 0.50, y));
      const cheekCrease = gaussian(absU, cheekTargetU, 0.058) * smoothstep(1.92, 2.12, z);
      zOut -= 0.028 * cheekCrease;
    }

    // Curved nose & rear transom planform sweep (5)
    if (z > 1.92) {
      zOut += 0.055 * smoothstep(1.92, 2.32, z) * (1 - 0.75 * absU * absU);
    } else if (z < -1.96) {
      zOut -= 0.062 * smoothstep(-1.96, -2.32, z) * (1 - absU * absU);
    }

    // Subtle Crisp Nose Lip Crease + Recessed Front Lower Grille Mouth (1, 6, 7)
    if (z > 2.14 && y < 0.455 && absU < 0.64) {
      const lowerApronFade = smoothstep(0.455, 0.34, y) * (1 - smoothstep(0.46, 0.64, absU));
      zOut -= 0.026 * smoothstep(2.14, 2.30, z) * lowerApronFade;
    }
    if (z > 2.15 && y < 0.285 && absU < 0.56) {
      zOut -= 0.048 * smoothstep(2.15, 2.30, z) * (1 - smoothstep(0.44, 0.56, absU));
    }

    // Carved Rear Trapezoidal License Alcove (3, 8, 9)
    if (z < -2.16 && y > 0.52 && y < 0.75 && absU < 0.42) {
      const trapLimit = THREE.MathUtils.lerp(0.40, 0.30, smoothstep(0.52, 0.74, y));
      const plateMaskU = 1 - smoothstep(trapLimit - 0.09, trapLimit, absU);
      const plateMaskY = smoothstep(0.52, 0.56, y) * (1 - smoothstep(0.71, 0.75, y));
      zOut += 0.058 * plateMaskU * plateMaskY * smoothstep(-2.16, -2.31, z);
    }

    // Carved Rear Taillight Corner Recess Pockets (3, 8, 9)
    if (z < -2.10 && y > 0.80 && y < 0.92 && absU > 0.46 && absU < 0.92) {
      const tailMaskU = smoothstep(0.46, 0.54, absU) * (1 - smoothstep(0.84, 0.92, absU));
      const tailMaskY = smoothstep(0.80, 0.83, y) * (1 - smoothstep(0.89, 0.92, y));
      zOut += 0.040 * tailMaskU * tailMaskY * smoothstep(-2.10, -2.28, z);
    }

    // Push headlight cavity cleanly back in Z so hood & fender brow overhang optics
    if (headPocket > 0.001) {
      zOut -= 0.046 * headPocket;
    }

    out.set(x, y, zOut);
  };

  const bodyGeo = trackGeo(
    createLoftedGeometry(zStations, 108, (z, theta, out) => evaluateHullPoint(z, theta, out))
  );
  const mainHull = new THREE.Mesh(bodyGeo, mainPaintMat);
  mainHull.castShadow = !isSoftwareGl;
  mainHull.receiveShadow = !isSoftwareGl;
  car.add(mainHull);

  // ---------------------------------------------------------------------------
  // 2. PRECISION WHEEL WELLS, ROLLED ARCH LIPS & UNDERBODY BELLY PAN
  // ---------------------------------------------------------------------------
  const createWheelWell = (
    zPos: number,
    archCenterY: number,
    xWell: number,
    archRadius: number,
    width: number,
    lipX: number
  ) => {
    const wellGeo = trackGeo(
      new THREE.CylinderGeometry(archRadius, archRadius, width, 32, 1, false, 0, Math.PI)
    );
    const well = new THREE.Mesh(wellGeo, satinTrimMat);
    well.rotation.z = Math.PI / 2;
    well.position.set(xWell, archCenterY, zPos);
    car.add(well);

    const lipGeo = trackGeo(
      new THREE.TorusGeometry(archRadius + 0.004, 0.012, 12, 36, Math.PI * 0.92)
    );
    const lip = new THREE.Mesh(lipGeo, smoothPaintMat);
    lip.rotation.y = Math.PI / 2;
    lip.rotation.z = Math.PI * 0.04;
    lip.position.set(lipX, archCenterY, zPos);
    car.add(lip);
  };

  createWheelWell(FRONT_AXLE_Z, FRONT_TIRE_R - 0.004, 0.86, FRONT_ARCH_R, 0.27, 1.045);
  createWheelWell(FRONT_AXLE_Z, FRONT_TIRE_R - 0.004, -0.86, FRONT_ARCH_R, 0.27, -1.045);
  createWheelWell(REAR_AXLE_Z, REAR_TIRE_R - 0.004, 0.87, REAR_ARCH_R, 0.34, 1.052);
  createWheelWell(REAR_AXLE_Z, REAR_TIRE_R - 0.004, -0.87, REAR_ARCH_R, 0.34, -1.052);

  // Flush Under-Sill Carbon Rocker Trim (2, 4)
  const sideBladeGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.012, 2.08));
  [-0.935, 0.935].forEach((posX) => {
    const blade = new THREE.Mesh(sideBladeGeo, carbonMat);
    blade.position.set(posX, 0.150, -0.08);
    car.add(blade);
  });

  // Flat Aerodynamic Underbody Tray
  const bellyPan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.58, 0.024, 3.88)), satinTrimMat);
  bellyPan.position.set(0, 0.155, 0);
  car.add(bellyPan);

  // ---------------------------------------------------------------------------
  // 3. WIDE PANORAMIC GLASSHOUSE, TALL D-WINDOWS & U-TEARDROP FASTBACK (1-9)
  // ---------------------------------------------------------------------------
  const getGreenhouseMetrics = (z: number) => {
    // Beltline outer shoulder width matching body hull at each Z
    let beltHalfW = 0.925;
    if (z >= -0.10) {
      const tF = smoothstep(-0.10, 0.95, z);
      beltHalfW = THREE.MathUtils.lerp(0.925, 0.845, Math.pow(tF, 1.35));
    } else {
      const tR = smoothstep(-0.10, -2.14, z);
      beltHalfW = THREE.MathUtils.lerp(0.925, 0.625, Math.pow(tR, 1.65));
    }

    // Wide top glass span calibrated directly to Top View (5): ~0.78m windshield -> ~0.52m rear fastback
    let glassHalfW = 0.735;
    if (z >= -0.08) {
      glassHalfW = THREE.MathUtils.lerp(0.735, 0.775, smoothstep(-0.08, 0.56, z));
      if (z > 0.56) {
        const tCowl = smoothstep(0.56, 0.95, z);
        glassHalfW *= Math.sqrt(Math.max(0.08, 1 - Math.pow(tCowl, 2.4) * 0.42));
      }
    } else {
      // Stays broad (~0.52m at z=-1.75) before curving cleanly into U-arc at z=-2.12!
      const tR = smoothstep(-0.08, -2.12, z);
      glassHalfW = 0.735 * Math.sqrt(Math.max(0.025, 1 - Math.pow(tR, 2.45)));
    }

    // Exact CAD roofline peaking at 1.295m around z = -0.25m (1, 2, 3, 4)
    let yRoof = 1.295;
    if (z >= -0.25) {
      const tW = smoothstep(0.95, -0.25, z);
      yRoof = THREE.MathUtils.lerp(0.875, 1.295, Math.pow(tW, 0.68));
    } else {
      const tB = smoothstep(-0.25, -2.14, z);
      yRoof = THREE.MathUtils.lerp(1.295, 0.945, Math.pow(tB, 1.22));
    }

    // Beltline rising cleanly from cowl (0.80m) up into rear haunch shoulder (0.945m)
    const yBelt =
      z >= -0.10
        ? THREE.MathUtils.lerp(0.845, 0.790, smoothstep(-0.10, 0.95, z))
        : THREE.MathUtils.lerp(0.845, 0.955, smoothstep(-0.10, -2.14, z));

    return { beltHalfW, glassHalfW, yRoof, yBelt };
  };

  // A) Center Top Glass Shell (Curved Windshield + Panoramic Header + Broad U-Shaped Rear Fastback)
  const vStepsGlass = 52;
  const vSamples: number[] = [];
  for (let i = 0; i <= vStepsGlass; i++) vSamples.push(i / vStepsGlass);

  const evalTopGlass = (vFrac: number, tFrac: number, out: THREE.Vector3) => {
    const zFront = 0.95 - 0.14 * (tFrac * tFrac);
    const zRear = -2.14 + 0.09 * Math.pow(tFrac * tFrac, 1.4);
    const z = THREE.MathUtils.lerp(zRear, zFront, vFrac);
    const { glassHalfW, yRoof, yBelt } = getGreenhouseMetrics(z);
    const x = tFrac * glassHalfW;
    const crownDrop = (yRoof - yBelt) * 0.175 * (tFrac * tFrac);
    const y = yRoof - crownDrop;
    out.set(x, y, z);
  };

  const topGlassGeo = trackGeo(createSurfacePatch(vSamples, 40, evalTopGlass));
  const topGlassMesh = new THREE.Mesh(topGlassGeo, topGlassMat);
  topGlassMesh.castShadow = !isSoftwareGl;
  car.add(topGlassMesh);

  // Gloss-Black Ceramic Glass Perimeter Frit Border
  const buildGlassPerimeterCurve = (pts: THREE.Vector3[]) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 36, 0.011, 8, false)), glossBlackMat);
    car.add(tube);
  };
  const cowlPts: THREE.Vector3[] = [];
  const rearArcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 26; i++) {
    const tf = -1 + (2 * i) / 26;
    const pc = new THREE.Vector3();
    evalTopGlass(1.0, tf, pc);
    pc.y += 0.002;
    cowlPts.push(pc);

    const pr = new THREE.Vector3();
    evalTopGlass(0.0, tf, pr);
    pr.y += 0.002;
    rearArcPts.push(pr);
  }
  buildGlassPerimeterCurve(cowlPts);
  buildGlassPerimeterCurve(rearArcPts);

  // Rear Fastback Internal Louvered Deck visible inside rear glass (5, 8, 9)
  const rearLouversMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.rearGlassGrid,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
  );
  const rearLouvers = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.92, 1.12)), rearLouversMat);
  rearLouvers.position.set(0, 1.07, -1.36);
  rearLouvers.rotation.x = -Math.PI / 2 + 0.24;
  car.add(rearLouvers);

  // B) Seamless Painted A-Pillar / Slim Roof Rail / C-Pillar Buttresses + Unobstructed Side Windows
  const buildSideGreenhouse = (signX: number) => {
    const archZ: number[] = [];
    for (let i = 0; i <= 44; i++) {
      archZ.push(THREE.MathUtils.lerp(-2.14, 0.90, i / 44));
    }
    const archGeo = trackGeo(
      createLoftedGeometry(archZ, 14, (z, theta, out) => {
        const { beltHalfW, glassHalfW, yRoof, yBelt } = getGreenhouseMetrics(z);
        const rearButtress = smoothstep(-1.42, -2.10, z);
        const frontCowlBlend = smoothstep(0.68, 0.90, z);

        const xInner = signX * (glassHalfW - 0.014);
        const xOuter = signX * THREE.MathUtils.lerp(
          glassHalfW + 0.044,
          beltHalfW * 0.985,
          Math.max(rearButtress, frontCowlBlend)
        );

        const crownDropAtEdge = (yRoof - yBelt) * 0.175;
        const yTop = yRoof - crownDropAtEdge * 0.92 + 0.008;
        const yBot = THREE.MathUtils.lerp(
          yRoof - crownDropAtEdge - 0.032,
          yBelt - 0.018,
          Math.max(rearButtress * 0.96, frontCowlBlend * 0.96)
        );

        const cx = 0.5 * (xInner + xOuter);
        const cy = 0.5 * (yTop + yBot);
        const rx = 0.5 * Math.abs(xOuter - xInner);
        const ry = 0.5 * Math.max(0.016, yTop - yBot);

        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        out.set(cx - signX * sinT * rx, cy + cosT * ry, z);
      })
    );
    const archMesh = new THREE.Mesh(archGeo, smoothPaintMat);
    archMesh.castShadow = !isSoftwareGl;
    car.add(archMesh);

    // 2) Flush D-Shaped Side Window Glass (Door + Pointed Rear Quarter Window)
    const winSegZ = 30;
    const winPos: number[] = [];
    const winIdx: number[] = [];
    const upperRailPts: THREE.Vector3[] = [];
    const lowerBeltPts: THREE.Vector3[] = [];

    for (let i = 0; i <= winSegZ; i++) {
      const t = i / winSegZ;
      const z = THREE.MathUtils.lerp(-1.44, 0.70, t);
      const { beltHalfW, glassHalfW, yRoof, yBelt } = getGreenhouseMetrics(z);
      const crownDrop = (yRoof - yBelt) * 0.175;
      const yLow = yBelt - 0.004 + 0.068 * smoothstep(0.70, -1.44, z);
      const yHigh = THREE.MathUtils.lerp(
        yLow + 0.014,
        yRoof - crownDrop - 0.020,
        Math.sin(Math.pow(t, 0.80) * Math.PI * 0.96)
      );

      const xLow = signX * (beltHalfW * 0.972);
      const xHigh = signX * (glassHalfW + 0.012);
      winPos.push(xLow, yLow, z, xHigh, yHigh, z);

      upperRailPts.push(new THREE.Vector3(xHigh + signX * 0.002, yHigh, z));
      lowerBeltPts.push(new THREE.Vector3(xLow + signX * 0.002, yLow, z));
    }
    for (let i = 0; i < winSegZ; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (signX > 0) winIdx.push(a, c, b, b, c, d);
      else winIdx.push(a, b, c, b, d, c);
    }
    const winGeo = trackGeo(new THREE.BufferGeometry());
    winGeo.setAttribute('position', new THREE.Float32BufferAttribute(winPos, 3));
    winGeo.setIndex(winIdx);
    winGeo.computeVertexNormals();
    car.add(new THREE.Mesh(winGeo, sideGlassMat));

    // 3) Gloss-Black Window Perimeter Gasket & A-Pillar Corner Gusset
    car.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperRailPts), 28, 0.009, 6, false)),
        glossBlackMat
      )
    );
    car.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowerBeltPts), 28, 0.008, 6, false)),
        glossBlackMat
      )
    );

    const gussetMetrics = getGreenhouseMetrics(0.60);
    const gussetFront = getGreenhouseMetrics(0.70);
    const gussetPos = new Float32Array([
      signX * (gussetFront.beltHalfW * 0.974), gussetFront.yBelt - 0.002, 0.70,
      signX * (gussetMetrics.beltHalfW * 0.974), gussetMetrics.yBelt - 0.002, 0.56,
      signX * (gussetMetrics.glassHalfW + 0.11), gussetMetrics.yBelt + 0.110, 0.58,
    ]);
    const gussetGeo = trackGeo(new THREE.BufferGeometry());
    gussetGeo.setAttribute('position', new THREE.BufferAttribute(gussetPos, 3));
    gussetGeo.setIndex(signX > 0 ? [0, 1, 2] : [0, 2, 1]);
    gussetGeo.computeVertexNormals();
    const doubleBlackMat = trackMat(glossBlackMat.clone());
    doubleBlackMat.side = THREE.DoubleSide;
    car.add(new THREE.Mesh(gussetGeo, doubleBlackMat));

    // 4) Flush Flat Forward-Slanted Gloss-Black B-Pillar Divider
    const bBot = getGreenhouseMetrics(-0.26);
    const bTop = getGreenhouseMetrics(-0.16);
    const bCrown = (bTop.yRoof - bTop.yBelt) * 0.175;
    const bPillarPos = new Float32Array([
      signX * (bBot.beltHalfW * 0.978), bBot.yBelt + 0.016, -0.305,
      signX * (bBot.beltHalfW * 0.978), bBot.yBelt + 0.016, -0.228,
      signX * (bTop.glassHalfW + 0.018), bTop.yRoof - bCrown - 0.018, -0.195,
      signX * (bTop.glassHalfW + 0.018), bTop.yRoof - bCrown - 0.018, -0.118,
    ]);
    const bPillarGeo = trackGeo(new THREE.BufferGeometry());
    bPillarGeo.setAttribute('position', new THREE.BufferAttribute(bPillarPos, 3));
    bPillarGeo.setIndex(signX > 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]);
    bPillarGeo.computeVertexNormals();
    car.add(new THREE.Mesh(bPillarGeo, doubleBlackMat));
  };

  buildSideGreenhouse(1);
  buildSideGreenhouse(-1);

  // Removable Satin Black Carbon Targa Roof Panel (5, 6, 7, 8, 9)
  const roofGroup = new THREE.Group();
  const targaZ: number[] = [];
  for (let i = 0; i <= 18; i++) {
    targaZ.push(-0.62 + (0.94 * i) / 18);
  }
  const targaGeo = trackGeo(
    createSurfacePatch(targaZ, 28, (z, tFrac, out) => {
      const { glassHalfW, yRoof, yBelt } = getGreenhouseMetrics(z);
      const x = tFrac * (glassHalfW * 0.996);
      const crownDrop = (yRoof - yBelt) * 0.175 * (tFrac * tFrac);
      out.set(x, yRoof - crownDrop + 0.009, z);
    })
  );
  const targaRoofMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x16181e,
      map: textures.carbonMap,
      bumpMap: textures.carbonBump,
      bumpScale: 0.004,
      roughness: 0.36,
      metalness: 0.25,
      clearcoat: 0.35,
      clearcoatRoughness: 0.38,
      envMapIntensity: 1.15,
    })
  );
  const targaFrame = new THREE.Mesh(targaGeo, targaRoofMat);
  targaFrame.castShadow = !isSoftwareGl;
  roofGroup.add(targaFrame);

  roofGroup.visible = !roofOpen;
  car.add(roofGroup);

  // ---------------------------------------------------------------------------
  // 4. FRONT FASCIA: TANGENT-ALIGNED WEDGE HEADLIGHTS, HORIZONTAL GRILLE & CREST
  // ---------------------------------------------------------------------------
  const headlightsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 5.2,
      roughness: 0.06,
    })
  );

  const buildHeadlightCluster = (signX: number) => {
    const group = new THREE.Group();

    const sampleHeadSurface = (s: number, r: number, depthOffset: number, out: THREE.Vector3) => {
      const sC = THREE.MathUtils.clamp(s, 0, 1);
      const uAbs = THREE.MathUtils.lerp(0.48, 0.94, sC);
      const zMid = THREE.MathUtils.lerp(2.12, 1.68, sC);
      const wedgeProfile = Math.sin(Math.pow(sC, 0.76) * Math.PI * 0.93);
      const zHalf = 0.012 + 0.088 * wedgeProfile;
      const z = zMid - r * zHalf;
      const theta = -signX * Math.asin(Math.min(0.99, uAbs));
      evaluateHullPoint(z, theta, out, true);

      // Recess cleanly along the front-fender local outward vector
      out.x -= signX * depthOffset * 0.14;
      out.y += depthOffset * 0.42;
      out.z += depthOffset * 0.89;
    };

    const sSteps = 26;
    const rSteps = 12;
    const makeConformalPatch = (centerDepth: number, rimDepth: number) => {
      const stride = rSteps + 1;
      const positions = new Float32Array((sSteps + 1) * stride * 3);
      const uvs = new Float32Array((sSteps + 1) * stride * 2);
      const p = new THREE.Vector3();
      for (let i = 0; i <= sSteps; i++) {
        const s = i / sSteps;
        const sBowl = Math.sin(s * Math.PI);
        for (let j = 0; j <= rSteps; j++) {
          const v = j / rSteps;
          const r = v * 2 - 1;
          const rBowl = 1 - r * r;
          const depth = THREE.MathUtils.lerp(rimDepth, centerDepth, Math.pow(sBowl * rBowl, 0.45));
          sampleHeadSurface(s, r, depth, p);
          const idx = i * stride + j;
          positions[idx * 3] = p.x;
          positions[idx * 3 + 1] = p.y;
          positions[idx * 3 + 2] = p.z;
          uvs[idx * 2] = s;
          uvs[idx * 2 + 1] = v;
        }
      }
      const indices: number[] = [];
      for (let i = 0; i < sSteps; i++) {
        for (let j = 0; j < rSteps; j++) {
          const a = i * stride + j;
          const b = a + 1;
          const c = (i + 1) * stride + j;
          const d = c + 1;
          if (signX > 0) indices.push(a, c, b, b, c, d);
          else indices.push(a, b, c, b, d, c);
        }
      }
      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    // 1) Deep Gloss-Black Recessed Wedge Housing Shell
    const deepHousingMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x040508,
        roughness: 0.12,
        metalness: 0.22,
        clearcoat: 0.95,
        side: THREE.DoubleSide,
      })
    );
    group.add(new THREE.Mesh(makeConformalPatch(-0.046, -0.004), deepHousingMat));

    // 2) Sleek Internal Matte-Carbon Optical Carrier Strip + 3 Clean Forward-Facing Matrix LED Cells
    const shroudMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10131a,
        metalness: 0.65,
        roughness: 0.30,
        envMapIntensity: 1.3,
      })
    );

    const pCenter = new THREE.Vector3();
    const pDiv = new THREE.Vector3();
    const projPositions = [0.30, 0.52, 0.74];
    projPositions.forEach((sPos, idx) => {
      sampleHeadSurface(sPos, 0.14, -0.020, pCenter);

      const projMod = new THREE.Group();
      const chipW = 0.022;
      const chipH = 0.014;

      const innerBezel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(chipW * 1.24, chipH * 1.24, 0.016)),
        shroudMat
      );
      projMod.add(innerBezel);

      const chipShape = new THREE.Shape();
      const hw = chipW * 0.5;
      const hh = chipH * 0.5;
      const cr = 0.0032;
      chipShape.moveTo(-hw + cr, -hh);
      chipShape.lineTo(hw - cr, -hh);
      chipShape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
      chipShape.lineTo(hw, hh - cr);
      chipShape.quadraticCurveTo(hw, hh, hw - cr, hh);
      chipShape.lineTo(-hw + cr, hh);
      chipShape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
      chipShape.lineTo(-hw, -hh + cr);
      chipShape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
      const ledChip = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(chipShape, 6)), headlightsMat);
      ledChip.position.z = 0.009;
      projMod.add(ledChip);

      // Smooth clean forward-outward bumper orientation (no erratic matrix twisting!)
      projMod.position.copy(pCenter);
      projMod.rotation.y = signX * (0.14 + sPos * 0.34);
      projMod.rotation.x = -0.10;
      projMod.rotation.z = signX * 0.22;
      group.add(projMod);

      if (idx < 2) {
        const sMid = (sPos + projPositions[idx + 1]) * 0.5;
        sampleHeadSurface(sMid, 0.14, -0.022, pDiv);
        const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.0032, 0.022, 0.020)), shroudMat);
        rib.position.copy(pDiv);
        rib.rotation.y = signX * (0.14 + sMid * 0.34);
        rib.rotation.z = signX * 0.22;
        group.add(rib);
      }
    });

    // 3) Single Unbroken Razor-Sharp White J-Signature DRL Light Blade hugging lower rim & sweeping smoothly up outer wing (1, 6, 7)
    const drlPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 28; i++) {
      const s = 0.03 + (0.93 * i) / 28;
      const rEdge = s < 0.78 ? -0.76 : THREE.MathUtils.lerp(-0.76, 0.88, smoothstep(0.78, 0.96, s));
      const pt = new THREE.Vector3();
      sampleHeadSurface(s, rEdge, -0.011, pt);
      drlPts.push(pt);
    }
    group.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drlPts), 36, 0.0044, 8, false)),
        headlightsMat
      )
    );

    // 4) Conformal Flush Crystal-Clear Outer Polycarbonate Headlight Lens Shield
    const shieldMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xeaf2ff,
        transparent: true,
        opacity: isSoftwareGl ? 0.14 : 0.11,
        roughness: 0.02,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        reflectivity: 1.0,
        envMapIntensity: 2.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    group.add(new THREE.Mesh(makeConformalPatch(0.001, -0.002), shieldMat));

    car.add(group);
  };
  buildHeadlightCluster(1);
  buildHeadlightCluster(-1);

  // Tucked Lower Recessed Front Horizontal-Louver Intake Grille inside Chin Opening (1, 6, 7)
  const grilleGeo = trackGeo(new THREE.PlaneGeometry(0.94, 0.095, 24, 4));
  const grillePos = grilleGeo.attributes.position;
  for (let i = 0; i < grillePos.count; i++) {
    const vx = grillePos.getX(i);
    const vy = grillePos.getY(i);
    grillePos.setX(i, vx * (1 - 0.18 * smoothstep(-0.047, 0.047, vy)));
    grillePos.setZ(i, -0.085 * Math.pow(vx / 0.47, 2));
  }
  grilleGeo.computeVertexNormals();
  const grilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.grilleTexture,
      roughness: 0.48,
      metalness: 0.54,
    })
  );
  const frontGrille = new THREE.Mesh(grilleGeo, grilleMat);
  frontGrille.position.set(0, 0.218, 2.295);
  frontGrille.rotation.x = -0.10;
  car.add(frontGrille);

  // Subtle Tucked Front Lower Chin Splitter Lip
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(-0.88, 0);
  splitterShape.quadraticCurveTo(-0.82, 0.19, -0.48, 0.30);
  splitterShape.quadraticCurveTo(0, 0.36, 0.48, 0.30);
  splitterShape.quadraticCurveTo(0.82, 0.19, 0.88, 0);
  splitterShape.lineTo(-0.88, 0);
  const splitterGeo = trackGeo(
    new THREE.ExtrudeGeometry(splitterShape, { depth: 0.012, bevelEnabled: false })
  );
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.rotation.x = Math.PI / 2;
  splitter.position.set(0, 0.156, 1.945);
  car.add(splitter);

  // Front Nose Chrome Tesla "T" Crest Badge (1, 5, 6, 7)
  const logoMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.teslaLogo,
      transparent: true,
      alphaTest: 0.15,
      metalness: 0.95,
      roughness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const hoodLogoPos = new THREE.Vector3();
  const hoodLogoFwd = new THREE.Vector3();
  evaluateHullPoint(2.14, 0, hoodLogoPos);
  evaluateHullPoint(2.20, 0, hoodLogoFwd);
  const hoodSlopeAngle = Math.atan2(hoodLogoPos.y - hoodLogoFwd.y, hoodLogoFwd.z - hoodLogoPos.z);

  const frontLogo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.072, 0.072)), logoMat);
  frontLogo.position.set(0, hoodLogoPos.y + 0.005, hoodLogoPos.z + 0.004);
  frontLogo.rotation.x = -Math.PI / 2 + hoodSlopeAngle;
  car.add(frontLogo);

  // Recessed Dark Fender Side Vent Mesh Insert nestled inside sculpted pocket (2, 4, 6, 7)
  const buildSideFenderVent = (signX: number) => {
    const ventShape = new THREE.Shape();
    ventShape.moveTo(0, -0.008);
    ventShape.lineTo(0.155, 0.036);
    ventShape.lineTo(0.135, -0.022);
    ventShape.closePath();
    const ventGeo = trackGeo(
      new THREE.ExtrudeGeometry(ventShape, { depth: 0.014, bevelEnabled: false })
    );
    const vent = new THREE.Mesh(ventGeo, satinTrimMat);
    vent.rotation.y = signX > 0 ? Math.PI / 2 : -Math.PI / 2;
    vent.rotation.z = 0.06;
    vent.position.set(signX * 0.985, 0.662, 0.99);
    car.add(vent);
  };
  buildSideFenderVent(1);
  buildSideFenderVent(-1);

  // ---------------------------------------------------------------------------
  // 5. REAR FASCIA: FLUSH TAILLIGHTS, BLACK SPOILER, "T E S L A" & ARCH DIFFUSER
  // ---------------------------------------------------------------------------
  const tailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff0022,
      emissive: 0xff0022,
      emissiveIntensity: 5.5,
      roughness: 0.1,
    })
  );

  const buildTailCluster = (signX: number) => {
    const cluster = new THREE.Group();

    const lensShape = new THREE.Shape();
    lensShape.moveTo(-0.19, 0.022);
    lensShape.lineTo(0.17, 0.024);
    lensShape.quadraticCurveTo(0.21, -0.002, 0.12, -0.026);
    lensShape.quadraticCurveTo(-0.04, -0.030, -0.19, 0.004);
    lensShape.closePath();

    const lensGeo = trackGeo(
      new THREE.ExtrudeGeometry(lensShape, { depth: 0.038, bevelEnabled: false, curveSegments: 10 })
    );
    lensGeo.center();
    const lensPos = lensGeo.attributes.position;
    for (let i = 0; i < lensPos.count; i++) {
      const vx = lensPos.getX(i);
      const outerWrap = Math.max(0, signX * vx);
      lensPos.setZ(i, lensPos.getZ(i) + 0.18 * outerWrap * outerWrap);
    }
    lensGeo.computeVertexNormals();

    const lensGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcc0a1c,
        emissive: 0xd9081c,
        emissiveIntensity: 3.4,
        roughness: 0.14,
      })
    );
    cluster.add(new THREE.Mesh(lensGeo, lensGlassMat));

    const upperBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.009, 0.040)), tailMat);
    upperBlade.position.set(0, 0.016, 0.004);
    cluster.add(upperBlade);

    const lowerAccent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.005, 0.036)), tailMat);
    lowerAccent.position.set(signX * 0.02, -0.010, 0.004);
    cluster.add(lowerAccent);

    cluster.position.set(signX * 0.675, 0.882, -2.265);
    cluster.rotation.y = signX * 0.22;
    cluster.rotation.x = -0.08;
    car.add(cluster);
  };
  buildTailCluster(1);
  buildTailCluster(-1);

  // Curved Gloss-Black / Carbon Active Rear Spoiler Lip above T E S L A (3, 5, 8, 9)
  const spoilerShape = new THREE.Shape();
  spoilerShape.moveTo(-0.70, 0);
  spoilerShape.quadraticCurveTo(0, -0.044, 0.70, 0);
  spoilerShape.lineTo(0.66, 0.072);
  spoilerShape.quadraticCurveTo(0, 0.028, -0.66, 0.072);
  spoilerShape.closePath();
  const spoilerGeo = trackGeo(
    new THREE.ExtrudeGeometry(spoilerShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  const spoilerPos = spoilerGeo.attributes.position;
  for (let i = 0; i < spoilerPos.count; i++) {
    const vx = spoilerPos.getX(i);
    spoilerPos.setZ(i, spoilerPos.getZ(i) - 0.028 * Math.pow(vx / 0.70, 2));
  }
  spoilerGeo.computeVertexNormals();
  const spoilerLip = new THREE.Mesh(spoilerGeo, glossBlackMat);
  spoilerLip.rotation.x = -Math.PI / 2 - 0.14;
  spoilerLip.position.set(0, 0.942, -2.275);
  car.add(spoilerLip);

  // Spaced Chrome "T  E  S  L  A" Wordmark (3, 8, 9)
  const wordmarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.teslaWordmark,
      transparent: true,
      alphaTest: 0.1,
      metalness: 0.94,
      roughness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const wordmarkPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.64, 0.078)), wordmarkMat);
  wordmarkPlane.position.set(0, 0.852, -2.388);
  wordmarkPlane.rotation.y = Math.PI;
  car.add(wordmarkPlane);

  // Clean Painted Alcove at Rest; Flip-Down SpaceX Cold-Gas Thruster Panel during Thruster Test
  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plateTexture,
      roughness: 0.45,
      metalness: 0.3,
    })
  );
  const rearPlateGroup = new THREE.Group();
  const rearPlateMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.125, 0.016)), plateMat);
  rearPlateGroup.add(rearPlateMesh);
  rearPlateGroup.position.set(0, 0.635, -2.325);
  rearPlateGroup.visible = false;
  car.add(rearPlateGroup);

  const backupCam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.010, 0.010, 0.016, 12)), glossBlackMat);
  backupCam.rotation.x = Math.PI / 2;
  backupCam.position.set(0, 0.745, -2.375);
  car.add(backupCam);

  const thrusterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262f3b,
      metalness: 0.96,
      roughness: 0.16,
      envMapIntensity: 1.5,
    })
  );
  const mainNozzle = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.11, 0.12, 24)),
    thrusterMat
  );
  mainNozzle.rotation.x = Math.PI / 2;
  mainNozzle.position.set(0, 0.635, -2.25);
  car.add(mainNozzle);

  const vecNozzleGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.052, 0.085, 16));
  const vecNozzleL = new THREE.Mesh(vecNozzleGeo, thrusterMat);
  vecNozzleL.rotation.z = Math.PI / 2;
  vecNozzleL.rotation.y = 0.25;
  vecNozzleL.position.set(1.03, 0.62, -1.94);
  const vecNozzleR = vecNozzleL.clone();
  vecNozzleR.position.x = -1.03;
  vecNozzleR.rotation.y = -0.25;
  car.add(vecNozzleL, vecNozzleR);

  // Thruster Ignition Plume Group
  const thrusterPlumesGroup = new THREE.Group();
  const plumeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.88,
    })
  );
  const mainPlume = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.15, 1.05, 18)), plumeMat);
  mainPlume.rotation.x = -Math.PI / 2;
  mainPlume.position.set(0, 0.635, -2.85);
  thrusterPlumesGroup.add(mainPlume);

  const sidePlumeGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.44, 12));
  const sidePlumeL = new THREE.Mesh(sidePlumeGeo, plumeMat);
  sidePlumeL.rotation.z = -Math.PI / 2;
  sidePlumeL.position.set(1.26, 0.62, -1.98);
  const sidePlumeR = new THREE.Mesh(sidePlumeGeo, plumeMat);
  sidePlumeR.rotation.z = Math.PI / 2;
  sidePlumeR.position.set(-1.26, 0.62, -1.98);
  thrusterPlumesGroup.add(sidePlumeL, sidePlumeR);

  const thrusterGlowLight = new THREE.PointLight(0x00e5ff, 0.0, 5.5);
  thrusterGlowLight.position.set(0, 0.635, -2.60);
  thrusterPlumesGroup.add(thrusterGlowLight);
  thrusterPlumesGroup.visible = false;
  car.add(thrusterPlumesGroup);

  // Sculpted Arched Rear Carbon Diffuser (3, 8, 9)
  const diffShape = new THREE.Shape();
  diffShape.moveTo(-0.84, 0.16);
  diffShape.lineTo(-0.80, 0.37);
  diffShape.quadraticCurveTo(-0.44, 0.39, -0.35, 0.43);
  diffShape.lineTo(0.35, 0.43);
  diffShape.quadraticCurveTo(0.44, 0.39, 0.80, 0.37);
  diffShape.lineTo(0.84, 0.16);
  diffShape.lineTo(0.44, 0.16);
  diffShape.lineTo(0.38, 0.21);
  diffShape.lineTo(-0.38, 0.21);
  diffShape.lineTo(-0.44, 0.16);
  diffShape.closePath();

  const diffuserGeo = trackGeo(
    new THREE.ExtrudeGeometry(diffShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.01,
      bevelSegments: 2,
    })
  );
  const diffPos = diffuserGeo.attributes.position;
  for (let i = 0; i < diffPos.count; i++) {
    const vx = diffPos.getX(i);
    diffPos.setZ(i, diffPos.getZ(i) + 0.21 * Math.pow(vx / 0.84, 2));
  }
  diffuserGeo.computeVertexNormals();
  const diffuserMesh = new THREE.Mesh(diffuserGeo, satinTrimMat);
  diffuserMesh.position.set(0, 0.0, -2.392);
  car.add(diffuserMesh);

  // Contoured Rear Bumper Aero Spats & Slim Red Reflector Strips (2, 3, 8, 9)
  const reflectorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcc0018,
      emissive: 0x660008,
      emissiveIntensity: 1.4,
      roughness: 0.18,
    })
  );
  const spatShape = new THREE.Shape();
  spatShape.moveTo(0, 0);
  spatShape.lineTo(0.22, 0.03);
  spatShape.lineTo(0.18, 0.24);
  spatShape.lineTo(0.02, 0.22);
  spatShape.closePath();
  const spatGeo = trackGeo(
    new THREE.ExtrudeGeometry(spatShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 1,
    })
  );
  spatGeo.center();

  [-1, 1].forEach((signX) => {
    const spat = new THREE.Mesh(spatGeo, satinTrimMat);
    spat.rotation.y = signX > 0 ? Math.PI / 2 : -Math.PI / 2;
    spat.position.set(signX * 0.87, 0.27, -2.18);
    car.add(spat);

    const reflector = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.014, 0.020)), reflectorMat);
    reflector.position.set(signX * 0.59, 0.355, -2.275);
    reflector.rotation.y = signX * 0.24;
    car.add(reflector);
  });

  // Two Prominent Protruding Vertical Diffuser Strake Fins + Twin Inner Tunnel Ribs (3, 8, 9)
  const strakeGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.22, 0.44));
  [-0.44, 0.44].forEach((posX) => {
    const strake = new THREE.Mesh(strakeGeo, carbonMat);
    strake.position.set(posX, 0.19, -2.05);
    car.add(strake);
  });
  const innerRibGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.12, 0.28));
  [-0.22, 0.22].forEach((posX) => {
    const rib = new THREE.Mesh(innerRibGeo, glossBlackMat);
    rib.position.set(posX, 0.25, -2.15);
    car.add(rib);
  });

  // ---------------------------------------------------------------------------
  // 6. 2+2 COCKPIT INTERIOR (Visible through Panoramic Glass in 1, 2, 4, 5, 6, 7)
  // ---------------------------------------------------------------------------
  const interior = new THREE.Group();
  const seatDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.68 }));
  const seatSilverMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8d94a0, roughness: 0.46 }));

  const buildBucketSeat = (posX: number, posZ: number, scaleFactor = 1.0) => {
    const seat = new THREE.Group();
    const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.12, 0.44)), seatDarkMat);
    cushion.position.set(0, 0.47, 0.04);

    const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.46, 0.10)), seatDarkMat);
    backrest.position.set(0, 0.72, -0.17);
    backrest.rotation.x = -0.22;

    const headrestOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.25, 0.18, 0.08)), seatSilverMat);
    headrestOuter.position.set(0, 1.02, -0.23);
    headrestOuter.rotation.x = -0.14;
    const headrestPass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.08, 0.088)), seatDarkMat);
    headrestPass.position.set(0, 1.00, -0.23);
    headrestPass.rotation.x = -0.14;

    const bolsterGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.44, 0.13));
    const bolsterL = new THREE.Mesh(bolsterGeo, seatSilverMat);
    bolsterL.position.set(0.18, 0.73, -0.11);
    bolsterL.rotation.x = -0.22;
    const bolsterR = bolsterL.clone();
    bolsterR.position.x = -0.18;

    seat.add(cushion, backrest, headrestOuter, headrestPass, bolsterL, bolsterR);
    seat.scale.setScalar(scaleFactor);
    seat.position.set(posX, scaleFactor < 1 ? 0.08 : 0, posZ);
    return seat;
  };
  interior.add(buildBucketSeat(0.36, 0.00, 1.0), buildBucketSeat(-0.36, 0.00, 1.0));
  interior.add(buildBucketSeat(0.30, -0.72, 0.78), buildBucketSeat(-0.30, -0.72, 0.78));

  const consoleBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.12, 1.24)), seatSilverMat);
  consoleBridge.position.set(0, 0.60, -0.16);
  interior.add(consoleBridge);

  const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.14, 0.44)), satinTrimMat);
  dash.position.set(0, 0.82, 0.56);
  interior.add(dash);

  const screenMat = trackMat(new THREE.MeshBasicMaterial({ map: textures.screenTexture }));
  const screenBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.21, 0.30, 0.024)), glossBlackMat);
  screenBezel.position.set(0, 0.79, 0.44);
  screenBezel.rotation.x = -0.72;
  const screenFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.19, 0.27)), screenMat);
  screenFace.position.set(0, 0, 0.015);
  screenBezel.add(screenFace);
  interior.add(screenBezel);

  const yokeGroup = new THREE.Group();
  const yokeRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.03, 0.024)), satinTrimMat);
  const yokeHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.034, 16)), glossBlackMat);
  yokeHub.rotation.x = Math.PI / 2;
  const gripGeo = trackGeo(new THREE.CapsuleGeometry(0.015, 0.08, 6, 12));
  const gripL = new THREE.Mesh(gripGeo, satinTrimMat);
  gripL.position.set(0.125, 0.03, 0);
  const gripR = gripL.clone();
  gripR.position.x = -0.125;
  yokeGroup.add(yokeRim, yokeHub, gripL, gripR);
  yokeGroup.position.set(0.36, 0.81, 0.42);
  yokeGroup.rotation.x = 0.38;
  interior.add(yokeGroup);

  car.add(interior);

  // ---------------------------------------------------------------------------
  // 7. FORGED CONCAVE SPLIT-5 Y-SPOKE ARACHNID / TURBINE WHEELS & BREMBO CALIPERS
  // ---------------------------------------------------------------------------
  const wheelsGroup = new THREE.Group();

  const buildDetailedWheel = (isFront: boolean, isLeft: boolean) => {
    const wheelHub = new THREE.Group();
    const tireRadius = isFront ? FRONT_TIRE_R : REAR_TIRE_R;
    const tireWidth = isFront ? 0.265 : 0.335;
    const rimRadius = tireRadius - 0.064;
    const sideSign = isLeft ? 1 : -1;

    // 1) Low-profile Performance Tire
    const halfW = tireWidth * 0.5;
    const tireProfile = [
      new THREE.Vector2(rimRadius - 0.005, -halfW * 0.86),
      new THREE.Vector2(tireRadius - 0.020, -halfW),
      new THREE.Vector2(tireRadius, -halfW * 0.88),
      new THREE.Vector2(tireRadius, halfW * 0.88),
      new THREE.Vector2(tireRadius - 0.020, halfW),
      new THREE.Vector2(rimRadius - 0.005, halfW * 0.86),
    ];
    const tireGeo = trackGeo(new THREE.LatheGeometry(tireProfile, 44));
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x121418,
        roughness: 0.88,
        metalness: 0.04,
        bumpMap: textures.tireTreadBump,
        bumpScale: 0.012,
      })
    );
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    wheelHub.add(tire);

    // 2) Deep Concave Stepped Rim Barrel
    const barrelProfile = [
      new THREE.Vector2(rimRadius - 0.028, -halfW * 0.86),
      new THREE.Vector2(rimRadius, -halfW * 0.88),
      new THREE.Vector2(rimRadius, halfW * 0.88),
      new THREE.Vector2(rimRadius - 0.014, halfW * 0.90),
      new THREE.Vector2(rimRadius - 0.032, halfW * 0.72),
    ];
    const barrelGeo = trackGeo(new THREE.LatheGeometry(barrelProfile, 40));
    barrelGeo.rotateZ(Math.PI / 2);

    const rimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: wheelType === 'turbine' ? 0x7c8490 : 0x545a66,
        metalness: 0.86,
        roughness: 0.25,
        envMapIntensity: 1.65,
      })
    );
    wheelHub.add(new THREE.Mesh(barrelGeo, rimMat));

    // Hollowed Dark Center Bore Ring + Lug Recesses (2, 4)
    const hubRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.048, 0.012, 10, 24)), rimMat);
    hubRing.rotation.y = Math.PI / 2;
    hubRing.position.x = sideSign * (halfW * 0.40);
    wheelHub.add(hubRing);

    const hubBore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.026, 20)),
      satinTrimMat
    );
    hubBore.rotation.z = Math.PI / 2;
    hubBore.position.x = sideSign * (halfW * 0.37);
    wheelHub.add(hubBore);

    const lugGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.014, 8));
    lugGeo.rotateZ(Math.PI / 2);
    for (let l = 0; l < 5; l++) {
      const a = (l / 5) * Math.PI * 2 + 0.3;
      const lug = new THREE.Mesh(lugGeo, satinTrimMat);
      lug.position.set(sideSign * (halfW * 0.42), 0.039 * Math.cos(a), 0.039 * Math.sin(a));
      wheelHub.add(lug);
    }

    // 3) Gunmetal Split-5 Y-Fork Spokes (2, 4) or Swept Aero Turbine Blades (6-9)
    if (wheelType === 'arachnid') {
      const pairCount = 5;
      const spokeLen = rimRadius - 0.046;
      const splitR = spokeLen * 0.34;
      const yForkShape = new THREE.Shape();
      yForkShape.moveTo(-0.010, 0);
      yForkShape.lineTo(0.010, 0);
      yForkShape.lineTo(0.013, splitR);
      yForkShape.lineTo(0.072, spokeLen);
      yForkShape.lineTo(0.058, spokeLen);
      yForkShape.lineTo(0.0, splitR + 0.016);
      yForkShape.lineTo(-0.058, spokeLen);
      yForkShape.lineTo(-0.072, spokeLen);
      yForkShape.lineTo(-0.013, splitR);
      yForkShape.closePath();

      const forkGeo = trackGeo(
        new THREE.ExtrudeGeometry(yForkShape, {
          depth: 0.014,
          bevelEnabled: true,
          bevelThickness: 0.0028,
          bevelSize: 0.002,
          bevelSegments: 2,
        })
      );
      forkGeo.translate(0, 0.046, -0.007);
      forkGeo.rotateY(Math.PI / 2);
      forkGeo.rotateZ(sideSign > 0 ? -0.18 : 0.18);

      for (let i = 0; i < pairCount; i++) {
        const arm = new THREE.Mesh(forkGeo, rimMat);
        arm.position.x = sideSign * (halfW * 0.40);
        arm.rotation.x = (i / pairCount) * Math.PI * 2;
        wheelHub.add(arm);
      }
    } else {
      const bladeCount = 10;
      const spokeLen = rimRadius - 0.048;
      const turbineShape = new THREE.Shape();
      turbineShape.moveTo(-0.020, 0);
      turbineShape.lineTo(0.013, 0);
      turbineShape.lineTo(0.040, spokeLen);
      turbineShape.lineTo(0.003, spokeLen);
      turbineShape.closePath();

      const turbineGeo = trackGeo(
        new THREE.ExtrudeGeometry(turbineShape, {
          depth: 0.018,
          bevelEnabled: true,
          bevelThickness: 0.003,
          bevelSize: 0.002,
          bevelSegments: 1,
        })
      );
      turbineGeo.translate(0, 0.048, -0.009);
      turbineGeo.rotateY(Math.PI / 2);
      turbineGeo.rotateZ(sideSign > 0 ? -0.14 : 0.14);

      for (let i = 0; i < bladeCount; i++) {
        const arm = new THREE.Mesh(turbineGeo, rimMat);
        arm.position.x = sideSign * (halfW * 0.44);
        arm.rotation.x = (i / bladeCount) * Math.PI * 2;
        wheelHub.add(arm);
      }
    }

    // 4) Cross-Drilled Carbon-Ceramic Brake Rotor Disc
    const rotorRadius = rimRadius - 0.022;
    const rotorGeo = trackGeo(new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.024, 40));
    rotorGeo.rotateZ(Math.PI / 2);
    const rotorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.rotorColor,
        roughnessMap: textures.rotorRoughness,
        metalness: 0.86,
        roughness: 0.36,
        envMapIntensity: 1.35,
      })
    );
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.x = sideSign * (halfW * 0.22);
    wheelHub.add(rotor);

    // 5) Bold Tesla Red 6-Piston Brembo Caliper mounted on REAR (-Z) side of BOTH Axles (2, 4)
    const caliperArcShape = new THREE.Shape();
    const cInner = rotorRadius * 0.56;
    const cOuter = rotorRadius * 1.02;
    caliperArcShape.absarc(0, 0, cOuter, -0.74, 0.74, false);
    caliperArcShape.absarc(0, 0, cInner, 0.74, -0.74, true);
    caliperArcShape.closePath();

    const caliperGeo = trackGeo(
      new THREE.ExtrudeGeometry(caliperArcShape, {
        depth: 0.088,
        bevelEnabled: true,
        bevelThickness: 0.011,
        bevelSize: 0.008,
        bevelSegments: 2,
      })
    );
    caliperGeo.center();
    caliperGeo.rotateY(Math.PI / 2);

    const caliperMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe80a18,
        roughness: 0.18,
        metalness: 0.45,
        clearcoat: 0.95,
        clearcoatRoughness: 0.06,
      })
    );
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.rotation.x = -0.10;
    caliper.position.set(sideSign * (halfW * 0.28), 0.018, -rotorRadius * 0.70);
    wheelHub.add(caliper);

    const decalMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.caliperDecal,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    const decal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.084, 0.022)), decalMat);
    decal.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
    decal.position.set(sideSign * (halfW * 0.28 + 0.056), 0.018, -rotorRadius * 0.76);
    wheelHub.add(decal);

    // Exact stance mount inside carved wheel arches
    const posX = sideSign * (isFront ? 0.905 : 0.892);
    const posZ = isFront ? FRONT_AXLE_Z : REAR_AXLE_Z;
    wheelHub.position.set(posX, tireRadius - 0.004, posZ);

    return wheelHub;
  };

  wheelsGroup.add(
    buildDetailedWheel(true, true),
    buildDetailedWheel(true, false),
    buildDetailedWheel(false, true),
    buildDetailedWheel(false, false)
  );
  car.add(wheelsGroup);

  return {
    root: car,
    bodyMaterials,
    roofGroup,
    headlightsMat,
    rearPlateGroup,
    thrusterPlumesGroup,
    thrusterGlowLight,
    disposables,
  };
}
