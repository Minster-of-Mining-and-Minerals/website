// Crops an image to a pixel area and returns it as a JPEG File, for uploading.

export type PixelArea = { x: number; y: number; width: number; height: number };

const MAX_WIDTH = 2400; // same as the backend's largest variant

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Could not load the image"));
        img.src = src;
    });
}

/**
 * Turns a remote image into a local blob URL so the canvas is not tainted.
 * The server must send CORS headers (backend /uploads does).
 */
export async function toLocalObjectUrl(url: string): Promise<string> {
    if (url.startsWith("blob:") || url.startsWith("data:")) return url;
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return URL.createObjectURL(await res.blob());
}

export async function cropImageToFile(
    src: string,
    area: PixelArea,
    fileName: string,
    quality = 0.9
): Promise<File> {
    const img = await loadImage(src);
    const scale = Math.min(1, MAX_WIDTH / area.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(area.width * scale);
    canvas.height = Math.round(area.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not supported");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
    );
    if (!blob) throw new Error("Could not create the cropped image");
    const base = fileName.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${base}-16x9.jpg`, { type: "image/jpeg" });
}
