/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { RotateCcw, Lightbulb, Compass, Rocket, ZoomIn, ZoomOut, Images, X, Check, Sun, Moon, Box, ExternalLink, Layers } from 'lucide-react';
import { createRoadsterTextures } from './roadster/textures';
import { buildRoadsterModel, RoadsterModelRefs } from './roadster/geometry';
import {
  loadSketchfabSdk,
  findCarPaintMaterialIds,
  cloneAndPaintMaterial,
  SketchfabMaterial,
  SketchfabViewerApi,
} from './roadster/sketchfabApi';

interface Roadster3DCanvasProps {
  colorHex: string;
  glowHex: string;
  roofOpen: boolean;
  wheelType: 'turbine' | 'arachnid';
  lang: 'ko' | 'en';
}

const BASE_URL = import.meta.env.BASE_URL;

const REFERENCE_IMAGES = [
  { id: 'front', titleKo: '1. 전면 (Front)', titleEn: '1. Front', url: `${BASE_URL}assets/aistudio/_____1__d61e5203.png` },
  { id: 'sideL', titleKo: '2. 측면 우향', titleEn: '2. Side (Right Facing)', url: `${BASE_URL}assets/aistudio/_____2__52951e57.png` },
  { id: 'rear', titleKo: '3. 후면 (Rear)', titleEn: '3. Rear', url: `${BASE_URL}assets/aistudio/_____3__60e84151.png` },
  { id: 'sideR', titleKo: '4. 측면 좌향', titleEn: '4. Side (Left Facing)', url: `${BASE_URL}assets/aistudio/_____4__b6a4c429.png` },
  { id: 'top', titleKo: '5. 탑뷰 (Top)', titleEn: '5. Top Plan', url: `${BASE_URL}assets/aistudio/_____5__31c0dbc0.png` },
  { id: 'threeQuarterFL', titleKo: '6. 전측면 좌', titleEn: '6. Front-Left 3/4', url: `${BASE_URL}assets/aistudio/_____6__b73053ee.png` },
  { id: 'threeQuarterFR', titleKo: '7. 전측면 우', titleEn: '7. Front-Right 3/4', url: `${BASE_URL}assets/aistudio/_____7__09a771b5.png` },
  { id: 'threeQuarterRR', titleKo: '8. 후측면 우', titleEn: '8. Rear-Right 3/4', url: `${BASE_URL}assets/aistudio/_____8__37c233b6.png` },
  { id: 'threeQuarterRL', titleKo: '9. 후측면 좌', titleEn: '9. Rear-Left 3/4', url: `${BASE_URL}assets/aistudio/_____9__f9732660.png` },
];

type CameraAngle =
  | 'threeQuarter'
  | 'threeQuarterFR'
  | 'threeQuarterFL'
  | 'threeQuarterRR'
  | 'threeQuarterRL'
  | 'front'
  | 'sideL'
  | 'sideR'
  | 'rear'
  | 'top';
type StudioTheme = 'charcoalStudio' | 'whiteStudio' | 'showroom';
type ViewerMode = 'sketchfab' | 'custom3d';

const SKETCHFAB_MODEL_UID = 'ca57d91fa9584e86b978e753022da44a';
const SKETCHFAB_EMBED_URL = `https://sketchfab.com/models/${SKETCHFAB_MODEL_UID}/embed?autostart=1`;
const SKETCHFAB_MODEL_URL = `https://sketchfab.com/3d-models/tesla-roadster-${SKETCHFAB_MODEL_UID}`;
const SKETCHFAB_AUTHOR_URL = 'https://sketchfab.com/microvolnovka';

/**
 * Procedural Automotive Photo Studio Environment Scene for PMREMGenerator.
 * Creates crisp elongated overhead softbox light ribbons and perimeter bounce cards
 * so clearcoat hypercar bodywork develops sharp sculpted studio highlights.
 */
function buildAutomotiveStudioScene(): { envScene: THREE.Scene; dispose: () => void } {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x161a22);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Overhead central softbox + twin crisp elongated automotive light strips
  const mainCeilingMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.45, 2.55), side: THREE.DoubleSide })
  );
  const stripMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(5.4, 5.5, 5.7), side: THREE.DoubleSide })
  );
  const warmCardMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.45, 2.30), side: THREE.DoubleSide })
  );
  const coolCardMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 2.2, 2.65), side: THREE.DoubleSide })
  );
  const floorBounceMat = track(
    new THREE.MeshBasicMaterial({ color: 0x0e1118, side: THREE.DoubleSide })
  );

  // Broad ceiling canopy
  const ceilingGeo = track(new THREE.PlaneGeometry(18, 22));
  const ceiling = new THREE.Mesh(ceilingGeo, mainCeilingMat);
  ceiling.position.set(0, 10, 0);
  ceiling.rotation.x = Math.PI / 2;
  envScene.add(ceiling);

  // Parallel bright softbox light ribbons along length of car
  const stripGeo = track(new THREE.PlaneGeometry(1.15, 18));
  [-2.4, 2.4].forEach((xPos) => {
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(xPos, 8.2, 0);
    strip.rotation.x = Math.PI / 2;
    strip.rotation.y = xPos > 0 ? -0.18 : 0.18;
    envScene.add(strip);
  });

  // Lateral front/rear key light ribbons
  const crossStripGeo = track(new THREE.PlaneGeometry(14, 1.35));
  [-6.2, 6.2].forEach((zPos) => {
    const cStrip = new THREE.Mesh(crossStripGeo, stripMat);
    cStrip.position.set(0, 6.8, zPos);
    cStrip.lookAt(0, 0, 0);
    envScene.add(cStrip);
  });

  // Angled side softbox bounce walls (brings out coke-bottle side scallops)
  const sideCardGeo = track(new THREE.PlaneGeometry(18, 4.6));
  const leftCard = new THREE.Mesh(sideCardGeo, warmCardMat);
  leftCard.position.set(-10.2, 2.8, 0);
  leftCard.lookAt(0, 0.8, 0);
  envScene.add(leftCard);

  const rightCard = new THREE.Mesh(sideCardGeo, coolCardMat);
  rightCard.position.set(10.2, 2.8, 0);
  rightCard.lookAt(0, 0.8, 0);
  envScene.add(rightCard);

  // Dark studio floor bounce for authentic lower-door contrast line
  const floorGeo = track(new THREE.PlaneGeometry(28, 28));
  const floor = new THREE.Mesh(floorGeo, floorBounceMat);
  floor.position.set(0, -1.5, 0);
  floor.rotation.x = -Math.PI / 2;
  envScene.add(floor);

  return {
    envScene,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export default function Roadster3DCanvas({
  colorHex,
  glowHex,
  roofOpen,
  wheelType,
  lang,
}: Roadster3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sketchfabIframeRef = useRef<HTMLIFrameElement | null>(null);
  const sketchfabApiRef = useRef<SketchfabViewerApi | null>(null);
  const sketchfabPaintMaterialsRef = useRef<SketchfabMaterial[]>([]);

  // Interactive viewer state (defaults to the exact Sketchfab 3D model)
  const [viewerMode, setViewerMode] = useState<ViewerMode>('sketchfab');
  const [sketchfabReady, setSketchfabReady] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [thrusterFire, setThrusterFire] = useState(false);
  const [studioTheme, setStudioTheme] = useState<StudioTheme>('charcoalStudio');
  const [activeCameraAngle, setActiveCameraAngle] = useState<CameraAngle>('threeQuarter');
  const [blueprintModalOpen, setBlueprintModalOpen] = useState(false);
  const [activeBlueprintTab, setActiveBlueprintTab] = useState(0);

  // Mutable refs for animation loop without tearing down WebGL scene
  const sceneRef = useRef<THREE.Scene | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const modelRefs = useRef<RoadsterModelRefs | null>(null);
  const frontLightsRef = useRef<THREE.SpotLight | null>(null);
  const underglowLightRef = useRef<THREE.PointLight | null>(null);
  const floorMeshRef = useRef<THREE.Mesh | null>(null);
  const ringMeshRef = useRef<THREE.Mesh | null>(null);
  const whiteFloorMeshRef = useRef<THREE.Mesh | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);

  const colorHexRef = useRef(colorHex);
  colorHexRef.current = colorHex;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const thrusterFireRef = useRef(thrusterFire);
  thrusterFireRef.current = thrusterFire;

  const isTransitioningCameraRef = useRef(false);
  const cameraTargetPosRef = useRef<THREE.Vector3>(new THREE.Vector3(4.6, 1.85, 4.6));
  const controlsTargetPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0.48, 0));

  // Initialize Sketchfab Viewer API when in Sketchfab mode
  useEffect(() => {
    if (viewerMode !== 'sketchfab') return;
    const iframe = sketchfabIframeRef.current;
    if (!iframe) return;

    let cancelled = false;
    setSketchfabReady(false);
    sketchfabApiRef.current = null;
    sketchfabPaintMaterialsRef.current = [];

    loadSketchfabSdk()
      .then((Sketchfab) => {
        if (cancelled || !sketchfabIframeRef.current) return;
        const client = new Sketchfab('1.12.1', sketchfabIframeRef.current);
        client.init(SKETCHFAB_MODEL_UID, {
          autostart: 1,
          preload: 1,
          ui_theme: 'dark',
          success: (api) => {
            if (cancelled) return;
            sketchfabApiRef.current = api;
            api.start();
            api.addEventListener('viewerready', () => {
              if (cancelled) return;
              api.getMaterialList((err, materials) => {
                if (cancelled || err || !Array.isArray(materials)) return;
                const targetIds = new Set(findCarPaintMaterialIds(materials));
                const targets = materials.filter((m) => targetIds.has(m.id));
                sketchfabPaintMaterialsRef.current = targets;

                const currentHex = colorHexRef.current;
                targets.forEach((origMat) => {
                  api.setMaterial(cloneAndPaintMaterial(origMat, currentHex));
                });
                setSketchfabReady(true);
              });
            });
          },
          error: () => {
            if (!cancelled && sketchfabIframeRef.current && !sketchfabIframeRef.current.src) {
              sketchfabIframeRef.current.src = SKETCHFAB_EMBED_URL;
            }
          },
        });
      })
      .catch(() => {
        if (!cancelled && sketchfabIframeRef.current) {
          sketchfabIframeRef.current.src = SKETCHFAB_EMBED_URL;
        }
      });

    return () => {
      cancelled = true;
      sketchfabApiRef.current = null;
      sketchfabPaintMaterialsRef.current = [];
      setSketchfabReady(false);
    };
  }, [viewerMode]);

  // Sync paint color dynamically (both Sketchfab Viewer API and Three.js customizer)
  useEffect(() => {
    modelRefs.current?.bodyMaterials.forEach((mat) => {
      mat.color.set(colorHex);
    });

    if (viewerMode === 'sketchfab' && sketchfabReady && sketchfabApiRef.current) {
      const api = sketchfabApiRef.current;
      sketchfabPaintMaterialsRef.current.forEach((origMat) => {
        api.setMaterial(cloneAndPaintMaterial(origMat, colorHex));
      });
    }
  }, [colorHex, viewerMode, sketchfabReady]);

  // Sync studio backdrop theme dynamically without rebuilding WebGL
  useEffect(() => {
    const isShowroom = studioTheme === 'showroom';
    const bgHex =
      studioTheme === 'whiteStudio'
        ? 0xffffff
        : studioTheme === 'charcoalStudio'
          ? 0x2f3033
          : 0x0a0d14;
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(bgHex);
    }
    if (floorMeshRef.current) {
      floorMeshRef.current.visible = isShowroom;
    }
    if (ringMeshRef.current) {
      ringMeshRef.current.visible = isShowroom;
    }
    if (whiteFloorMeshRef.current) {
      whiteFloorMeshRef.current.visible = !isShowroom;
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.groundColor.set(
        studioTheme === 'whiteStudio' ? 0xdde2ea : studioTheme === 'charcoalStudio' ? 0x3b3d42 : 0x161b26
      );
      hemiLightRef.current.intensity =
        studioTheme === 'whiteStudio' ? 1.65 : studioTheme === 'charcoalStudio' ? 1.48 : 1.25;
    }
  }, [studioTheme]);

  // Sync underglow point accent dynamically
  useEffect(() => {
    if (underglowLightRef.current) {
      underglowLightRef.current.color.set(glowHex);
    }
  }, [glowHex]);

  // Sync removable targa roof visibility
  useEffect(() => {
    if (modelRefs.current?.roofGroup) {
      modelRefs.current.roofGroup.visible = !roofOpen;
    }
  }, [roofOpen]);

  // Sync headlights
  useEffect(() => {
    if (modelRefs.current?.headlightsMat) {
      modelRefs.current.headlightsMat.emissiveIntensity = headlightsOn ? 5.0 : 0.15;
    }
    if (frontLightsRef.current) {
      frontLightsRef.current.intensity = headlightsOn ? 10.0 : 0.0;
    }
  }, [headlightsOn]);

  // Sync thruster plumes visibility & intensity
  useEffect(() => {
    const model = modelRefs.current;
    if (!model) return;
    model.rearPlateGroup.visible = thrusterFire;
    model.thrusterPlumesGroup.visible = thrusterFire;
    model.thrusterGlowLight.intensity = thrusterFire ? 10.0 : 0.0;
  }, [thrusterFire]);

  // Smooth damped camera preset transitions (aligned 1:1 with the 9 uploaded CAD reference views)
  const setCameraPreset = useCallback((angle: CameraAngle) => {
    setActiveCameraAngle(angle);
    setAutoRotate(false);
    if (!controlsRef.current || !cameraRef.current) return;

    if (angle === 'threeQuarter' || angle === 'threeQuarterFL') {
      cameraTargetPosRef.current.set(-4.6, 1.95, 4.6);
      controlsTargetPosRef.current.set(0, 0.56, 0);
    } else if (angle === 'threeQuarterFR') {
      cameraTargetPosRef.current.set(4.6, 1.95, 4.6);
      controlsTargetPosRef.current.set(0, 0.56, 0);
    } else if (angle === 'threeQuarterRR') {
      cameraTargetPosRef.current.set(4.6, 2.02, -4.6);
      controlsTargetPosRef.current.set(0, 0.58, 0);
    } else if (angle === 'threeQuarterRL') {
      cameraTargetPosRef.current.set(-4.6, 2.02, -4.6);
      controlsTargetPosRef.current.set(0, 0.58, 0);
    } else if (angle === 'front') {
      cameraTargetPosRef.current.set(0.0, 0.64, 5.9);
      controlsTargetPosRef.current.set(0, 0.56, 0);
    } else if (angle === 'sideL') {
      cameraTargetPosRef.current.set(-6.1, 0.64, 0.0);
      controlsTargetPosRef.current.set(0, 0.56, 0);
    } else if (angle === 'sideR') {
      cameraTargetPosRef.current.set(6.1, 0.64, 0.0);
      controlsTargetPosRef.current.set(0, 0.56, 0);
    } else if (angle === 'rear') {
      cameraTargetPosRef.current.set(0.0, 0.72, -5.9);
      controlsTargetPosRef.current.set(0, 0.58, 0);
    } else if (angle === 'top') {
      cameraTargetPosRef.current.set(0.0, 7.3, -0.05);
      controlsTargetPosRef.current.set(0, 0.45, 0);
    }
    isTransitioningCameraRef.current = true;
  }, []);

  const handleZoom = (direction: 'in' | 'out') => {
    if (!cameraRef.current || !controlsRef.current) return;
    const factor = direction === 'in' ? 0.82 : 1.22;
    const camera = cameraRef.current;
    const offset = camera.position.clone().sub(controlsRef.current.target).multiplyScalar(factor);
    if (offset.length() >= 3.2 && offset.length() <= 16.0) {
      camera.position.copy(controlsRef.current.target).add(offset);
      controlsRef.current.update();
    }
  };

  useEffect(() => {
    if (viewerMode !== 'custom3d') return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;
    const isShowroom = studioTheme === 'showroom';
    const initialBg =
      studioTheme === 'whiteStudio'
        ? 0xffffff
        : studioTheme === 'charcoalStudio'
          ? 0x2f3033
          : 0x0a0d14;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialBg);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(4.6, 1.85, 4.6);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    // Custom Procedural Automotive Photo Studio HDRI Reflections
    const studioBuilder = buildAutomotiveStudioScene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const studioEnvRT = pmremGenerator.fromScene(studioBuilder.envScene, 0.02);
    scene.environment = studioEnvRT.texture;
    studioBuilder.dispose();
    pmremGenerator.dispose();

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.52, 0);
    controls.maxPolarAngle = Math.PI * 0.492;
    controls.minPolarAngle = 0.05;
    controls.minDistance = 3.2;
    controls.maxDistance = 16.0;
    controls.enablePan = false;
    controlsRef.current = controls;

    controls.addEventListener('start', () => {
      isTransitioningCameraRef.current = false;
      setAutoRotate(false);
    });

    // Overhead RectAreaLight Softbox Strips (when hardware accelerated)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topStripL = new THREE.RectAreaLight(0xffffff, 5.5, 1.0, 6.2);
      topStripL.position.set(-1.35, 3.8, 0);
      topStripL.lookAt(0, 0.6, 0);
      scene.add(topStripL);

      const topStripR = new THREE.RectAreaLight(0xeef6ff, 5.5, 1.0, 6.2);
      topStripR.position.set(1.35, 3.8, 0);
      topStripR.lookAt(0, 0.6, 0);
      scene.add(topStripR);
    }

    // Balanced 3-Point Studio Lighting
    const hemiLight = new THREE.HemisphereLight(
      0xffffff,
      studioTheme === 'whiteStudio' ? 0xdde2ea : studioTheme === 'charcoalStudio' ? 0x3b3d42 : 0x161b26,
      studioTheme === 'whiteStudio' ? 1.65 : studioTheme === 'charcoalStudio' ? 1.48 : 1.25
    );
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.65);
    keyLight.position.set(-4.5, 9.0, 2.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.left = -3.6;
    keyLight.shadow.camera.right = 3.6;
    keyLight.shadow.camera.top = 3.6;
    keyLight.shadow.camera.bottom = -3.6;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce8f8, 1.35);
    fillLight.position.set(6, 7, 5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.25);
    rimLight.position.set(0, 7, -9);
    scene.add(rimLight);

    const underFill = new THREE.DirectionalLight(0xffffff, 0.85);
    underFill.position.set(0, -6, 0);
    scene.add(underFill);

    const frontSpot = new THREE.SpotLight(0xffffff, headlightsOn ? 10.0 : 0.0, 16, Math.PI / 4.5, 0.5, 1.2);
    frontSpot.position.set(0, 0.72, 3.6);
    frontSpot.target.position.set(0, 0, 9);
    scene.add(frontSpot);
    scene.add(frontSpot.target);
    frontLightsRef.current = frontSpot;

    const underLight = new THREE.PointLight(new THREE.Color(glowHex), 2.4, 6.0);
    underLight.position.set(0, 0.22, 0);
    scene.add(underLight);
    underglowLightRef.current = underLight;

    // Procedural Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createRoadsterTextures(maxAniso);

    // Showroom Turntable Stage (Dark Showroom) + Infinite White Cyclorama Floor (White Studio)
    const turntableGroup = new THREE.Group();
    const floorGeo = new THREE.CylinderGeometry(5.6, 5.6, 0.12, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x11151d,
      roughness: 0.24,
      metalness: 0.85,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.06;
    floorMesh.receiveShadow = !isSoftwareGl;
    floorMesh.visible = isShowroom;
    floorMeshRef.current = floorMesh;
    turntableGroup.add(floorMesh);

    const ringGeo = new THREE.RingGeometry(5.35, 5.45, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.004;
    ringMesh.visible = isShowroom;
    ringMeshRef.current = ringMesh;
    turntableGroup.add(ringMesh);

    const whiteFloorGeo = new THREE.PlaneGeometry(36, 36);
    const whiteFloorMat = new THREE.ShadowMaterial({ opacity: 0.46 });
    const whiteFloorMesh = new THREE.Mesh(whiteFloorGeo, whiteFloorMat);
    whiteFloorMesh.rotation.x = -Math.PI / 2;
    whiteFloorMesh.position.y = 0.001;
    whiteFloorMesh.receiveShadow = !isSoftwareGl;
    whiteFloorMesh.visible = !isShowroom;
    whiteFloorMeshRef.current = whiteFloorMesh;
    turntableGroup.add(whiteFloorMesh);

    const shadowGeo = new THREE.PlaneGeometry(5.8, 3.0);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.003;
    turntableGroup.add(shadowMesh);

    scene.add(turntableGroup);

    // Build High-Precision Parametric Tesla Roadster Model
    const builtModel = buildRoadsterModel(colorHex, wheelType, roofOpen, isSoftwareGl, textures);
    builtModel.headlightsMat.emissiveIntensity = headlightsOn ? 5.0 : 0.15;
    builtModel.rearPlateGroup.visible = thrusterFireRef.current;
    builtModel.thrusterPlumesGroup.visible = thrusterFireRef.current;
    builtModel.thrusterGlowLight.intensity = thrusterFireRef.current ? 10.0 : 0.0;
    builtModel.root.position.y = 0.002;
    modelRefs.current = builtModel;
    scene.add(builtModel.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation loop
    let frameId = 0;
    let isDisposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (isDisposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);

      // Exponentially damped camera transition
      if (isTransitioningCameraRef.current) {
        const lambda = 6.0;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraTargetPosRef.current.x, lambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraTargetPosRef.current.y, lambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraTargetPosRef.current.z, lambda, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, controlsTargetPosRef.current.x, lambda, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, controlsTargetPosRef.current.y, lambda, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, controlsTargetPosRef.current.z, lambda, delta);

        if (camera.position.distanceTo(cameraTargetPosRef.current) < 0.04) {
          isTransitioningCameraRef.current = false;
        }
      }

      controls.autoRotate = autoRotateRef.current && !isTransitioningCameraRef.current;
      controls.autoRotateSpeed = 1.35;
      controls.update();

      ringMesh.rotation.z += delta * 0.12;

      // Flip-down rear plate when SpaceX Cold-Gas Thruster fires!
      const plateTargetRotX = thrusterFireRef.current ? Math.PI * 0.48 : 0;
      builtModel.rearPlateGroup.rotation.x = THREE.MathUtils.damp(
        builtModel.rearPlateGroup.rotation.x,
        plateTargetRotX,
        8.0,
        delta
      );

      // Dynamic thruster plume flicker
      if (thrusterFireRef.current) {
        const tNow = clock.elapsedTime * 22;
        builtModel.thrusterPlumesGroup.scale.set(
          1.0 + Math.sin(tNow) * 0.12,
          1.0 + Math.cos(tNow * 1.3) * 0.16,
          1.0 + Math.sin(tNow * 1.7) * 0.22
        );
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      builtModel.disposables.forEach((d) => d.dispose());
      textures.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      whiteFloorGeo.dispose();
      whiteFloorMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      studioEnvRT.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [viewerMode, wheelType]); // Rebuild when entering custom3d mode or toggling wheel spoke design

  return (
    <div
      className={`relative w-full h-[500px] sm:h-[560px] rounded-3xl overflow-hidden border select-none shadow-2xl flex flex-col transition-colors duration-300 ${
        viewerMode === 'sketchfab'
          ? 'bg-[#1c1d20] border-white/15'
          : studioTheme === 'whiteStudio'
            ? 'bg-white border-black/15'
            : studioTheme === 'charcoalStudio'
              ? 'bg-[#2f3033] border-white/15'
              : 'bg-gradient-to-b from-[#0e121a] via-[#090b10] to-[#06070a] border-white/15'
      }`}
    >
      {/* Top Non-Overlapping Studio Header & Viewer Mode Switcher */}
      <div className="relative z-20 px-4 py-2.5 bg-[#0b0d13]/95 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => setViewerMode('sketchfab')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer ${
              viewerMode === 'sketchfab'
                ? 'bg-[#1CAAD9] text-white shadow-sm'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{lang === 'ko' ? 'Sketchfab 3D 원본 모델' : 'Sketchfab 3D Model'}</span>
          </button>

          <button
            type="button"
            onClick={() => setViewerMode('custom3d')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer ${
              viewerMode === 'custom3d'
                ? 'bg-white text-black shadow-sm'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{lang === 'ko' ? 'Three.js 커스텀 (루프·휠·추진기)' : 'Three.js Customizer'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setBlueprintModalOpen(true)}
          className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-[#00E5FF] px-3 py-1.5 rounded-xl border border-[#00E5FF]/35 text-[11px] font-mono font-bold transition-colors cursor-pointer"
          title={lang === 'ko' ? '9면 참고 사진 보기' : 'View 9 Reference CAD Photos'}
        >
          <Images className="w-3.5 h-3.5" />
          <span>{lang === 'ko' ? '참고 사진 (9)' : 'Refs (9)'}</span>
        </button>
      </div>

      {/* Main 3D Viewport Area */}
      <div className="relative flex-1 min-h-0 w-full">
        {viewerMode === 'sketchfab' ? (
          <iframe
            ref={sketchfabIframeRef}
            id="sketchfab-tesla-roadster"
            title="Tesla roadster"
            allow="autoplay; fullscreen; xr-spatial-tracking"
            allowFullScreen
            className="w-full h-full border-0 block"
          />
        ) : (
          <>
            {/* Dedicated WebGL Canvas Container */}
            <div
              ref={mountRef}
              className="absolute inset-0 cursor-grab active:cursor-grabbing w-full h-full"
            />

            {/* Top Three.js Controls Overlay */}
            <div className="relative z-10 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
                <div className="flex items-center gap-2 bg-[#0b0d13]/90 px-3 py-1.5 rounded-full border border-white/15 shadow-lg">
                  <span
                    className="w-2.5 h-2.5 rounded-full shadow-sm"
                    style={{ backgroundColor: glowHex }}
                  />
                  <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-white">
                    {lang === 'ko' ? '커스텀 3D 스튜디오' : 'CUSTOM 3D STUDIO'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setStudioTheme(
                      studioTheme === 'charcoalStudio'
                        ? 'whiteStudio'
                        : studioTheme === 'whiteStudio'
                          ? 'showroom'
                          : 'charcoalStudio'
                    )
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-mono font-semibold transition-colors cursor-pointer shadow-lg ${
                    studioTheme === 'whiteStudio'
                      ? 'bg-white text-black border-black/20'
                      : 'bg-[#0b0d13]/90 text-gray-200 border-white/15 hover:text-white'
                  }`}
                  title={lang === 'ko' ? '차콜 스튜디오 / 화이트 / 쇼룸 조명 전환' : 'Switch Studio Backdrop'}
                >
                  {studioTheme === 'whiteStudio' ? (
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-[#00E5FF]" />
                  )}
                  <span className="text-[10px] uppercase font-bold">
                    {lang === 'ko'
                      ? studioTheme === 'charcoalStudio'
                        ? '차콜 스튜디오'
                        : studioTheme === 'whiteStudio'
                          ? '화이트 스튜디오'
                          : '다크 쇼룸'
                      : studioTheme === 'charcoalStudio'
                        ? 'Charcoal Studio'
                        : studioTheme === 'whiteStudio'
                          ? 'White Studio'
                          : 'Dark Showroom'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setThrusterFire(!thrusterFire)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-mono font-bold transition-colors cursor-pointer ${
                    thrusterFire
                      ? 'bg-[#082f3a] border-[#00E5FF] text-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.4)]'
                      : 'bg-[#0b0d13]/90 border-white/15 text-gray-300 hover:text-white'
                  }`}
                  title={lang === 'ko' ? 'SpaceX 로켓 추진기 점화 테스트' : 'SpaceX Thruster Test Fire'}
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span className="text-[10px] uppercase">
                    {lang === 'ko' ? (thrusterFire ? '추진기 점화중' : '추진기 테스트') : thrusterFire ? 'Firing' : 'Thruster Test'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setHeadlightsOn(!headlightsOn)}
                  className={`p-2 rounded-full border text-xs transition-colors cursor-pointer ${
                    headlightsOn
                      ? 'bg-[#2a220c] border-amber-400/60 text-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.3)]'
                      : 'bg-[#0b0d13]/90 border-white/15 text-gray-400 hover:text-white'
                  }`}
                  title={lang === 'ko' ? '헤드라이트 On/Off' : 'Toggle Headlights'}
                  aria-label="Toggle Headlights"
                >
                  <Lightbulb className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setAutoRotate(!autoRotate)}
                  className={`p-2 rounded-full border text-xs transition-colors cursor-pointer ${
                    autoRotate
                      ? 'bg-[#082f3a] border-[#00E5FF]/60 text-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.3)]'
                      : 'bg-[#0b0d13]/90 border-white/15 text-gray-400 hover:text-white'
                  }`}
                  title={lang === 'ko' ? '턴테이블 360° 자동 회전' : 'Auto Turntable Spin'}
                  aria-label="Toggle Auto Rotate"
                >
                  <RotateCcw className={`w-4 h-4 ${autoRotate ? 'animate-[spin_7s_linear_infinite]' : ''}`} />
                </button>

                <div className="hidden sm:flex items-center bg-[#0b0d13]/90 border border-white/15 rounded-full p-0.5">
                  <button
                    type="button"
                    onClick={() => handleZoom('in')}
                    className="p-1.5 text-gray-400 hover:text-white cursor-pointer transition-colors"
                    title="Zoom In"
                    aria-label="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleZoom('out')}
                    className="p-1.5 text-gray-400 hover:text-white cursor-pointer transition-colors"
                    title="Zoom Out"
                    aria-label="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Camera Angle Dock */}
            <div className="absolute bottom-0 inset-x-0 z-10 p-3.5 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-2 pointer-events-none">
              <div className="text-[11px] text-gray-300 font-mono flex items-center gap-1.5 bg-[#0b0d13]/90 px-3 py-1 rounded-full border border-white/15">
                <Compass className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span>{lang === 'ko' ? '다각도 시점 선택 · 360° 자유 회전' : 'Multi-Angle Views · 360° Free Orbit'}</span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1 bg-[#0b0d13]/95 p-1 rounded-2xl border border-white/15 pointer-events-auto shadow-xl">
                {[
                  { id: 'threeQuarter', labelKo: '입체 3/4', labelEn: '3/4 Aero' },
                  { id: 'front', labelKo: '전면', labelEn: 'Front' },
                  { id: 'sideL', labelKo: '좌측면', labelEn: 'Left Side' },
                  { id: 'sideR', labelKo: '우측면', labelEn: 'Right Side' },
                  { id: 'rear', labelKo: '후면', labelEn: 'Rear' },
                  { id: 'top', labelKo: '탑뷰', labelEn: 'Top' },
                ].map((angle) => (
                  <button
                    type="button"
                    key={angle.id}
                    onClick={() => setCameraPreset(angle.id as CameraAngle)}
                    className={`px-2.5 sm:px-3 py-1 rounded-xl text-xs font-mono font-medium transition-colors cursor-pointer ${
                      activeCameraAngle === angle.id ||
                      (angle.id === 'threeQuarter' && activeCameraAngle.startsWith('threeQuarter'))
                        ? 'bg-white text-black shadow-md font-bold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {lang === 'ko' ? angle.labelKo : angle.labelEn}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom Sketchfab Attribution Bar */}
      {viewerMode === 'sketchfab' && (
        <div className="relative z-20 px-4 py-2 bg-[#0b0d13]/95 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400 shrink-0">
          <div className="flex items-center gap-1.5">
            <a
              href={SKETCHFAB_MODEL_URL}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-bold text-[#1CAAD9] hover:underline"
            >
              Tesla roadster
            </a>
            <span>by</span>
            <a
              href={SKETCHFAB_AUTHOR_URL}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-bold text-[#1CAAD9] hover:underline"
            >
              Microvolnovka
            </a>
            <span>on</span>
            <a
              href="https://sketchfab.com"
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-bold text-[#1CAAD9] hover:underline inline-flex items-center gap-1"
            >
              <span>Sketchfab</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <span className="text-[11px] font-mono text-gray-500">
            {lang === 'ko'
              ? '드래그로 360° 회전 · 스크롤 확대/축소'
              : 'Drag to orbit 360° · Scroll to zoom'}
          </span>
        </div>
      )}

      {/* Blueprint Reference Photo Viewer Modal */}
      {blueprintModalOpen && (
        <div className="absolute inset-0 z-50 bg-[#090b10]/95 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Images className="w-4 h-4 text-[#00E5FF]" />
              <h4 className="text-sm font-bold uppercase tracking-wider text-white font-mono">
                {lang === 'ko' ? '제공해주신 로드스터 9면 참고 렌더링 도면' : '9-View Reference CAD Renders'}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setBlueprintModalOpen(false)}
              className="text-gray-400 hover:text-white p-1 rounded-full hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center p-2 overflow-hidden my-2">
            <img
              src={REFERENCE_IMAGES[activeBlueprintTab].url}
              alt={REFERENCE_IMAGES[activeBlueprintTab].titleKo}
              className="max-h-full max-w-full object-contain rounded-xl shadow-2xl bg-white/5 border border-white/10"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-white/10">
            {REFERENCE_IMAGES.map((img, idx) => (
              <button
                type="button"
                key={img.id}
                onClick={() => {
                  setActiveBlueprintTab(idx);
                  if (viewerMode === 'custom3d') {
                    setCameraPreset(img.id as CameraAngle);
                  }
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono transition-colors cursor-pointer shrink-0 ${
                  activeBlueprintTab === idx
                    ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-white font-bold'
                    : 'border-white/10 bg-white/5 text-gray-400 hover:text-white'
                }`}
              >
                <span>{lang === 'ko' ? img.titleKo : img.titleEn}</span>
                {activeBlueprintTab === idx && <Check className="w-3 h-3 text-[#00E5FF]" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
