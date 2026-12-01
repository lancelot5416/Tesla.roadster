/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export interface RoadsterTextureSet {
  bodyAoMap: THREE.CanvasTexture;
  bodyBumpMap: THREE.CanvasTexture;
  rotorColor: THREE.CanvasTexture;
  rotorRoughness: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  teslaWordmark: THREE.CanvasTexture;
  teslaLogo: THREE.CanvasTexture;
  plateTexture: THREE.CanvasTexture;
  screenTexture: THREE.CanvasTexture;
  grilleTexture: THREE.CanvasTexture;
  rearGlassGrid: THREE.CanvasTexture;
  caliperDecal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createRoadsterTextures(maxAnisotropy = 8): RoadsterTextureSet {
  const createdTextures: THREE.Texture[] = [];

  const register = (tex: THREE.CanvasTexture, isSRGB = true) => {
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    createdTextures.push(tex);
    return tex;
  };

  // ---------------------------------------------------------------------------
  // 1. BODY PANEL SHUTLINES & AMBIENT OCCLUSION MAP (2048 x 2048)
  //    UV mapping of lofted body hull:
  //    u = 0.0 -> Top center (+Z up), u = 0.25 -> Right (-X), u = 0.5 -> Bottom,
  //    u = 0.75 -> Left (+X), u = 1.0 -> Top center
  //    v = 0.0 -> Rear tail (z = -2.32), v = 1.0 -> Front nose (z = +2.32)
  //    NOTE: Canvas y=0 is v=1 (front nose), Canvas y=H is v=0 (rear tail)
  // ---------------------------------------------------------------------------
  const createBodyShutlineMaps = () => {
    const size = 2048;
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = size;
    aoCanvas.height = size;
    const aoCtx = aoCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d')!;

    // Base bright white for AO (multiplies paint cleanly) and neutral grey for Bump
    aoCtx.fillStyle = '#ffffff';
    aoCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Helper: convert body z [-2.32, +2.32] to canvas Y [2048, 0]
    const zToY = (z: number) => ((2.32 - z) / 4.64) * size;

    // Subtle underbody ambient darkening (u in [0.36, 0.64])
    const underGrad = aoCtx.createLinearGradient(size * 0.34, 0, size * 0.66, 0);
    underGrad.addColorStop(0, 'rgba(255,255,255,1)');
    underGrad.addColorStop(0.18, 'rgba(130,130,135,1)');
    underGrad.addColorStop(0.5, 'rgba(60,60,65,1)');
    underGrad.addColorStop(0.82, 'rgba(130,130,135,1)');
    underGrad.addColorStop(1, 'rgba(255,255,255,1)');
    aoCtx.fillStyle = underGrad;
    aoCtx.fillRect(size * 0.34, 0, size * 0.32, size);

    // Helper: symmetric left/right u offset from top centerline (u = 0 / 1)
    const drawSymmetricPath = (
      points: Array<[number, number]>, // [sideFrac, z]
      lineWidth: number,
      aoDarkness: string,
      bumpDepth: string
    ) => {
      const stroke = (ctx: CanvasRenderingContext2D, color: string, w: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Right side (u in [0, 0.5] -> x in [0, size*0.5])
        ctx.beginPath();
        points.forEach(([sf, z], idx) => {
          const x = sf * size;
          const y = zToY(z);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Left side mirror (u in [0.5, 1.0] -> x in [size, size*0.5])
        ctx.beginPath();
        points.forEach(([sf, z], idx) => {
          const x = (1.0 - sf) * size;
          const y = zToY(z);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      };

      // Soft bevel highlight around shutline on bump map
      stroke(bCtx, '#9a9a9a', lineWidth + 3.5);
      stroke(bCtx, bumpDepth, lineWidth);
      stroke(aoCtx, aoDarkness, lineWidth + 1.2);
    };

    // 1) Front Hood / Frunk Shutline (sweeping from cowl at A-pillar inner edge diagonally toward inner headlight corner)
    drawSymmetricPath(
      [
        [0.105, 0.86],
        [0.102, 1.32],
        [0.092, 1.78],
        [0.078, 2.15],
      ],
      3.2,
      '#242428',
      '#141414'
    );

    // 2) Front Bumper Fascia Seam & Diagonal Cheek Crease (1, 6, 7)
    drawSymmetricPath(
      [
        [0.145, 2.00],
        [0.21, 1.92],
        [0.295, 1.84],
      ],
      2.6,
      '#2c2c32',
      '#1a1a1a'
    );

    // 3) Side Door Front Cutline (tucked cleanly behind front fender vent at z=0.88)
    drawSymmetricPath(
      [
        [0.145, 0.88],
        [0.195, 0.85],
        [0.255, 0.82],
        [0.310, 0.78],
        [0.338, 0.72],
      ],
      3.4,
      '#18181c',
      '#0e0e0e'
    );

    // 4) Lower Door Sill Shutline (horizontal along rocker panel between front & rear cuts)
    drawSymmetricPath(
      [
        [0.338, 0.72],
        [0.338, -0.15],
        [0.338, -1.04],
      ],
      3.4,
      '#18181c',
      '#0e0e0e'
    );

    // 5) Side Door Rear Cutline (sweeping smoothly upward ahead of muscular rear haunch, matching 2, 4)
    drawSymmetricPath(
      [
        [0.338, -1.04],
        [0.305, -1.08],
        [0.240, -1.02],
        [0.175, -0.94],
        [0.132, -0.84],
      ],
      3.4,
      '#18181c',
      '#0e0e0e'
    );

    // 6) Rear Decklid / Active Spoiler Horizontal Shutline (3, 8, 9)
    drawSymmetricPath(
      [
        [0.0, -2.265],
        [0.095, -2.255],
        [0.185, -2.185],
      ],
      4.2,
      '#121216',
      '#080808'
    );

    // 7) Rear Bumper Side Cutline (wrapping from outer taillight corner down toward rear wheel arch / spat)
    drawSymmetricPath(
      [
        [0.185, -2.18],
        [0.245, -2.06],
        [0.295, -1.96],
      ],
      2.8,
      '#242428',
      '#141414'
    );

    // 8) Sculpted Door Side Character Channel Accent Shading (2, 4, 6, 7)
    const drawSideScallopAO = (xCenterFrac: number) => {
      const cx = xCenterFrac * size;
      const y1 = zToY(0.86);
      const y2 = zToY(-1.08);
      const grad = aoCtx.createLinearGradient(cx - 58, 0, cx + 58, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.22)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      aoCtx.fillStyle = grad;
      aoCtx.fillRect(cx - 58, y1, 116, y2 - y1);
    };
    drawSideScallopAO(0.242);
    drawSideScallopAO(0.758);

    const aoTex = register(new THREE.CanvasTexture(aoCanvas), true);
    aoTex.wrapS = THREE.RepeatWrapping;
    aoTex.wrapT = THREE.ClampToEdgeWrapping;

    const bumpTex = register(new THREE.CanvasTexture(bumpCanvas), false);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.ClampToEdgeWrapping;

    return { aoMap: aoTex, bumpMap: bumpTex };
  };

  const bodyMaps = createBodyShutlineMaps();

  // ---------------------------------------------------------------------------
  // 2. CROSS-DRILLED CARBON-CERAMIC BRAKE ROTOR TEXTURE
  // ---------------------------------------------------------------------------
  const createRotorTextures = () => {
    const size = 512;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = size;
    cCanvas.height = size;
    const ctx = cCanvas.getContext('2d')!;

    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d')!;

    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = '#7b8494';
    ctx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#383838';
    rCtx.fillRect(0, 0, size, size);

    // Concentric machined brake disc rings
    for (let r = 88; r < 248; r += 2) {
      const shade = 112 + Math.sin(r * 0.75) * 18 + (r % 6 === 0 ? 14 : 0);
      ctx.strokeStyle = `rgb(${shade}, ${shade + 5}, ${shade + 12})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      const rVal = 50 + Math.sin(r * 0.5) * 24;
      rCtx.strokeStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rCtx.lineWidth = 1.3;
      rCtx.beginPath();
      rCtx.arc(cx, cy, r, 0, Math.PI * 2);
      rCtx.stroke();
    }

    // Dark anodized rotor center hat with bolt recesses
    ctx.fillStyle = '#181b21';
    ctx.beginPath();
    ctx.arc(cx, cy, 94, 0, Math.PI * 2);
    ctx.fill();

    // Spiral cross-drilled cooling perforations (clearly seen in side photos 153906 & 153923)
    const numArms = 22;
    for (let a = 0; a < numArms; a++) {
      const baseAngle = (a / numArms) * Math.PI * 2;
      for (let step = 0; step < 5; step++) {
        const radius = 114 + step * 27;
        const angle = baseAngle + step * 0.08;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;

        ctx.fillStyle = '#0b0d11';
        ctx.beginPath();
        ctx.arc(x, y, 4.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#a4adbd';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        rCtx.fillStyle = '#e8e8e8';
        rCtx.beginPath();
        rCtx.arc(x, y, 4.5, 0, Math.PI * 2);
        rCtx.fill();
      }
    }

    return {
      color: register(new THREE.CanvasTexture(cCanvas), true),
      roughness: register(new THREE.CanvasTexture(rCanvas), false),
    };
  };

  const rotor = createRotorTextures();

  // ---------------------------------------------------------------------------
  // 3. WOVEN CARBON FIBER TEXTURE
  // ---------------------------------------------------------------------------
  const createCarbonTextures = () => {
    const size = 128;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = size;
    cCanvas.height = size;
    const ctx = cCanvas.getContext('2d')!;

    const bCanvas = document.createElement('canvas');
    bCanvas.width = size;
    bCanvas.height = size;
    const bCtx = bCanvas.getContext('2d')!;

    ctx.fillStyle = '#101217';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, 0, size, size);

    const cell = 8;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const shift = ((x / cell) + (y / cell)) % 2 === 0;
        const g1 = ctx.createLinearGradient(x, y, x + cell, y + cell);
        if (shift) {
          g1.addColorStop(0, '#1f232c');
          g1.addColorStop(0.5, '#2d3240');
          g1.addColorStop(1, '#13161d');
        } else {
          g1.addColorStop(0, '#0d0f14');
          g1.addColorStop(0.5, '#191d25');
          g1.addColorStop(1, '#0b0d11');
        }
        ctx.fillStyle = g1;
        ctx.fillRect(x, y, cell, cell);

        bCtx.fillStyle = shift ? '#bcbcbc' : '#666666';
        bCtx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      }
    }

    const cTex = register(new THREE.CanvasTexture(cCanvas), true);
    cTex.wrapS = THREE.RepeatWrapping;
    cTex.wrapT = THREE.RepeatWrapping;
    cTex.repeat.set(16, 16);

    const bTex = register(new THREE.CanvasTexture(bCanvas), false);
    bTex.wrapS = THREE.RepeatWrapping;
    bTex.wrapT = THREE.RepeatWrapping;
    bTex.repeat.set(16, 16);

    return { map: cTex, bump: bTex };
  };

  const carbon = createCarbonTextures();

  // ---------------------------------------------------------------------------
  // 4. TIRE TREAD BUMP TEXTURE
  // ---------------------------------------------------------------------------
  const createTireTreadBump = () => {
    const w = 256;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#b4b4b4';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#1d1d1d';
    [52, 98, 158, 204].forEach((xPos) => {
      ctx.fillRect(xPos - 5, 0, 10, h);
    });

    ctx.strokeStyle = '#262626';
    ctx.lineWidth = 4;
    for (let y = -32; y < h + 32; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(48, y + 14);
      ctx.moveTo(w, y);
      ctx.lineTo(w - 48, y + 14);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(106, y + 6);
      ctx.lineTo(150, y - 6);
      ctx.stroke();
    }

    const tex = register(new THREE.CanvasTexture(canvas), false);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 12);
    return tex;
  };

  // ---------------------------------------------------------------------------
  // 5. CHROME "T  E  S  L  A" WORDMARK & CREST LOGO
  // ---------------------------------------------------------------------------
  const createTeslaWordmark = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#edf2f7';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 4;
    ctx.font = '700 62px "Outfit", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const letters = ['T', 'E', 'S', 'L', 'A'];
    const startX = 148;
    const stepX = 182;
    letters.forEach((ch, idx) => {
      ctx.fillText(ch, startX + idx * stepX, 64);
    });

    return register(new THREE.CanvasTexture(canvas), true);
  };

  const createTeslaLogo = () => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(42, 62);
    ctx.quadraticCurveTo(128, 36, 214, 62);
    ctx.lineTo(204, 78);
    ctx.quadraticCurveTo(128, 56, 52, 78);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(58, 92);
    ctx.quadraticCurveTo(128, 74, 198, 92);
    ctx.lineTo(186, 108);
    ctx.quadraticCurveTo(152, 98, 140, 104);
    ctx.lineTo(128, 224);
    ctx.lineTo(116, 104);
    ctx.quadraticCurveTo(104, 98, 70, 108);
    ctx.closePath();
    ctx.fill();

    return register(new THREE.CanvasTexture(canvas), true);
  };

  // ---------------------------------------------------------------------------
  // 6. LICENSE PLATE ("ROADSTER" / "SQUIR" style matching CAD photos)
  // ---------------------------------------------------------------------------
  const createPlateTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#171a21';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#3f4654';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 236);

    ctx.fillStyle = '#9aa3b2';
    ctx.font = '800 90px "Outfit", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ROADSTER', 256, 118);

    ctx.fillStyle = '#647080';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText('TESLA · SPACEX', 256, 194);

    return register(new THREE.CanvasTexture(canvas), true);
  };

  // ---------------------------------------------------------------------------
  // 7. 17" CENTER PORTRAIT TOUCHSCREEN UI (Matches Top View 153944)
  // ---------------------------------------------------------------------------
  const createScreenTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0c1018';
    ctx.fillRect(0, 0, 256, 384);

    ctx.fillStyle = '#1a2232';
    ctx.fillRect(0, 0, 256, 28);
    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('1.9s  |  620 MI', 18, 19);

    const colors = [
      '#00e5ff', '#ef4444', '#f59e0b', '#10b981',
      '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6',
      '#f97316', '#06b6d4', '#6366f1', '#eab308',
    ];
    let idx = 0;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        ctx.fillStyle = colors[idx % colors.length];
        ctx.beginPath();
        ctx.roundRect(22 + col * 74, 48 + row * 72, 58, 54, 10);
        ctx.fill();
        idx++;
      }
    }

    ctx.fillStyle = '#18202c';
    ctx.fillRect(10, 340, 236, 34);
    ctx.fillStyle = '#e50914';
    ctx.fillRect(104, 348, 48, 18);

    return register(new THREE.CanvasTexture(canvas), true);
  };

  // ---------------------------------------------------------------------------
  // 8. FRONT RADIATOR MESH GRILLE & REAR FASTBACK GLASS DEFROSTER LINES
  // ---------------------------------------------------------------------------
  const createGrilleTexture = () => {
    const w = 512;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical structural ribs behind the horizontal slats
    ctx.strokeStyle = '#181d25';
    ctx.lineWidth = 4;
    for (let x = 24; x < w; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // 6 crisp horizontal aerodynamic louver slats with top specular rim
    const slatCount = 6;
    const stepY = h / slatCount;
    for (let i = 0; i < slatCount; i++) {
      const y = i * stepY + stepY * 0.48;
      const grad = ctx.createLinearGradient(0, y - 6, 0, y + 8);
      grad.addColorStop(0, '#5a6372');
      grad.addColorStop(0.35, '#2b313b');
      grad.addColorStop(1, '#090b0f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y - 6, w, 14);
    }

    const tex = register(new THREE.CanvasTexture(canvas), true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  const createRearGlassGrid = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);

    // Subtle dark structural crossbars & defroster lines visible through top glass in 153944
    ctx.strokeStyle = 'rgba(15, 20, 28, 0.55)';
    ctx.lineWidth = 5;
    for (let y = 70; y < 440; y += 64) {
      ctx.beginPath();
      ctx.moveTo(30, y);
      ctx.lineTo(482, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(30, 38, 52, 0.35)';
    ctx.lineWidth = 2;
    for (let y = 40; y < 480; y += 18) {
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.lineTo(472, y);
      ctx.stroke();
    }

    return register(new THREE.CanvasTexture(canvas), true);
  };

  // 9. Caliper "TESLA" White Racing Decal
  const createCaliperDecal = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 64);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TESLA', 128, 32);

    return register(new THREE.CanvasTexture(canvas), true);
  };

  // 10. Soft Oval Grounding Contact Shadow
  const createContactShadow = () => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(256, 256, 35, 256, 256, 240);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
    grad.addColorStop(0.52, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.84, 'rgba(0, 0, 0, 0.25)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    return register(new THREE.CanvasTexture(canvas), true);
  };

  return {
    bodyAoMap: bodyMaps.aoMap,
    bodyBumpMap: bodyMaps.bumpMap,
    rotorColor: rotor.color,
    rotorRoughness: rotor.roughness,
    carbonMap: carbon.map,
    carbonBump: carbon.bump,
    tireTreadBump: createTireTreadBump(),
    teslaWordmark: createTeslaWordmark(),
    teslaLogo: createTeslaLogo(),
    plateTexture: createPlateTexture(),
    screenTexture: createScreenTexture(),
    grilleTexture: createGrilleTexture(),
    rearGlassGrid: createRearGlassGrid(),
    caliperDecal: createCaliperDecal(),
    contactShadow: createContactShadow(),
    dispose: () => {
      createdTextures.forEach((t) => t.dispose());
    },
  };
}
