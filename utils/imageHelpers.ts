import { UserLocation } from '../types';

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

// Simplified EXIF Parser to extract GPS
export const getExifLocation = async (file: File): Promise<UserLocation | undefined> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (!e.target?.result) return resolve(undefined);
      const view = new DataView(e.target.result as ArrayBuffer);
      
      try {
        if (view.getUint16(0, false) !== 0xFFD8) return resolve(undefined); // Not JPEG

        const length = view.byteLength;
        let offset = 2;

        while (offset < length) {
          const marker = view.getUint16(offset, false);
          offset += 2;

          if (marker === 0xFFE1) { // APP1 Marker (Exif)
            offset += 2; // Skip length
            if (view.getUint32(offset, false) !== 0x45786966) return resolve(undefined); // "Exif" header

            const tiffStart = offset + 6;
            const littleEndian = view.getUint16(tiffStart, false) === 0x4949;
            offset = tiffStart + view.getUint32(tiffStart + 4, littleEndian);

            const tags = view.getUint16(offset, littleEndian);
            offset += 2;

            for (let i = 0; i < tags; i++) {
              const tagId = view.getUint16(offset, littleEndian);
              // GPS Info Tag ID is 34853 (0x8825)
              if (tagId === 0x8825) {
                const gpsOffset = tiffStart + view.getUint32(offset + 8, littleEndian);
                return resolve(parseGPS(view, gpsOffset, tiffStart, littleEndian));
              }
              offset += 12;
            }
          } else if ((marker & 0xFF00) !== 0xFF00) {
            break;
          } else {
            offset += view.getUint16(offset, false);
          }
        }
        resolve(undefined);
      } catch (err) {
        console.warn("Error parsing EXIF", err);
        resolve(undefined);
      }
    };
    reader.readAsArrayBuffer(file);
  });
};

function parseGPS(view: DataView, offset: number, tiffStart: number, littleEndian: boolean): UserLocation | undefined {
  const tags = view.getUint16(offset, littleEndian);
  offset += 2;

  let lat: number | null = null;
  let latRef: string | null = null;
  let lng: number | null = null;
  let lngRef: string | null = null;

  for (let i = 0; i < tags; i++) {
    const tagId = view.getUint16(offset, littleEndian);
    const valueOffset = tiffStart + view.getUint32(offset + 8, littleEndian);

    if (tagId === 1) { // GPSLatitudeRef
       // For ASCII, simpler to just check the byte at valueOffset if it fits in 4 bytes, 
       // but strictly it's an offset. However, strictly standard says if bytes <= 4, value is in offset field.
       // But checking strictly:
       const type = view.getUint16(offset + 2, littleEndian);
       const numValues = view.getUint32(offset + 4, littleEndian);
       // ASCII is type 2.
       if (numValues === 2) {
           latRef = String.fromCharCode(view.getUint8(valueOffset));
       }
    } else if (tagId === 2) { // GPSLatitude
      lat = readRational(view, valueOffset, littleEndian);
    } else if (tagId === 3) { // GPSLongitudeRef
       const numValues = view.getUint32(offset + 4, littleEndian);
       if (numValues === 2) {
           lngRef = String.fromCharCode(view.getUint8(valueOffset));
       }
    } else if (tagId === 4) { // GPSLongitude
      lng = readRational(view, valueOffset, littleEndian);
    }
    offset += 12;
  }

  if (lat !== null && lng !== null && latRef && lngRef) {
    if (latRef === 'S') lat = -lat;
    if (lngRef === 'W') lng = -lng;
    return { latitude: lat, longitude: lng };
  }
  return undefined;
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  // GPS Coordinates are usually 3 Rationals (Degrees, Minutes, Seconds)
  const dNum = view.getUint32(offset, littleEndian);
  const dDen = view.getUint32(offset + 4, littleEndian);
  const mNum = view.getUint32(offset + 8, littleEndian);
  const mDen = view.getUint32(offset + 12, littleEndian);
  const sNum = view.getUint32(offset + 16, littleEndian);
  const sDen = view.getUint32(offset + 20, littleEndian);

  const d = dNum / (dDen || 1);
  const m = mNum / (mDen || 1);
  const s = sNum / (sDen || 1);

  return d + (m / 60) + (s / 3600);
}
