"use client";

// A crop box locked to one aspect ratio (16:9 by default).
// Drag inside the box to move it; drag an edge or a corner to resize it.
// Arrow keys move it too (Shift for bigger steps).

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { PixelArea } from "@/utils/cropImage";

type Rect = { x: number; y: number; w: number; h: number };
type Handle = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

const MIN_W = 48;

// Direction of each handle relative to the side it pulls: x and y in {-1, 0, 1}.
const DIRS: Record<Exclude<Handle, "move">, [number, number]> = {
    n: [0, -1],
    s: [0, 1],
    e: [1, 0],
    w: [-1, 0],
    ne: [1, -1],
    nw: [-1, -1],
    se: [1, 1],
    sw: [-1, 1],
};

const CURSORS: Record<Handle, string> = {
    move: "cursor-move",
    n: "cursor-ns-resize",
    s: "cursor-ns-resize",
    e: "cursor-ew-resize",
    w: "cursor-ew-resize",
    ne: "cursor-nesw-resize",
    sw: "cursor-nesw-resize",
    nw: "cursor-nwse-resize",
    se: "cursor-nwse-resize",
};

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** The largest box of the given aspect, centred in W×H. */
const fullRect = (W: number, H: number, aspect: number): Rect => {
    let w = W;
    let h = w / aspect;
    if (h > H) {
        h = H;
        w = h * aspect;
    }
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
};

function resize(start: Rect, handle: Exclude<Handle, "move">, dx: number, dy: number, W: number, H: number, aspect: number): Rect {
    const [sx, sy] = DIRS[handle];
    const minW = Math.min(MIN_W, W, H * aspect);

    // Corner: the opposite corner stays put.
    if (sx && sy) {
        const ax = sx > 0 ? start.x : start.x + start.w;
        const ay = sy > 0 ? start.y : start.y + start.h;
        const want = Math.max(start.w + sx * dx, (start.h + sy * dy) * aspect);
        const roomX = sx > 0 ? W - ax : ax;
        const roomY = sy > 0 ? H - ay : ay;
        const w = clamp(want, minW, Math.min(roomX, roomY * aspect));
        const h = w / aspect;
        return { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w, h };
    }

    // Left/right edge: the opposite edge stays put, height grows around the middle.
    if (sx) {
        const ax = sx > 0 ? start.x : start.x + start.w;
        const cy = start.y + start.h / 2;
        const roomX = sx > 0 ? W - ax : ax;
        const w = clamp(start.w + sx * dx, minW, Math.min(roomX, 2 * Math.min(cy, H - cy) * aspect));
        const h = w / aspect;
        return { x: sx > 0 ? ax : ax - w, y: cy - h / 2, w, h };
    }

    // Top/bottom edge: the opposite edge stays put, width grows around the middle.
    const ay = sy > 0 ? start.y : start.y + start.h;
    const cx = start.x + start.w / 2;
    const roomY = sy > 0 ? H - ay : ay;
    const w = clamp((start.h + sy * dy) * aspect, minW, Math.min(2 * Math.min(cx, W - cx), roomY * aspect));
    const h = w / aspect;
    return { x: cx - w / 2, y: sy > 0 ? ay : ay - h, w, h };
}

interface AspectCropperProps {
    src: string;
    aspect?: number;
    /** Called with the crop in the image's own pixels. */
    onChange: (area: PixelArea) => void;
    className?: string;
}

export default function AspectCropper({ src, aspect = 16 / 9, onChange, className = "" }: AspectCropperProps) {
    const imgRef = useRef<HTMLImageElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState<{ W: number; H: number } | null>(null);
    const [rect, setRect] = useState<Rect | null>(null);
    const drag = useRef<{ handle: Handle; px: number; py: number; start: Rect } | null>(null);
    const cb = useRef(onChange);
    cb.current = onChange;

    // Measure the shown image; start with the largest box that fits.
    const sizeRef = useRef(size);
    sizeRef.current = size;
    const rectRef = useRef(rect);
    rectRef.current = rect;

    const measure = useCallback(() => {
        const img = imgRef.current;
        const box = boxRef.current;
        if (!img || !img.naturalWidth || !box) return;
        // Fit the photo into the dialog, scaling small photos up as well.
        const maxW = box.clientWidth - 24;
        const maxH = Math.min(window.innerHeight * 0.55, 440);
        const s = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
        const W = Math.round(img.naturalWidth * s);
        const H = Math.round(img.naturalHeight * s);
        if (W <= 0 || H <= 0) return;
        const old = sizeRef.current;
        const r = rectRef.current;
        if (old && old.W === W && old.H === H && r) return;
        // Keep the same part of the photo when the view is resized.
        const k = old ? W / old.W : 1;
        setRect(r && old ? { x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k } : fullRect(W, H, aspect));
        setSize({ W, H });
    }, [aspect]);

    useEffect(() => {
        setRect(null);
        setSize(null);
    }, [src]);

    useEffect(() => {
        const box = boxRef.current;
        if (!box) return;
        const ro = new ResizeObserver(measure);
        ro.observe(box);
        return () => ro.disconnect();
    }, [measure]);

    // Report the crop in natural pixels.
    useEffect(() => {
        const img = imgRef.current;
        if (!rect || !size || !img?.naturalWidth) return;
        const k = img.naturalWidth / size.W;
        cb.current({
            x: Math.round(rect.x * k),
            y: Math.round(rect.y * k),
            width: Math.round(rect.w * k),
            height: Math.round(rect.h * k),
        });
    }, [rect, size]);

    const onPointerDown = (handle: Handle) => (e: React.PointerEvent) => {
        if (!rect) return;
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        drag.current = { handle, px: e.clientX, py: e.clientY, start: rect };
    };

    const onPointerMove = (e: React.PointerEvent) => {
        const d = drag.current;
        if (!d || !size) return;
        const dx = e.clientX - d.px;
        const dy = e.clientY - d.py;
        if (d.handle === "move") {
            setRect({
                ...d.start,
                x: clamp(d.start.x + dx, 0, size.W - d.start.w),
                y: clamp(d.start.y + dy, 0, size.H - d.start.h),
            });
        } else {
            setRect(resize(d.start, d.handle, dx, dy, size.W, size.H, aspect));
        }
    };

    const onPointerUp = () => {
        drag.current = null;
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (!rect || !size) return;
        const step = e.shiftKey ? 20 : 4;
        const moves: Record<string, [number, number]> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
        };
        const m = moves[e.key];
        if (!m) return;
        e.preventDefault();
        setRect({
            ...rect,
            x: clamp(rect.x + m[0], 0, size.W - rect.w),
            y: clamp(rect.y + m[1], 0, size.H - rect.h),
        });
    };

    const handleDot = "absolute h-3.5 w-3.5 rounded-sm border-2 border-[#8C6A0A] bg-white shadow";
    const edgeBar = "absolute rounded-full bg-white shadow";

    return (
        <div ref={boxRef} className={`flex w-full select-none items-center justify-center rounded-md bg-[#111] p-3 ${className}`}>
            <div className="relative inline-block touch-none" onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    ref={imgRef}
                    src={src}
                    alt="Photo to crop"
                    draggable={false}
                    onLoad={measure}
                    className="block max-w-none"
                    style={size ? { width: size.W, height: size.H } : { maxWidth: "100%", maxHeight: 440 }}
                />
                {rect && (
                    <>
                        {/* Darken everything outside the box. */}
                        <div
                            className="pointer-events-none absolute rounded-[1px]"
                            style={{
                                left: rect.x,
                                top: rect.y,
                                width: rect.w,
                                height: rect.h,
                                boxShadow: "0 0 0 9999px rgba(0,0,0,.55)",
                            }}
                        />
                        <div
                            role="slider"
                            tabIndex={0}
                            aria-label="Crop area: drag to move, drag the edges to resize, or use the arrow keys"
                            aria-valuetext={`${Math.round(rect.w)} by ${Math.round(rect.h)}`}
                            onKeyDown={onKeyDown}
                            onPointerDown={onPointerDown("move")}
                            className={`absolute outline-none ring-2 ring-white focus-visible:ring-[#FFBF00] ${CURSORS.move}`}
                            style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
                        >
                            {/* Rule-of-thirds guides */}
                            <div className="pointer-events-none absolute inset-0">
                                <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
                                <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
                                <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
                                <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
                            </div>
                            {/* Edges: a wide invisible grab area with a small visible bar. */}
                            <div onPointerDown={onPointerDown("n")} className={`absolute -top-2 left-4 right-4 h-4 ${CURSORS.n}`}>
                                <span className={`${edgeBar} left-1/2 top-1/2 h-1.5 w-8 -translate-x-1/2 -translate-y-1/2`} />
                            </div>
                            <div onPointerDown={onPointerDown("s")} className={`absolute -bottom-2 left-4 right-4 h-4 ${CURSORS.s}`}>
                                <span className={`${edgeBar} left-1/2 top-1/2 h-1.5 w-8 -translate-x-1/2 -translate-y-1/2`} />
                            </div>
                            <div onPointerDown={onPointerDown("w")} className={`absolute -left-2 bottom-4 top-4 w-4 ${CURSORS.w}`}>
                                <span className={`${edgeBar} left-1/2 top-1/2 h-8 w-1.5 -translate-x-1/2 -translate-y-1/2`} />
                            </div>
                            <div onPointerDown={onPointerDown("e")} className={`absolute -right-2 bottom-4 top-4 w-4 ${CURSORS.e}`}>
                                <span className={`${edgeBar} left-1/2 top-1/2 h-8 w-1.5 -translate-x-1/2 -translate-y-1/2`} />
                            </div>
                            {/* Corners */}
                            <div onPointerDown={onPointerDown("nw")} className={`${handleDot} -left-2 -top-2 ${CURSORS.nw}`} />
                            <div onPointerDown={onPointerDown("ne")} className={`${handleDot} -right-2 -top-2 ${CURSORS.ne}`} />
                            <div onPointerDown={onPointerDown("sw")} className={`${handleDot} -bottom-2 -left-2 ${CURSORS.sw}`} />
                            <div onPointerDown={onPointerDown("se")} className={`${handleDot} -bottom-2 -right-2 ${CURSORS.se}`} />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
