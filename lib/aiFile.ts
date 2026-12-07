/** Prepares a photo or PDF for our AI routes: photos are resized to 2000 px JPEG to stay under the upload limit. */
export async function toBase64ForAi(file: File): Promise<{ mediaType: string; data: string }> {
    const readAsBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('Unable to read the file.'));
        reader.readAsDataURL(blob);
    });
    if (file.type === 'application/pdf') {
        if (file.size > 3 * 1024 * 1024) throw new Error('PDF is larger than 3 MB. Use a photo instead.');
        return { mediaType: file.type, data: await readAsBase64(file) };
    }
    const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This image format is not supported. Use JPG or PNG.'); });
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) throw new Error('Unable to prepare the photo.');
    return { mediaType: 'image/jpeg', data: await readAsBase64(blob) };
}

/** Resizes a photo in the browser (longest side `maxSide`) and returns a JPEG blob. */
export async function resizePhoto(file: File, maxSide = 1600, quality = 0.85): Promise<Blob> {
    const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This image format is not supported. Use JPG or PNG.'); });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new Error('Unable to prepare the photo.');
    return blob;
}
