'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Check, X, Move } from 'lucide-react';

interface AvatarCropModalProps {
  isOpen: boolean;
  imageSrc: string;
  onClose: () => void;
  onCropComplete: (croppedBlob: Blob) => Promise<void>;
}

export default function AvatarCropModal({
  isOpen,
  imageSrc,
  onClose,
  onCropComplete,
}: AvatarCropModalProps) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isSaving, setIsSaving] = useState(false);
  const [baseDimensions, setBaseDimensions] = useState({ width: 260, height: 260 });

  const imageRef = useRef<HTMLImageElement>(null);
  const CROP_SIZE = 260; // Diameter of circular crop viewport in UI

  // Helper to clamp drag position so image never reveals black background
  const getClampedPosition = useCallback((x: number, y: number, z: number, bw: number, bh: number) => {
    const dispW = bw * z;
    const dispH = bh * z;
    const maxDragX = Math.max(0, (dispW - CROP_SIZE) / 2);
    const maxDragY = Math.max(0, (dispH - CROP_SIZE) / 2);

    return {
      x: Math.max(-maxDragX, Math.min(maxDragX, x)),
      y: Math.max(-maxDragY, Math.min(maxDragY, y)),
    };
  }, []);

  // Reset zoom and position when modal opens with new image
  useEffect(() => {
    if (isOpen && imageSrc) {
      setZoom(1);
      setPosition({ x: 0, y: 0 });
      setIsSaving(false);
    }
  }, [isOpen, imageSrc]);

  // When image loads, compute base display dimensions using COVER mode (Zero black gaps)
  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;

    // COVER MODE: Shortest edge equals CROP_SIZE (260px)
    // For portrait photos: width is 260px (touches left/right boundaries without black gaps)
    // For landscape photos: height is 260px (touches top/bottom boundaries without black gaps)
    const minDim = Math.min(naturalWidth, naturalHeight);
    const baseW = (naturalWidth / minDim) * CROP_SIZE;
    const baseH = (naturalHeight / minDim) * CROP_SIZE;

    setBaseDimensions({ width: baseW, height: baseH });
    setZoom(1);
    setPosition({ x: 0, y: 0 });
  };

  // Re-clamp position when zoom changes
  const handleZoomChange = (newZoom: number) => {
    const clampedZoom = Math.max(1, Math.min(3, newZoom));
    setZoom(clampedZoom);
    setPosition((prev) => getClampedPosition(prev.x, prev.y, clampedZoom, baseDimensions.width, baseDimensions.height));
  };

  // Mouse Drag Events
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;
    const rawX = e.clientX - dragStart.x;
    const rawY = e.clientY - dragStart.y;
    setPosition(getClampedPosition(rawX, rawY, zoom, baseDimensions.width, baseDimensions.height));
  }, [isDragging, dragStart, zoom, baseDimensions, getClampedPosition]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Touch Drag Events (Mobile & Tablet)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y,
      });
    }
  };

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    const rawX = e.touches[0].clientX - dragStart.x;
    const rawY = e.touches[0].clientY - dragStart.y;
    setPosition(getClampedPosition(rawX, rawY, zoom, baseDimensions.width, baseDimensions.height));
  }, [isDragging, dragStart, zoom, baseDimensions, getClampedPosition]);

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleTouchEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove, handleTouchEnd]);

  // Crop & Compress via HTML5 Canvas (Pixel-Perfect High Quality WebP)
  const handleSaveCrop = async () => {
    if (!imageRef.current) return;
    setIsSaving(true);

    try {
      const OUTPUT_SIZE = 400; // Final 400x400 px WebP image
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');

      if (!ctx) throw new Error('Canvas context not available');

      const k = OUTPUT_SIZE / CROP_SIZE; // Scale factor from UI (260px) to Canvas (400px)
      const displayedWidth = baseDimensions.width * zoom;
      const displayedHeight = baseDimensions.height * zoom;

      const canvasDrawWidth = displayedWidth * k;
      const canvasDrawHeight = displayedHeight * k;

      const canvasDrawX = (OUTPUT_SIZE / 2) - (canvasDrawWidth / 2) + (position.x * k);
      const canvasDrawY = (OUTPUT_SIZE / 2) - (canvasDrawHeight / 2) + (position.y * k);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(imageRef.current, canvasDrawX, canvasDrawY, canvasDrawWidth, canvasDrawHeight);

      // Convert to WebP Blob (~30KB - 45KB)
      canvas.toBlob(
        async (blob) => {
          if (blob) {
            await onCropComplete(blob);
          }
          setIsSaving(false);
          onClose();
        },
        'image/webp',
        0.85
      );
    } catch (err) {
      console.error('Gagal memproses crop foto:', err);
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const currentDisplayWidth = baseDimensions.width * zoom;
  const currentDisplayHeight = baseDimensions.height * zoom;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        onClick={!isSaving ? onClose : undefined}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
      />

      {/* Modal Card */}
      <div className="relative bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-blue-100 z-10 space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="text-lg font-black text-slate-900 tracking-tight">
              Sesuaikan Foto Profil
            </h3>
            <p className="text-xs font-bold text-slate-600">Geser dan atur perbesaran agar pas di lingkaran</p>
          </div>
          <button
            onClick={onClose}
            disabled={isSaving}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Viewport Crop Circle Area */}
        <div className="flex flex-col items-center">
          <div 
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            style={{ width: CROP_SIZE, height: CROP_SIZE }}
            className="relative rounded-full overflow-hidden border-4 border-blue-600 shadow-xl bg-slate-900 select-none cursor-grab active:cursor-grabbing touch-none flex items-center justify-center"
          >
            {/* Image Layer */}
            {imageSrc && (
              <img
                ref={imageRef}
                src={imageSrc}
                alt="Crop preview"
                onLoad={onImageLoad}
                style={{
                  width: `${currentDisplayWidth}px`,
                  height: `${currentDisplayHeight}px`,
                  transform: `translate(${position.x}px, ${position.y}px)`,
                  minWidth: 'none',
                  maxWidth: 'none',
                }}
                className="pointer-events-none transition-transform duration-75 ease-out select-none"
                draggable={false}
              />
            )}

            {/* Subtle Crosshair Guide Overlay */}
            <div className="absolute inset-0 border border-white/20 rounded-full pointer-events-none" />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-30">
              <div className="w-6 h-[1px] bg-white absolute" />
              <div className="h-6 w-[1px] bg-white absolute" />
            </div>
          </div>

          <span className="text-[11px] font-bold text-slate-500 mt-2 flex items-center gap-1">
            <Move size={12} />
            <span>Klik & geser foto untuk mengubah posisi</span>
          </span>
        </div>

        {/* Zoom Controls Slider (100% Covers Circle Fully, Zoom up to 300%) */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-black text-slate-700">
            <span className="flex items-center gap-1.5">
              <ZoomIn size={14} className="text-blue-600" />
              <span>Perbesar / Perkecil</span>
            </span>
            <span className="text-blue-700 font-mono font-bold">{Math.round(zoom * 100)}%</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => handleZoomChange(Number((zoom - 0.1).toFixed(2)))}
              className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-100 transition-all cursor-pointer shadow-2xs"
              title="Perkecil"
            >
              <ZoomOut size={16} />
            </button>

            <input
              type="range"
              min="1"
              max="3"
              step="0.02"
              value={zoom}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
              className="flex-1 accent-blue-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
            />

            <button
              onClick={() => handleZoomChange(Number((zoom + 0.1).toFixed(2)))}
              className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-100 transition-all cursor-pointer shadow-2xs"
              title="Perbesar"
            >
              <ZoomIn size={16} />
            </button>

            <button
              onClick={() => { setZoom(1); setPosition({ x: 0, y: 0 }); }}
              className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-100 transition-all cursor-pointer shadow-2xs"
              title="Reset Posisi & Zoom"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="flex-1 py-3 rounded-2xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50 transition-all cursor-pointer"
          >
            Batal
          </button>

          <button
            type="button"
            onClick={handleSaveCrop}
            disabled={isSaving}
            className="flex-1 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow-md shadow-blue-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
          >
            {isSaving ? (
              <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
            ) : (
              <Check size={16} strokeWidth={3} />
            )}
            <span>{isSaving ? 'Menyimpan...' : 'Terapkan & Simpan'}</span>
          </button>
        </div>

      </div>
    </div>
  );
}
