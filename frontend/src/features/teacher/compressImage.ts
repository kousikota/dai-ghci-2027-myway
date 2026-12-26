// Shrink a photo in the browser before upload (SKILL.md section 5), so phone photos of 5-12 MB
// upload quickly. The backend checks and resizes again, so this is only a speed-up: when the
// browser cannot decode the file (for example HEIC on some browsers), the original is sent.

/** The backend's own limit (backend/app/services/ingestion.py). */
const MAX_SIDE_PX = 2000;
const JPEG_QUALITY = 0.85;

export async function compressImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  try {
    // "from-image" applies the camera's rotation, so the page comes out upright.
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
