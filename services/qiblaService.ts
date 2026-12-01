import * as SunCalc from 'suncalc';
import { magvar } from 'magvar';

export const KAABA_COORDS = {
  latitude: 21.422487,
  longitude: 39.826206,
} as const;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371.0088;

export interface SolarGuidance {
  sunAzimuthDeg: number;
  shadowAzimuthDeg: number;
  sunAltitudeDeg: number;
  isDaylight: boolean;
  qiblaRelativeToSunDeg: number;
  qiblaRelativeToShadowDeg: number;
  sunrise: Date | null;
  sunset: Date | null;
}

export interface CompassSample {
  headingDeg: number;
  rawMagneticDeg: number;
  isAbsolute: boolean;
  source: 'ios' | 'sensor-api' | 'mag-accel' | 'w3c-absolute' | 'w3c-relative';
  accuracyDeg: number | null;
  betaDeg: number;
  gammaDeg: number;
  tiltDeg: number;
  isLevel: boolean;
}

export const normalizeAngle = (deg: number): number => ((deg % 360) + 360) % 360;

export const shortestSignedAngleDiff = (targetDeg: number, currentDeg: number): number =>
  ((targetDeg - currentDeg + 540) % 360) - 180;

/**
 * Great-circle initial forward azimuth (True North clockwise, 0..360) from user coords to Kaaba.
 */
export const calculateQiblaBearing = (lat: number, lon: number): number => {
  const phi1 = lat * DEG_TO_RAD;
  const phi2 = KAABA_COORDS.latitude * DEG_TO_RAD;
  const deltaLambda = (KAABA_COORDS.longitude - lon) * DEG_TO_RAD;

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  return normalizeAngle(Math.atan2(y, x) * RAD_TO_DEG);
};

/**
 * Spherical distance in kilometers from user coords to Kaaba.
 */
export const calculateDistanceToKaabaKm = (lat: number, lon: number): number => {
  const phi1 = lat * DEG_TO_RAD;
  const phi2 = KAABA_COORDS.latitude * DEG_TO_RAD;
  const dPhi = (KAABA_COORDS.latitude - lat) * DEG_TO_RAD;
  const dLambda = (KAABA_COORDS.longitude - lon) * DEG_TO_RAD;

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);

  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const getCardinalLabelTr = (deg: number): string => {
  const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
  const idx = Math.round(normalizeAngle(deg) / 45) % 8;
  return dirs[idx];
};

/**
 * World Magnetic Model 2025 declination (degrees, positive Eastward).
 */
export const getMagneticDeclinationDeg = (lat: number, lon: number): number => {
  try {
    const val = magvar(lat, lon, 0, new Date());
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
};

/**
 * Spherical destination point given start [lat, lon], true bearing (deg), and distance (km).
 */
export const destinationPoint = (
  lat: number,
  lon: number,
  bearingDeg: number,
  distanceKm: number
): [number, number] => {
  const angularDist = distanceKm / EARTH_RADIUS_KM;
  const brng = bearingDeg * DEG_TO_RAD;
  const phi1 = lat * DEG_TO_RAD;
  const lambda1 = lon * DEG_TO_RAD;

  const phi2 = Math.asin(
    Math.sin(phi1) * Math.cos(angularDist) +
      Math.cos(phi1) * Math.sin(angularDist) * Math.cos(brng)
  );
  const lambda2 =
    lambda1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angularDist) * Math.cos(phi1),
      Math.cos(angularDist) - Math.sin(phi1) * Math.sin(phi2)
    );

  return [phi2 * RAD_TO_DEG, ((lambda2 * RAD_TO_DEG + 540) % 360) - 180];
};

/**
 * Interpolates a smooth great-circle (geodesic) arc of [lat, lon] points to Kaaba.
 */
export const generateGeodesicPathToKaaba = (
  lat: number,
  lon: number,
  steps = 72
): [number, number][] => {
  const phi1 = lat * DEG_TO_RAD;
  const lambda1 = lon * DEG_TO_RAD;
  const phi2 = KAABA_COORDS.latitude * DEG_TO_RAD;
  const lambda2 = KAABA_COORDS.longitude * DEG_TO_RAD;

  const x1 = Math.cos(phi1) * Math.cos(lambda1);
  const y1 = Math.cos(phi1) * Math.sin(lambda1);
  const z1 = Math.sin(phi1);

  const x2 = Math.cos(phi2) * Math.cos(lambda2);
  const y2 = Math.cos(phi2) * Math.sin(lambda2);
  const z2 = Math.sin(phi2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);

  if (omega < 1e-6) {
    return [
      [lat, lon],
      [KAABA_COORDS.latitude, KAABA_COORDS.longitude],
    ];
  }

  const sinOmega = Math.sin(omega);
  const points: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const a = Math.sin((1 - f) * omega) / sinOmega;
    const b = Math.sin(f * omega) / sinOmega;
    const x = a * x1 + b * x2;
    const y = a * y1 + b * y2;
    const z = a * z1 + b * z2;

    const pLat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD_TO_DEG;
    const pLon = Math.atan2(y, x) * RAD_TO_DEG;
    points.push([pLat, pLon]);
  }

  return points;
};

/**
 * Astronomical solar azimuth, shadow azimuth, altitude, and Qibla offset via Jean Meeus equations.
 */
export const getSolarGuidance = (
  lat: number,
  lon: number,
  qiblaBearing: number,
  now: Date = new Date()
): SolarGuidance => {
  const sunPos = SunCalc.getPosition(now, lat, lon);
  const times = SunCalc.getTimes(now, lat, lon);

  // SunCalc azimuth: radians clockwise from South -> map to 0..360 clockwise from North
  const sunAzimuthDeg = normalizeAngle(sunPos.azimuth * RAD_TO_DEG + 180);
  const shadowAzimuthDeg = normalizeAngle(sunAzimuthDeg + 180);
  const sunAltitudeDeg = sunPos.altitude * RAD_TO_DEG;
  const isDaylight = sunAltitudeDeg > 0.5;

  return {
    sunAzimuthDeg,
    shadowAzimuthDeg,
    sunAltitudeDeg,
    isDaylight,
    qiblaRelativeToSunDeg: shortestSignedAngleDiff(qiblaBearing, sunAzimuthDeg),
    qiblaRelativeToShadowDeg: shortestSignedAngleDiff(qiblaBearing, shadowAzimuthDeg),
    sunrise: Number.isNaN(times.sunrise?.getTime()) ? null : times.sunrise,
    sunset: Number.isNaN(times.sunset?.getTime()) ? null : times.sunset,
  };
};

const getScreenOrientationAngle = (): number => {
  if (typeof window === 'undefined') return 0;
  if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  const legacyOrientation = (window as unknown as { orientation?: number }).orientation;
  return typeof legacyOrientation === 'number' ? legacyOrientation : 0;
};

/**
 * Extracts tilt-compensated compass heading from DeviceOrientationEvent (iOS + Android).
 */
export const extractCompassSampleFromOrientationEvent = (
  event: DeviceOrientationEvent,
  declinationDeg: number,
  applyDeclination: boolean,
  forcedAbsolute = false
): CompassSample | null => {
  const beta = typeof event.beta === 'number' && !Number.isNaN(event.beta) ? event.beta : 0;
  const gamma = typeof event.gamma === 'number' && !Number.isNaN(event.gamma) ? event.gamma : 0;
  const tiltDeg = Math.min(90, Math.hypot(beta, gamma));
  const isLevel = Math.abs(beta) <= 15 && Math.abs(gamma) <= 15;
  const screenAngle = getScreenOrientationAngle();

  const iosEvent = event as DeviceOrientationEvent & {
    webkitCompassHeading?: number;
    webkitCompassAccuracy?: number;
  };

  // 1. iOS WebKit native compass heading (strictly check typeof === 'number' so 0° North is valid)
  if (
    typeof iosEvent.webkitCompassHeading === 'number' &&
    !Number.isNaN(iosEvent.webkitCompassHeading)
  ) {
    const rawMagneticDeg = normalizeAngle(iosEvent.webkitCompassHeading + screenAngle);
    const headingDeg = applyDeclination
      ? normalizeAngle(rawMagneticDeg + declinationDeg)
      : rawMagneticDeg;
    const rawAccuracy = iosEvent.webkitCompassAccuracy;

    return {
      headingDeg,
      rawMagneticDeg,
      isAbsolute: true,
      source: 'ios',
      accuracyDeg:
        typeof rawAccuracy === 'number' && rawAccuracy >= 0 ? Math.round(rawAccuracy) : null,
      betaDeg: beta,
      gammaDeg: gamma,
      tiltDeg,
      isLevel,
    };
  }

  // 2. Android / W3C alpha, beta, gamma tilt-compensated Earth projection
  if (typeof event.alpha !== 'number' || Number.isNaN(event.alpha)) {
    return null;
  }

  const alphaRad = event.alpha * DEG_TO_RAD;
  const betaRad = beta * DEG_TO_RAD;
  const gammaRad = gamma * DEG_TO_RAD;

  const cA = Math.cos(alphaRad);
  const sA = Math.sin(alphaRad);
  const cB = Math.cos(betaRad);
  const sB = Math.sin(betaRad);
  const cG = Math.cos(gammaRad);
  const sG = Math.sin(gammaRad);

  let eastComponent: number;
  let northComponent: number;

  if (Math.abs(beta) <= 55 && Math.abs(gamma) <= 55) {
    // Device relatively flat: project screen top edge (+Y) onto Earth (East, North) plane
    eastComponent = -sA * cB;
    northComponent = cA * cB;
  } else {
    // Device held upright: project rear camera axis (-Z) onto Earth (East, North) plane
    eastComponent = -cA * sG - sA * sB * cG;
    northComponent = -sA * sG + cA * sB * cG;
  }

  const rawMagneticDeg = normalizeAngle(Math.atan2(eastComponent, northComponent) * RAD_TO_DEG + screenAngle);
  const isAbsolute = forcedAbsolute || event.absolute === true;
  const headingDeg = applyDeclination && isAbsolute
    ? normalizeAngle(rawMagneticDeg + declinationDeg)
    : rawMagneticDeg;

  return {
    headingDeg,
    rawMagneticDeg,
    isAbsolute,
    source: isAbsolute ? 'w3c-absolute' : 'w3c-relative',
    accuracyDeg: null,
    betaDeg: beta,
    gammaDeg: gamma,
    tiltDeg,
    isLevel,
  };
};

/**
 * Extracts gimbal-lock-free heading & tilt from W3C AbsoluteOrientationSensor quaternion [x, y, z, w].
 */
export const extractCompassSampleFromQuaternion = (
  q: [number, number, number, number],
  declinationDeg: number,
  applyDeclination: boolean
): CompassSample => {
  const [x, y, z, w] = q;
  const screenAngle = getScreenOrientationAngle();

  // Earth-frame projection of device +Y (top edge) and -Z (rear axis)
  const eastY = 2 * (x * y - w * z);
  const northY = 1 - 2 * (x * x + z * z);
  const upY = 2 * (y * z + w * x);

  const eastNegZ = -2 * (x * z + w * y);
  const northNegZ = -2 * (y * z - w * x);

  // Extract approximate pitch (beta) and roll (gamma) for the spirit-level bubble
  const sinBeta = Math.max(-1, Math.min(1, 2 * (w * x + y * z)));
  const beta = Math.asin(sinBeta) * RAD_TO_DEG;
  const gamma = Math.atan2(2 * (w * y - x * z), 1 - 2 * (x * x + y * y)) * RAD_TO_DEG;
  const tiltDeg = Math.min(90, Math.hypot(beta, gamma));
  const isLevel = Math.abs(beta) <= 15 && Math.abs(gamma) <= 15;

  const useUpright = Math.abs(upY) >= 0.82;
  const east = useUpright ? eastNegZ : eastY;
  const north = useUpright ? northNegZ : northY;

  const rawMagneticDeg = normalizeAngle(Math.atan2(east, north) * RAD_TO_DEG + screenAngle);
  const headingDeg = applyDeclination
    ? normalizeAngle(rawMagneticDeg + declinationDeg)
    : rawMagneticDeg;

  return {
    headingDeg,
    rawMagneticDeg,
    isAbsolute: true,
    source: 'sensor-api',
    accuracyDeg: null,
    betaDeg: beta,
    gammaDeg: gamma,
    tiltDeg,
    isLevel,
  };
};

/**
 * Gyroscope-free 3D cross-product tilt-compensated compass using Magnetometer + Accelerometer.
 */
export const extractCompassSampleFromMagAccel = (
  mag: [number, number, number],
  accel: [number, number, number],
  declinationDeg: number,
  applyDeclination: boolean
): CompassSample | null => {
  const [mx, my, mz] = mag;
  const [ax, ay, az] = accel;

  const aNorm = Math.hypot(ax, ay, az);
  if (aNorm < 0.5) return null;
  const ux = ax / aNorm;
  const uy = ay / aNorm;
  const uz = az / aNorm;

  // East vector = Mag x Up
  const ex = my * uz - mz * uy;
  const ey = mz * ux - mx * uz;
  const ez = mx * uy - my * ux;
  const eNorm = Math.hypot(ex, ey, ez);
  if (eNorm < 1e-4) return null;
  const exn = ex / eNorm;
  const eyn = ey / eNorm;
  const ezn = ez / eNorm;

  // Horizontal North vector = Up x East
  const nx = uy * ezn - uz * eyn;
  const ny = uz * exn - ux * ezn;
  const nz = ux * eyn - uy * exn;

  const useUpright = Math.abs(uy) >= 0.82;
  const east = useUpright ? -ezn : eyn;
  const north = useUpright ? -nz : ny;

  const screenAngle = getScreenOrientationAngle();
  const rawMagneticDeg = normalizeAngle(Math.atan2(east, north) * RAD_TO_DEG + screenAngle);
  const headingDeg = applyDeclination
    ? normalizeAngle(rawMagneticDeg + declinationDeg)
    : rawMagneticDeg;

  const beta = Math.asin(Math.max(-1, Math.min(1, uy))) * RAD_TO_DEG;
  const gamma = Math.atan2(-ux, uz) * RAD_TO_DEG;
  const tiltDeg = Math.min(90, Math.hypot(beta, gamma));
  const isLevel = Math.abs(beta) <= 15 && Math.abs(gamma) <= 15;

  return {
    headingDeg,
    rawMagneticDeg,
    isAbsolute: true,
    source: 'mag-accel',
    accuracyDeg: null,
    betaDeg: beta,
    gammaDeg: gamma,
    tiltDeg,
    isLevel,
  };
};

