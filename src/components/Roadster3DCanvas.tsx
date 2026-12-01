/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Images, X, Check, Box, ExternalLink } from 'lucide-react';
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

const SKETCHFAB_MODEL_UID = 'ca57d91fa9584e86b978e753022da44a';
const SKETCHFAB_EMBED_URL = `https://sketchfab.com/models/${SKETCHFAB_MODEL_UID}/embed?autostart=1`;
const SKETCHFAB_MODEL_URL = `https://sketchfab.com/3d-models/tesla-roadster-${SKETCHFAB_MODEL_UID}`;
const SKETCHFAB_AUTHOR_URL = 'https://sketchfab.com/microvolnovka';

export default function Roadster3DCanvas({
  colorHex,
  glowHex,
  lang,
}: Roadster3DCanvasProps) {
  const sketchfabIframeRef = useRef<HTMLIFrameElement | null>(null);
  const sketchfabApiRef = useRef<SketchfabViewerApi | null>(null);
  const sketchfabPaintMaterialsRef = useRef<SketchfabMaterial[]>([]);

  const [sketchfabReady, setSketchfabReady] = useState(false);
  const [blueprintModalOpen, setBlueprintModalOpen] = useState(false);
  const [activeBlueprintTab, setActiveBlueprintTab] = useState(0);

  const colorHexRef = useRef(colorHex);
  colorHexRef.current = colorHex;

  // Initialize Sketchfab Viewer API on mount
  useEffect(() => {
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
  }, []);

  // Sync exterior paint color dynamically via Sketchfab Viewer API
  useEffect(() => {
    if (!sketchfabReady || !sketchfabApiRef.current) return;
    const api = sketchfabApiRef.current;
    sketchfabPaintMaterialsRef.current.forEach((origMat) => {
      api.setMaterial(cloneAndPaintMaterial(origMat, colorHex));
    });
  }, [colorHex, sketchfabReady]);

  return (
    <div className="relative w-full h-[500px] sm:h-[560px] rounded-3xl overflow-hidden border border-white/15 bg-[#1c1d20] select-none shadow-2xl flex flex-col">
      {/* Top Studio Header Bar */}
      <div className="relative z-20 px-4 py-2.5 bg-[#0b0d13]/95 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-xl border border-white/10">
          <span
            className="w-2.5 h-2.5 rounded-full shadow-sm"
            style={{ backgroundColor: glowHex }}
          />
          <Box className="w-3.5 h-3.5 text-[#1CAAD9]" />
          <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-white">
            {lang === 'ko' ? 'Sketchfab 3D 스튜디오' : 'Sketchfab 3D Studio'}
          </span>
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

      {/* Main Sketchfab 3D Viewport */}
      <div className="relative flex-1 min-h-0 w-full">
        <iframe
          ref={sketchfabIframeRef}
          id="sketchfab-tesla-roadster"
          title="Tesla roadster"
          allow="autoplay; fullscreen; xr-spatial-tracking"
          allowFullScreen
          className="w-full h-full border-0 block"
        />
      </div>

      {/* Bottom Sketchfab Attribution Bar */}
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
                onClick={() => setActiveBlueprintTab(idx)}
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
