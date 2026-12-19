import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { api } from '@mock/mockData';

export interface LiveGpsReading {
  latitude: number;
  longitude: number;
  accuracy: number;
  source: 'live' | 'fallback';
}

export interface StampedPhotoResult {
  stampedDataUrl: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  address: string;
  timestampText: string;
  gpsSource: 'live' | 'fallback';
}

export interface StampOptions {
  officerName?: string;
  officerCode?: string;
  siteName?: string;
  fallbackLat?: number;
  fallbackLng?: number;
  fallbackAddress?: string;
  photoLabel?: string;
}

/**
 * Fetch real live GPS coordinates from Capacitor Geolocation (on Android/iOS)
 * or navigator.geolocation (on web). Falls back cleanly if permission denied / offline.
 */
export async function getLiveDeviceGps(fallback?: { lat?: number; lng?: number }): Promise<LiveGpsReading> {
  // 1. Native Capacitor Geolocation (Android / iOS)
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await Geolocation.checkPermissions().catch(() => null);
      if (perm && perm.location !== 'granted') {
        await Geolocation.requestPermissions().catch(() => null);
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 5000,
      });
      if (pos?.coords) {
        return {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 10),
          source: 'live',
        };
      }
    }
  } catch (err) {
    console.warn('Capacitor Geolocation fallback to navigator:', err);
  }

  // 2. Browser Geolocation API
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 5000,
        });
      });
      return {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy || 12),
        source: 'live',
      };
    } catch (err) {
      console.warn('Navigator Geolocation fallback:', err);
    }
  }

  // 3. Fallback coordinates if device GPS is disabled / desktop test
  return {
    latitude: Number(fallback?.lat) || 12.845214,
    longitude: Number(fallback?.lng) || 77.660168,
    accuracy: 25,
    source: 'fallback',
  };
}

/**
 * Trigger native rear camera on Android/iOS via @capacitor/camera.
 * Returns null if running on web or if cancelled/unavailable so caller can open file input.
 */
export async function captureWithNativeCamera(): Promise<{ status: 'ok'; dataUrl: string } | { status: 'cancelled' } | { status: 'unavailable' }> {
  if (!Capacitor.isNativePlatform()) {
    return { status: 'unavailable' };
  }
  try {
    const photo = await Camera.getPhoto({
      quality: 88,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Camera,
      correctOrientation: true,
    });
    if (photo?.dataUrl) {
      return { status: 'ok', dataUrl: photo.dataUrl };
    }
    return { status: 'cancelled' };
  } catch (err: any) {
    const msg = String(err?.message || err || '').toLowerCase();
    if (msg.includes('cancel') || msg.includes('user cancelled')) {
      return { status: 'cancelled' };
    }
    console.warn('Native camera unavailable, falling back to file input:', err);
    return { status: 'unavailable' };
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read captured image file'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for GPS stamping'));
    img.src = src;
  });
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) {
        // Fill remaining words onto last line with ellipsis if needed
        break;
      }
    }
  }
  if (current) {
    if (lines.length >= maxLines) {
      lines[maxLines - 1] = current;
    } else {
      lines.push(current);
    }
  }
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(last + '...').width > maxWidth && last.length > 4) {
      last = last.slice(0, -1);
    }
    if (words.join(' ').length > lines.join(' ').length) {
      lines[maxLines - 1] = last + '...';
    }
  }
  return lines;
}

/**
 * Stamps current Date/Time, Live GPS Coordinates, Resolved Location Address,
 * and Officer identity directly onto the photo image (GPS Map Camera style),
 * and compresses cleanly to JPEG (<=1280px).
 */
export async function captureGpsAndStampPhoto(
  source: File | string,
  options: StampOptions = {}
): Promise<StampedPhotoResult> {
  const now = new Date();
  const timestampText = now.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  // Run image reading + live GPS acquisition in parallel
  const [rawDataUrl, gps] = await Promise.all([
    typeof source === 'string' ? Promise.resolve(source) : readFileAsDataUrl(source),
    getLiveDeviceGps({ lat: options.fallbackLat, lng: options.fallbackLng }),
  ]);

  // Reverse geocode live coordinates (with short timeout fallback)
  let resolvedAddress = options.fallbackAddress || options.siteName || '';
  try {
    const geoRes = await Promise.race([
      api.reverseGeocode(gps.latitude, gps.longitude),
      new Promise<null>(resolve => setTimeout(() => resolve(null), 4000)),
    ]);
    if (geoRes?.address) {
      resolvedAddress = geoRes.address;
    }
  } catch {
    // Keep fallback address / coordinates
  }

  if (!resolvedAddress) {
    resolvedAddress = `Lat ${gps.latitude.toFixed(5)}, Lng ${gps.longitude.toFixed(5)}`;
  }

  const img = await loadHtmlImage(rawDataUrl);

  // Resize nicely so photo proof is sharp yet fast to upload & render (~120-250 KB)
  const MAX_SIDE = 1280;
  let targetW = img.naturalWidth || img.width || 960;
  let targetH = img.naturalHeight || img.height || 720;
  if (Math.max(targetW, targetH) > MAX_SIDE) {
    const scale = MAX_SIDE / Math.max(targetW, targetH);
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }
  // Ensure minimum reasonable width so text watermark is always crystal clear
  if (targetW < 640) {
    const upscale = 640 / targetW;
    targetW = 640;
    targetH = Math.round(targetH * upscale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      stampedDataUrl: rawDataUrl,
      latitude: gps.latitude,
      longitude: gps.longitude,
      accuracy: gps.accuracy,
      address: resolvedAddress,
      timestampText,
      gpsSource: gps.source,
    };
  }

  // Draw original photo
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Responsive typography sizing based on image width
  const padX = Math.max(14, Math.round(targetW * 0.025));
  const titleFontPx = Math.max(13, Math.round(targetW * 0.022));
  const addrFontPx = Math.max(12, Math.round(targetW * 0.020));
  const metaFontPx = Math.max(11, Math.round(targetW * 0.017));
  const lineGap = Math.max(4, Math.round(targetW * 0.006));

  const maxTextWidth = targetW - padX * 2;
  ctx.font = `600 ${addrFontPx}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const locationDisplay = options.siteName && !resolvedAddress.toLowerCase().includes(options.siteName.toLowerCase())
    ? `${options.siteName} — ${resolvedAddress}`
    : resolvedAddress;
  const addrLines = wrapTextLines(ctx, `Location: ${locationDisplay}`, maxTextWidth, 2);

  const bannerPadY = Math.max(10, Math.round(targetW * 0.018));
  const bannerHeight =
    bannerPadY * 2 +
    titleFontPx +
    lineGap +
    addrLines.length * (addrFontPx + 3) +
    lineGap +
    metaFontPx * 2 +
    lineGap +
    6;

  const bannerY = Math.max(0, targetH - bannerHeight);

  // Frosted dark navy overlay strip at bottom of photo
  ctx.fillStyle = 'rgba(10, 22, 56, 0.84)';
  ctx.fillRect(0, bannerY, targetW, bannerHeight);

  // Cyan top border stripe (#26BCEE)
  ctx.fillStyle = '#26BCEE';
  ctx.fillRect(0, bannerY, targetW, Math.max(3, Math.round(targetW * 0.004)));

  let cursorY = bannerY + bannerPadY + titleFontPx;

  // Row 1: Brand / GPS Proof Header + Live Badge
  const headerTitle = options.photoLabel || 'SILVER STAR · GPS PHOTO PROOF';
  ctx.font = `800 ${titleFontPx}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(headerTitle, padX, cursorY);

  const badgeText = gps.source === 'live' ? `LIVE GPS ±${gps.accuracy}m` : 'SITE GPS';
  ctx.font = `700 ${Math.max(10, metaFontPx - 1)}px ui-monospace, SFMono-Regular, monospace`;
  const badgeW = ctx.measureText(badgeText).width + 14;
  const badgeH = titleFontPx + 4;
  const badgeX = targetW - padX - badgeW;
  const badgeY = cursorY - titleFontPx + 1;
  ctx.fillStyle = gps.source === 'live' ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.25)';
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
  ctx.strokeStyle = gps.source === 'live' ? '#34D399' : '#FBBF24';
  ctx.lineWidth = 1;
  ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);
  ctx.fillStyle = gps.source === 'live' ? '#A7F3D0' : '#FDE68A';
  ctx.fillText(badgeText, badgeX + 7, cursorY - 1);

  cursorY += lineGap + addrFontPx + 2;

  // Row 2: Current Location Address (1-2 lines)
  ctx.font = `600 ${addrFontPx}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#7DD3FC';
  for (const line of addrLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += addrFontPx + 3;
  }

  cursorY += lineGap;

  // Row 3: Exact GPS Latitude & Longitude
  ctx.font = `600 ${metaFontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#E2E8F0';
  const coordLine = `GPS: ${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}`;
  ctx.fillText(coordLine, padX, cursorY);

  cursorY += metaFontPx + lineGap + 2;

  // Row 4: Exact Date/Time + Field Officer Identity
  ctx.font = `700 ${metaFontPx}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#F8FAFC';
  const officerInfo = options.officerName
    ? `  |  Officer: ${options.officerName}${options.officerCode ? ` (${options.officerCode})` : ''}`
    : '';
  ctx.fillText(`Time: ${timestampText}${officerInfo}`, padX, cursorY);

  const stampedDataUrl = canvas.toDataURL('image/jpeg', 0.84);

  return {
    stampedDataUrl,
    latitude: gps.latitude,
    longitude: gps.longitude,
    accuracy: gps.accuracy,
    address: locationDisplay,
    timestampText,
    gpsSource: gps.source,
  };
}
