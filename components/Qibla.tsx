import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Loader2,
  MapPin,
  Navigation,
  ChevronLeft,
  Map as MapIcon,
  RefreshCcw,
  AppIcon,
  KaabaIcon,
  Compass as CompassIcon,
  Sun,
  Info,
  X,
  Check,
  Target,
  Layers,
  RotateCcw,
  Camera,
  Volume2,
  VolumeX,
} from './Icons';
import { useApp } from '../contexts/AppContext';
import { PortalSheet } from './PortalOverlay';
import compassStoneDialImg from '../src/assets/images/compass_stone_dial_1795957682173.jpg';
import {
  KAABA_COORDS,
  calculateQiblaBearing,
  calculateDistanceToKaabaKm,
  getCardinalLabelTr,
  getMagneticDeclinationDeg,
  destinationPoint,
  generateGeodesicPathToKaaba,
  getSolarGuidance,
  extractCompassSampleFromOrientationEvent,
  extractCompassSampleFromQuaternion,
  extractCompassSampleFromMagAccel,
  normalizeAngle,
  shortestSignedAngleDiff,
  CompassSample,
} from '../services/qiblaService';

interface QiblaProps {
  onBack: () => void;
}

type QiblaMode = 'compass' | 'map' | 'sun';
type MapLayerType = 'satellite' | 'street';
type SensorStatus =
  | 'initializing'
  | 'needs-sensor-permission'
  | 'permission-denied'
  | 'active-absolute'
  | 'active-relative'
  | 'unavailable';

interface AbsoluteOrientationSensorLike {
  quaternion?: [number, number, number, number];
  start: () => void;
  stop: () => void;
  addEventListener: (type: string, listener: (e?: unknown) => void) => void;
  removeEventListener: (type: string, listener: (e?: unknown) => void) => void;
}

interface Vector3SensorLike {
  x?: number | null;
  y?: number | null;
  z?: number | null;
  start: () => void;
  stop: () => void;
  addEventListener: (type: string, listener: (e?: unknown) => void) => void;
  removeEventListener: (type: string, listener: (e?: unknown) => void) => void;
}

const ALIGN_TOLERANCE_DEG = 3.5;

export const Qibla: React.FC<QiblaProps> = ({ onBack }) => {
  const { location: appLocation, refreshLocation, openLocationPicker, vibrationEnabled, registerBackHandler } = useApp();

  const [mode, setMode] = useState<QiblaMode>('compass');
  const [showCalibrationSheet, setShowCalibrationSheet] = useState(false);

  useEffect(() => {
    return registerBackHandler('qibla-calibration-sheet', () => {
      if (showCalibrationSheet) {
        setShowCalibrationSheet(false);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showCalibrationSheet]);
  const [applyDeclination, setApplyDeclination] = useState(true);

  // Allow user to refine exact building/room coordinates on the map
  const [pinnedCoords, setPinnedCoords] = useState<{ latitude: number; longitude: number } | null>(
    null
  );

  useEffect(() => {
    setPinnedCoords(null);
  }, [appLocation.coords?.latitude, appLocation.coords?.longitude]);

  const effectiveCoords = useMemo(() => {
    if (pinnedCoords) return pinnedCoords;
    return appLocation.coords;
  }, [pinnedCoords, appLocation.coords]);

  const lat = effectiveCoords?.latitude ?? 41.0082;
  const lon = effectiveCoords?.longitude ?? 28.9784;
  const hasCoords = Boolean(effectiveCoords);

  const qiblaAngle = useMemo(() => calculateQiblaBearing(lat, lon), [lat, lon]);
  const distanceKm = useMemo(() => calculateDistanceToKaabaKm(lat, lon), [lat, lon]);
  const declinationDeg = useMemo(() => getMagneticDeclinationDeg(lat, lon), [lat, lon]);

  // Compass telemetry state (throttled updates; dial rotation itself is direct DOM at 60fps)
  const [sensorStatus, setSensorStatus] = useState<SensorStatus>('initializing');
  const [sensorSourceLabel, setSensorSourceLabel] = useState<string>('Sensör aranıyor');
  const [compassAccuracyDeg, setCompassAccuracyDeg] = useState<number | null>(null);
  const [displayHeading, setDisplayHeading] = useState<number>(0);
  const [isAligned, setIsAligned] = useState<boolean>(false);
  const [isLevel, setIsLevel] = useState<boolean>(true);
  const [tiltDeg, setTiltDeg] = useState<number>(0);

  // Refs for jitter-free 60fps direct DOM rotation without CSS transitions fighting rAF
  const dialRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const unwrappedHeadingRef = useRef<number>(0);
  const targetHeadingRef = useRef<number>(0);
  const hasFirstSampleRef = useRef<boolean>(false);
  const latestTiltRef = useRef<{ beta: number; gamma: number; tiltDeg: number; isLevel: boolean }>({
    beta: 0,
    gamma: 0,
    tiltDeg: 0,
    isLevel: true,
  });
  const previousAlignedRef = useRef<boolean>(false);
  const lastNearVibrateRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);
  const manualDetachRef = useRef<(() => void) | null>(null);
  const activeMapLayerRef = useRef<MapLayerType>('satellite');

  // Sun mode state
  const [sunNow, setSunNow] = useState<Date>(() => new Date());
  const [sunDialReference, setSunDialReference] = useState<'sun' | 'shadow' | 'north'>('sun');

  useEffect(() => {
    if (mode !== 'sun' && mode !== 'compass') return;
    setSunNow(new Date());
    const interval = setInterval(() => setSunNow(new Date()), mode === 'sun' ? 1000 : 30000);
    return () => clearInterval(interval);
  }, [mode]);

  const solar = useMemo(
    () => getSolarGuidance(lat, lon, qiblaAngle, sunNow),
    [lat, lon, qiblaAngle, sunNow]
  );

  // AR camera & alignment chime toggles
  const [arEnabled, setArEnabled] = useState(false);
  const [arError, setArError] = useState<string | null>(null);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const arVideoRef = useRef<HTMLVideoElement | null>(null);
  const arStreamRef = useRef<MediaStream | null>(null);
  const chimeCtxRef = useRef<AudioContext | null>(null);
  const chimeEnabledRef = useRef(true);

  useEffect(() => {
    chimeEnabledRef.current = chimeEnabled;
  }, [chimeEnabled]);

  const playAlignmentChime = useCallback(() => {
    if (!chimeEnabledRef.current || typeof window === 'undefined') return;
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      if (!chimeCtxRef.current || chimeCtxRef.current.state === 'closed') {
        chimeCtxRef.current = new Ctor();
      }
      const ctx = chimeCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      [659.25, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.36);
      });
    } catch {
      // Audio playback blocked or unsupported
    }
  }, []);

  useEffect(() => {
    return () => {
      try {
        void chimeCtxRef.current?.close();
      } catch {
        // Ignore cleanup failure
      }
    };
  }, []);

  useEffect(() => {
    const stopStream = () => {
      if (arStreamRef.current) {
        arStreamRef.current.getTracks().forEach((t) => t.stop());
        arStreamRef.current = null;
      }
      if (arVideoRef.current) {
        arVideoRef.current.srcObject = null;
      }
    };

    if (!arEnabled || mode !== 'compass') {
      stopStream();
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setArError('Bu cihazda kamera desteği bulunamadı.');
      setArEnabled(false);
      return;
    }

    let cancelled = false;
    setArError(null);

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        arStreamRef.current = stream;
        if (arVideoRef.current) {
          arVideoRef.current.srcObject = stream;
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const errName = (err as { name?: string })?.name || '';
        setArError(
          errName === 'NotAllowedError'
            ? 'Kamera izni verilmedi. Tarayıcı/uygulama ayarlarından kamera iznini açabilirsiniz.'
            : 'Arka kamera başlatılamadı.'
        );
        setArEnabled(false);
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [arEnabled, mode]);

  // Map mode state & refs
  const [mapLayer, setMapLayer] = useState<MapLayerType>('satellite');
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const geodesicLineRef = useRef<L.Polyline | null>(null);
  const localRayHaloRef = useRef<L.Polyline | null>(null);
  const localRayRef = useRef<L.Polyline | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const handleSample = useCallback((sample: CompassSample) => {
    if (!hasFirstSampleRef.current) {
      hasFirstSampleRef.current = true;
      unwrappedHeadingRef.current = sample.headingDeg;
    }
    targetHeadingRef.current = sample.headingDeg;
    latestTiltRef.current = {
      beta: sample.betaDeg,
      gamma: sample.gammaDeg,
      tiltDeg: sample.tiltDeg,
      isLevel: sample.isLevel,
    };

    if (sample.accuracyDeg !== null) {
      setCompassAccuracyDeg(sample.accuracyDeg);
    }

    if (sample.isAbsolute) {
      setSensorStatus('active-absolute');
      setSensorSourceLabel(
        sample.source === 'ios'
          ? 'Manyetik Pusula Sensörü'
          : sample.source === 'sensor-api'
            ? 'Mutlak Yönelim Sensörü'
            : sample.source === 'mag-accel'
              ? 'Manyetometre + İvmeölçer'
              : 'Mutlak Manyetik Sensör'
      );
    }
  }, []);

  // Multi-pipeline absolute compass engine with 1.6s grace window before declaring relative/unavailable
  const attachCompassListeners = useCallback(() => {
    const cleanupFns: Array<() => void> = [];
    let receivedAbsolute = false;
    let receivedQuaternion = false;
    let sawRelativeOnly = false;
    let permissionBlocked = false;

    const onAbsoluteOrientation = (event: Event) => {
      const sample = extractCompassSampleFromOrientationEvent(
        event as DeviceOrientationEvent,
        declinationDeg,
        applyDeclination,
        true
      );
      if (!sample) return;
      receivedAbsolute = true;
      handleSample(sample);
    };

    const onStandardOrientation = (event: DeviceOrientationEvent) => {
      const iosHeading = (event as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      const isNativeAbsolute =
        event.absolute === true ||
        (typeof iosHeading === 'number' && !Number.isNaN(iosHeading));

      if (!isNativeAbsolute) {
        if (typeof event.alpha === 'number') {
          sawRelativeOnly = true;
        }
        return;
      }

      const sample = extractCompassSampleFromOrientationEvent(
        event,
        declinationDeg,
        applyDeclination,
        false
      );
      if (!sample) return;
      receivedAbsolute = true;
      handleSample(sample);
    };

    // 1. W3C Generic Sensor API: AbsoluteOrientationSensor
    const AbsSensorCtor = (
      window as unknown as {
        AbsoluteOrientationSensor?: new (opts?: { frequency?: number }) => AbsoluteOrientationSensorLike;
      }
    ).AbsoluteOrientationSensor;

    if (typeof AbsSensorCtor === 'function') {
      try {
        const sensor = new AbsSensorCtor({ frequency: 30 });
        const onReading = () => {
          if (!sensor.quaternion) return;
          receivedAbsolute = true;
          receivedQuaternion = true;
          const sample = extractCompassSampleFromQuaternion(
            sensor.quaternion,
            declinationDeg,
            applyDeclination
          );
          handleSample(sample);
        };
        const onSensorError = (ev?: unknown) => {
          const errName = (ev as { error?: { name?: string } })?.error?.name;
          if (errName === 'NotAllowedError' || errName === 'SecurityError') {
            permissionBlocked = true;
          }
          try {
            sensor.stop();
          } catch {
            // ignore
          }
        };
        sensor.addEventListener('reading', onReading);
        sensor.addEventListener('error', onSensorError);
        sensor.start();
        cleanupFns.push(() => {
          sensor.removeEventListener('reading', onReading);
          sensor.removeEventListener('error', onSensorError);
          try {
            sensor.stop();
          } catch {
            // ignore
          }
        });
      } catch {
        // Fall through to Magnetometer + Accelerometer and DeviceOrientation events
      }
    }

    // 2. Gyroscope-free W3C Magnetometer + Accelerometer fusion fallback
    const MagCtor = (
      window as unknown as {
        Magnetometer?: new (opts?: { frequency?: number }) => Vector3SensorLike;
      }
    ).Magnetometer;
    const AccelCtor = (
      window as unknown as {
        Accelerometer?: new (opts?: { frequency?: number }) => Vector3SensorLike;
      }
    ).Accelerometer;

    if (typeof MagCtor === 'function' && typeof AccelCtor === 'function') {
      try {
        const magSensor = new MagCtor({ frequency: 20 });
        const accelSensor = new AccelCtor({ frequency: 20 });
        let latestMag: [number, number, number] | null = null;
        let latestAccel: [number, number, number] | null = null;

        const tryEmitMagAccel = () => {
          if (receivedQuaternion || !latestMag || !latestAccel) return;
          const sample = extractCompassSampleFromMagAccel(
            latestMag,
            latestAccel,
            declinationDeg,
            applyDeclination
          );
          if (!sample) return;
          receivedAbsolute = true;
          handleSample(sample);
        };

        const onMagReading = () => {
          if (
            typeof magSensor.x === 'number' &&
            typeof magSensor.y === 'number' &&
            typeof magSensor.z === 'number'
          ) {
            latestMag = [magSensor.x, magSensor.y, magSensor.z];
            tryEmitMagAccel();
          }
        };
        const onAccelReading = () => {
          if (
            typeof accelSensor.x === 'number' &&
            typeof accelSensor.y === 'number' &&
            typeof accelSensor.z === 'number'
          ) {
            latestAccel = [accelSensor.x, accelSensor.y, accelSensor.z];
            tryEmitMagAccel();
          }
        };
        const onFusionError = (ev?: unknown) => {
          const errName = (ev as { error?: { name?: string } })?.error?.name;
          if (errName === 'NotAllowedError' || errName === 'SecurityError') {
            permissionBlocked = true;
          }
          try {
            magSensor.stop();
            accelSensor.stop();
          } catch {
            // ignore
          }
        };

        magSensor.addEventListener('reading', onMagReading);
        accelSensor.addEventListener('reading', onAccelReading);
        magSensor.addEventListener('error', onFusionError);
        accelSensor.addEventListener('error', onFusionError);
        magSensor.start();
        accelSensor.start();

        cleanupFns.push(() => {
          magSensor.removeEventListener('reading', onMagReading);
          accelSensor.removeEventListener('reading', onAccelReading);
          magSensor.removeEventListener('error', onFusionError);
          accelSensor.removeEventListener('error', onFusionError);
          try {
            magSensor.stop();
            accelSensor.stop();
          } catch {
            // ignore
          }
        });
      } catch {
        // Ignore if unavailable
      }
    }

    // 3. Unconditional deviceorientationabsolute listener (some browsers omit 'ondeviceorientationabsolute' prop)
    window.addEventListener('deviceorientationabsolute', onAbsoluteOrientation, true);
    cleanupFns.push(() =>
      window.removeEventListener('deviceorientationabsolute', onAbsoluteOrientation, true)
    );

    // 4. Standard deviceorientation listener (handles iOS webkitCompassHeading and event.absolute === true)
    window.addEventListener('deviceorientation', onStandardOrientation, true);
    cleanupFns.push(() =>
      window.removeEventListener('deviceorientation', onStandardOrientation, true)
    );

    // 5. Grace window: only mark unavailable/relative after 1.6s if no absolute reading arrived
    const timeoutId = setTimeout(() => {
      if (receivedAbsolute) return;
      if (permissionBlocked) {
        setSensorStatus('permission-denied');
        setSensorSourceLabel('Cihaz sensör izni engelli');
      } else if (sawRelativeOnly) {
        setSensorStatus('active-relative');
        setSensorSourceLabel('Yalnızca göreceli hareket sensörü aktif');
      } else {
        setSensorStatus('unavailable');
        setSensorSourceLabel('Manyetik pusula sensörü yok');
      }
    }, 1600);
    cleanupFns.push(() => clearTimeout(timeoutId));

    return () => {
      cleanupFns.forEach((fn) => fn());
    };
  }, [applyDeclination, declinationDeg, handleSample]);

  // Triggered on user tap (iOS permission prompt or Android Chrome retry)
  const activateCompassFromGesture = async () => {
    const devOrient = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof devOrient?.requestPermission === 'function') {
      try {
        const response = await devOrient.requestPermission();
        if (response === 'granted') {
          setSensorStatus('initializing');
          manualDetachRef.current?.();
          manualDetachRef.current = attachCompassListeners();
        } else {
          setSensorStatus('permission-denied');
          setSensorSourceLabel('Pusula izni verilmedi');
        }
      } catch {
        setSensorStatus('permission-denied');
        setSensorSourceLabel('Pusula izni alınamadı');
      }
      return;
    }

    setSensorStatus('initializing');
    setSensorSourceLabel('Sensör bağlanıyor');
    manualDetachRef.current?.();
    manualDetachRef.current = attachCompassListeners();
  };

  // Compass lifecycle & 60fps direct-DOM smoothing loop
  useEffect(() => {
    if (mode !== 'compass' || !hasCoords) return;

    hasFirstSampleRef.current = false;
    previousAlignedRef.current = false;

    const devOrient =
      typeof DeviceOrientationEvent !== 'undefined'
        ? (DeviceOrientationEvent as unknown as {
            requestPermission?: () => Promise<'granted' | 'denied'>;
          })
        : null;

    let detachListeners: (() => void) | undefined;

    if (devOrient && typeof devOrient.requestPermission === 'function') {
      setSensorStatus('needs-sensor-permission');
      setSensorSourceLabel('Pusula sensörü izni bekleniyor');
    } else if (typeof window === 'undefined') {
      setSensorStatus('unavailable');
      setSensorSourceLabel('Cihazda pusula sensörü yok');
    } else {
      setSensorStatus('initializing');
      setSensorSourceLabel('Sensör bağlanıyor');
      detachListeners = attachCompassListeners();
    }

    let rafId = 0;
    const tick = (now: number) => {
      const currentWrapped = normalizeAngle(unwrappedHeadingRef.current);
      const target = targetHeadingRef.current;
      const delta = shortestSignedAngleDiff(target, currentWrapped);

      // Exponential smoothing with zero 360->0 wrap spin
      unwrappedHeadingRef.current += delta * 0.14;
      const smoothedMod = normalizeAngle(unwrappedHeadingRef.current);

      if (dialRef.current) {
        dialRef.current.style.transform = `rotate3d(0, 0, 1, ${-unwrappedHeadingRef.current}deg)`;
      }

      const { beta, gamma, tiltDeg: latestTilt, isLevel: latestLevel } = latestTiltRef.current;
      if (bubbleRef.current) {
        // Map +/-35 deg tilt to +/-14px bubble offset inside the level ring
        const bx = Math.max(-14, Math.min(14, (gamma / 35) * 14));
        const by = Math.max(-14, Math.min(14, (beta / 35) * 14));
        bubbleRef.current.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
      }

      const diffFromQibla = Math.abs(shortestSignedAngleDiff(qiblaAngle, smoothedMod));
      const alignedNow = hasFirstSampleRef.current && diffFromQibla <= ALIGN_TOLERANCE_DEG;

      // Haptics & optional chime on lock & near-target
      if (alignedNow && !previousAlignedRef.current) {
        previousAlignedRef.current = true;
        if (vibrationEnabled && navigator.vibrate) {
          navigator.vibrate([65, 40, 65]);
        }
        playAlignmentChime();
      } else if (!alignedNow && previousAlignedRef.current) {
        previousAlignedRef.current = false;
      } else if (
        vibrationEnabled &&
        navigator.vibrate &&
        hasFirstSampleRef.current &&
        !alignedNow &&
        diffFromQibla < 15 &&
        now - lastNearVibrateRef.current > 650
      ) {
        navigator.vibrate(10);
        lastNearVibrateRef.current = now;
      }

      // Throttle React text/badge updates (~12Hz) so SVG dial never stutters
      if (now - lastUiSyncRef.current > 85) {
        lastUiSyncRef.current = now;
        setDisplayHeading(smoothedMod);
        setIsAligned(alignedNow);
        setIsLevel(latestLevel);
        setTiltDeg(Math.round(latestTilt));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (detachListeners) detachListeners();
      manualDetachRef.current?.();
      manualDetachRef.current = null;
    };
  }, [mode, hasCoords, qiblaAngle, vibrationEnabled, attachCompassListeners, playAlignmentChime]);

  // --- MAP MODE (Leaflet Geodesic Street & Satellite View) ---
  useEffect(() => {
    if (mode !== 'map' || !hasCoords || !mapContainerRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [lat, lon],
      zoom: 18,
      zoomControl: false,
      attributionControl: false,
    });
    leafletMapRef.current = map;

    const getTileUrl = (layer: MapLayerType) =>
      layer === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tiles = L.tileLayer(getTileUrl(mapLayer), { maxZoom: 19 }).addTo(map);
    tileLayerRef.current = tiles;
    activeMapLayerRef.current = mapLayer;

    const kaabaIcon = L.divIcon({
      className: '',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      html: `<div style="width:34px;height:34px;border-radius:10px;background:#171916;border:2px solid #CEB57E;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.4);">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#CEB57E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M4 9.5h16" />
          <path d="M14 20v-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5" />
        </svg>
      </div>`,
    });

    const userIcon = L.divIcon({
      className: '',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:999px;background:rgba(16,185,129,0.22);display:flex;align-items:center;justify-content:center;">
        <div style="width:14px;height:14px;border-radius:999px;background:#10b981;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>
      </div>`,
    });

    L.marker([KAABA_COORDS.latitude, KAABA_COORDS.longitude], { icon: kaabaIcon }).addTo(map);

    const geodesicPts = generateGeodesicPathToKaaba(lat, lon, 72);
    geodesicLineRef.current = L.polyline(geodesicPts, {
      color: '#CEB57E',
      weight: 2.5,
      opacity: 0.85,
      dashArray: '6 6',
    }).addTo(map);

    const rayEnd = destinationPoint(lat, lon, qiblaAngle, 1.5);
    localRayHaloRef.current = L.polyline([[lat, lon], rayEnd], {
      color: '#10b981',
      weight: 10,
      opacity: 0.22,
    }).addTo(map);
    localRayRef.current = L.polyline([[lat, lon], rayEnd], {
      color: '#10b981',
      weight: 3.5,
      opacity: 0.95,
    }).addTo(map);

    const userMarker = L.marker([lat, lon], { icon: userIcon, draggable: true }).addTo(map);
    userMarkerRef.current = userMarker;

    userMarker.on('dragend', () => {
      const pos = userMarker.getLatLng();
      setPinnedCoords({ latitude: pos.lat, longitude: pos.lng });
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      setPinnedCoords({ latitude: e.latlng.lat, longitude: e.latlng.lng });
    });

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      leafletMapRef.current = null;
      userMarkerRef.current = null;
      geodesicLineRef.current = null;
      localRayHaloRef.current = null;
      localRayRef.current = null;
      tileLayerRef.current = null;
    };
  }, [mode, hasCoords]);

  // Update map tile layer without destroying map instance
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || mode !== 'map' || activeMapLayerRef.current === mapLayer) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const url =
      mapLayer === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    tileLayerRef.current = L.tileLayer(url, { maxZoom: 19 }).addTo(map);
    activeMapLayerRef.current = mapLayer;
  }, [mapLayer, mode]);

  // Update pin & geodesic lines smoothly when coords change inside Map mode
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || mode !== 'map') return;

    userMarkerRef.current?.setLatLng([lat, lon]);
    const geodesicPts = generateGeodesicPathToKaaba(lat, lon, 72);
    geodesicLineRef.current?.setLatLngs(geodesicPts);
    const rayEnd = destinationPoint(lat, lon, qiblaAngle, 1.5);
    localRayHaloRef.current?.setLatLngs([[lat, lon], rayEnd]);
    localRayRef.current?.setLatLngs([[lat, lon], rayEnd]);
  }, [lat, lon, qiblaAngle, mode]);

  const focusBuildingOnMap = () => {
    leafletMapRef.current?.flyTo([lat, lon], 18, { duration: 0.65 });
  };

  const fitFullKaabaPathOnMap = () => {
    const map = leafletMapRef.current;
    if (!map) return;
    const bounds = L.latLngBounds([
      [lat, lon],
      [KAABA_COORDS.latitude, KAABA_COORDS.longitude],
    ]);
    map.fitBounds(bounds, { padding: [36, 36] });
  };

  if (appLocation.loading && !appLocation.coords) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-warm-200 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <AppIcon icon={Loader2} className="animate-spin mb-2.5 text-emerald-600 dark:text-emerald-400" sizeName="lg" />
        <span className="text-xs font-medium">Kıble açısı hesaplanıyor</span>
      </div>
    );
  }

  const signedDiff = shortestSignedAngleDiff(qiblaAngle, displayHeading);
  const absTurnDeg = Math.round(Math.abs(signedDiff));
  const turnGuidance = isAligned
    ? 'Kıble yönüne hizalandı'
    : signedDiff > 0
      ? `${absTurnDeg}° sağa dönün`
      : `${absTurnDeg}° sola dönün`;

  const sunDialRotationDeg =
    sunDialReference === 'sun'
      ? -solar.sunAzimuthDeg
      : sunDialReference === 'shadow'
        ? -solar.shadowAzimuthDeg
        : 0;

  const formattedDeclination = `${declinationDeg >= 0 ? '+' : ''}${declinationDeg.toFixed(1)}°`;
  const formattedDistance = `${Math.round(distanceKm).toLocaleString('tr-TR')} km`;

  const renderSolarActionHint = () => {
    if (!solar.isDaylight) {
      const sunriseText = solar.sunrise
        ? solar.sunrise.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
        : '—';
      return `Güneş şu an ufkun altında (Güneş doğuşu: ${sunriseText}). Gece vakti uydu haritası ile duvar/sokak hizalaması yapabilirsiniz.`;
    }
    const refAngle =
      sunDialReference === 'shadow'
        ? solar.qiblaRelativeToShadowDeg
        : solar.qiblaRelativeToSunDeg;
    const absAngle = Math.round(Math.abs(refAngle));
    const side = refAngle >= 0 ? 'sağınızda' : 'solunuzda';
    if (sunDialReference === 'shadow') {
      return absAngle <= 3
        ? 'Dik bir cismin gölgesinin ucu doğrudan Kıble yönünü gösteriyor.'
        : `Dik bir cismin gölge yönüne baktığınızda ${absAngle}° ${side} Kıble yer alır.`;
    }
    if (sunDialReference === 'sun') {
      return absAngle <= 3
        ? 'Yüzünüzü Güneşe döndüğünüzde tam karşınız Kıble yönüdür.'
        : `Yüzünüzü Güneşe döndüğünüzde ${absAngle}° ${side} Kıble yer alır.`;
    }
    return `Kuzey referansına göre Güneş ${Math.round(solar.sunAzimuthDeg)}°, Kıble ${Math.round(qiblaAngle)}° yönündedir.`;
  };

  return (
    <div className="flex flex-col h-full bg-warm-200 dark:bg-slate-950 overflow-hidden relative">
      {/* Compact Top Header */}
      <header
        className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-50 sticky top-0"
        style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
      >
        <div className="w-[88px] flex items-center shrink-0">
          <button
            onClick={onBack}
            aria-label="Geri"
            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
          >
            <AppIcon icon={ChevronLeft} sizeName="md" />
          </button>
        </div>

        <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate text-center flex-1 px-1">
          Kıble Bulucu
        </h2>

        <div className="w-[88px] flex items-center justify-end gap-0.5 shrink-0">
          <button
            onClick={() => setShowCalibrationSheet(true)}
            aria-label="Pusula Kalibrasyonu ve Bilgi"
            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
          >
            <AppIcon icon={Info} size={18} />
          </button>
          <button
            onClick={() => {
              setPinnedCoords(null);
              refreshLocation();
            }}
            aria-label="Konumu güncelle"
            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
          >
            <AppIcon icon={RefreshCcw} size={18} />
          </button>
        </div>
      </header>

      {/* Location + Segmented Mode Strip */}
      <div className="px-4 pt-3 pb-2 shrink-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() =>
              openLocationPicker({
                subtitle: 'Kıble açısı için il ve ilçe seçin',
                reason: appLocation.issue,
                highlightSearch: Boolean(appLocation.issue),
              })
            }
            className="min-h-[40px] px-3 rounded-[10px] limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 active:scale-[0.98] transition-all min-w-0"
          >
            <AppIcon icon={Navigation} size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate max-w-[175px]">
              {pinnedCoords ? 'Haritada Seçilen Nokta' : appLocation.name}
            </span>
          </button>

          <div className="text-right text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
            <span>{qiblaAngle.toFixed(1)}° {getCardinalLabelTr(qiblaAngle)}</span>
            <span className="mx-1.5 opacity-45" aria-hidden="true">·</span>
            <span>{formattedDistance}</span>
          </div>
        </div>

        {/* 3-Mode Selector */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-warm-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          {[
            { id: 'compass' as QiblaMode, label: 'Pusula', icon: CompassIcon },
            { id: 'map' as QiblaMode, label: 'Harita', icon: MapIcon },
            { id: 'sun' as QiblaMode, label: 'Güneş', icon: Sun },
          ].map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setMode(tab.id)}
                className={`min-h-[40px] px-2 rounded-[8px] flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-warm-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-sm border border-slate-200/70 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <AppIcon icon={tab.icon} size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        {/* Fallback Location Guidance Strip when GPS was denied/disabled */}
        {hasCoords && appLocation.isFallback && appLocation.error && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800/60">
            <span className="text-[11px] font-medium text-amber-950 dark:text-amber-100 leading-snug">
              Konum alınamadı — geçici olarak {appLocation.name} açısı kullanılıyor.
            </span>
            <button
              type="button"
              onClick={() =>
                openLocationPicker({
                  reason: appLocation.issue ?? 'position_unavailable',
                  subtitle: 'Kıble açısı için il ve ilçe seçin',
                  highlightSearch: true,
                })
              }
              className="min-h-[34px] px-2.5 rounded-[7px] bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all"
            >
              Şehir Seç
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {!hasCoords && appLocation.error ? (
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="bg-warm-50 dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xs text-center space-y-4">
            <AppIcon icon={MapPin} sizeName="xl" className="mx-auto text-rose-600 dark:text-rose-400" />
            <div>
              <p className="font-display text-lg font-medium text-slate-900 dark:text-slate-100 mb-1">
                Konum Alınamadı
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {appLocation.error}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={refreshLocation}
                className="w-full min-h-[44px] bg-warm-200 dark:bg-slate-800 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                Tekrar Dene
              </button>
              <button
                onClick={() =>
                  openLocationPicker({
                    reason: appLocation.issue ?? 'position_unavailable',
                    subtitle: 'Kıble açısı için il ve ilçe seçin',
                    highlightSearch: true,
                  })
                }
                className="w-full min-h-[44px] bg-emerald-600 text-white rounded-xl text-xs font-medium"
              >
                Şehir Seç
              </button>
            </div>
          </div>
        </div>
      ) : mode === 'compass' ? (
        <div className="flex-1 flex flex-col items-center px-4 pb-4 pt-1 min-h-0 overflow-y-auto no-scrollbar">
          {/* AR & Chime Toolbar + Level Guidance */}
          <div className="w-full max-w-xs shrink-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setArError(null);
                  setArEnabled((v) => !v);
                }}
                className={`min-h-[36px] px-3 rounded-[8px] border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  arEnabled
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <AppIcon icon={Camera} size={14} />
                <span>{arEnabled ? 'Pusulaya Dön' : 'AR Kamera'}</span>
              </button>

              <button
                type="button"
                onClick={() => setChimeEnabled((v) => !v)}
                className={`min-h-[36px] px-3 rounded-[8px] border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  chimeEnabled
                    ? 'bg-warm-50 dark:bg-slate-900 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                    : 'bg-warm-100 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <AppIcon icon={chimeEnabled ? Volume2 : VolumeX} size={14} />
                <span>{chimeEnabled ? 'Sesli İkaz Açık' : 'Sesli İkaz Kapalı'}</span>
              </button>
            </div>

            {arError && (
              <div className="px-3 py-2 rounded-[8px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 text-center">
                {arError}
              </div>
            )}

            <div className="min-h-[20px] flex items-center justify-center">
              {sensorStatus === 'active-absolute' && !isLevel && !arEnabled && (
                <div className="flex items-center justify-center gap-1.5 text-xs text-amber-700 dark:text-amber-300 font-medium py-0.5">
                  <AppIcon icon={Target} size={13} />
                  <span>Daha net ölçüm için telefonu yere paralel tutun ({tiltDeg}°)</span>
                </div>
              )}
            </div>
          </div>

          {arEnabled ? (
            /* AR Camera Qibla HUD Overlay */
            <div className="shrink-0 my-auto w-full max-w-xs py-2">
              <div
                className={`relative w-full h-[272px] rounded-[16px] overflow-hidden bg-slate-950 border-2 transition-colors shadow-xl ${
                  isAligned ? 'border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.45)]' : 'border-slate-700'
                }`}
              >
                <video
                  ref={arVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-slate-950/50 via-transparent to-slate-950/70 pointer-events-none" />

                {/* Top HUD */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between text-[11px] font-mono text-white">
                  <span className="px-2 py-1 rounded-[6px] bg-slate-950/75 backdrop-blur-sm">
                    Yön: {Math.round(displayHeading)}°
                  </span>
                  <span className="px-2 py-1 rounded-[6px] bg-slate-950/75 backdrop-blur-sm text-gold-300">
                    Kıble: {Math.round(qiblaAngle)}°
                  </span>
                </div>

                {/* Center Alignment Reticle */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <div
                    className={`w-24 h-24 rounded-full border-2 flex flex-col items-center justify-center transition-all ${
                      isAligned
                        ? 'bg-emerald-600/35 border-emerald-300 scale-105'
                        : 'bg-slate-950/35 border-white/55'
                    }`}
                  >
                    <AppIcon
                      icon={KaabaIcon}
                      size={28}
                      className={isAligned ? 'text-white' : 'text-gold-300'}
                    />
                    <span className="text-[11px] font-semibold text-white mt-1">
                      {isAligned ? 'Hizalandı' : signedDiff > 0 ? `Sağa ${absTurnDeg}°` : `Sola ${absTurnDeg}°`}
                    </span>
                  </div>
                </div>

                {/* Bottom Hint */}
                <div className="absolute bottom-3 inset-x-3 text-center">
                  <span className="inline-block px-3 py-1 rounded-full bg-slate-950/75 backdrop-blur-sm text-[11px] font-medium text-white">
                    {isAligned ? 'Kıble yönüne bakıyorsunuz' : 'Kamerayı ok yönüne doğru çevirin'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Center Architectural Compass Dial */
            <div className="shrink-0 my-auto flex items-center justify-center w-full pt-5 pb-4 relative">
            <div
              className="relative"
              style={{ width: 'min(66vw, 264px)', height: 'min(66vw, 264px)' }}
            >
              {/* Fixed Top Reference Pointer */}
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 flex flex-col items-center z-30 pointer-events-none">
                <div
                  className={`w-0 h-0 border-l-[6px] border-r-[6px] border-t-[9px] border-l-transparent border-r-transparent transition-colors duration-200 ${
                    isAligned
                      ? 'border-t-emerald-600 dark:border-t-emerald-400'
                      : 'border-t-slate-700 dark:border-t-slate-300'
                  }`}
                />
              </div>

              {/* Outer Alignment Ring */}
              <div
                className={`absolute -inset-2.5 rounded-full border-2 transition-colors duration-200 pointer-events-none ${
                  isAligned
                    ? 'border-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.3)]'
                    : 'border-slate-300/80 dark:border-slate-800'
                }`}
              />

              {/* Rotating Dial (60fps direct-DOM unwrapped transform, NO CSS transition fighting rAF) */}
              <div
                ref={dialRef}
                className="absolute inset-0 will-change-transform rounded-full overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-900 shadow-lg"
                style={{ transform: 'rotate3d(0, 0, 1, 0deg)' }}
              >
                <img
                  src={compassStoneDialImg}
                  alt="Pusula Kadranı"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
                />
                <div className="absolute inset-0 bg-slate-950/45 pointer-events-none" />

                {/* 72 Precision Degree Ticks */}
                {[...Array(72)].map((_, i) => (
                  <div
                    key={i}
                    className="absolute top-0 left-1/2 -translate-x-1/2 origin-bottom h-[50%] pt-1.5 pointer-events-none"
                    style={{ transform: `rotate(${i * 5}deg)` }}
                  >
                    <div
                      className={`w-px ${
                        i % 18 === 0
                          ? 'h-3.5 bg-gold-400'
                          : i % 6 === 0
                            ? 'h-2.5 bg-white/55'
                            : 'h-1 bg-white/20'
                      }`}
                    />
                  </div>
                ))}

                {/* Cardinal Letters */}
                <span className="absolute top-6 left-1/2 -translate-x-1/2 text-xs font-mono font-bold text-rose-400">
                  K
                </span>
                <span className="absolute bottom-5 left-1/2 -translate-x-1/2 text-xs font-mono font-medium text-slate-300">
                  G
                </span>
                <span className="absolute left-5 top-1/2 -translate-y-1/2 text-xs font-mono font-medium text-slate-300">
                  B
                </span>
                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-xs font-mono font-medium text-slate-300">
                  D
                </span>

                {/* Daytime Sun Cross-Check Dot on Dial Perimeter */}
                {solar.isDaylight && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ transform: `rotate(${solar.sunAzimuthDeg}deg)` }}
                  >
                    <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-amber-400/20 border border-amber-300/70 flex items-center justify-center">
                      <AppIcon icon={Sun} size={11} className="text-amber-300" />
                    </div>
                  </div>
                )}

                {/* Qibla Vector & Kaaba Marker */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ transform: `rotate(${qiblaAngle}deg)` }}
                >
                  <div className="absolute top-5 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors ${
                        isAligned
                          ? 'bg-emerald-600 border-emerald-300 text-white shadow-md'
                          : 'bg-slate-900/95 border-gold-400 text-gold-400'
                      }`}
                    >
                      <AppIcon icon={KaabaIcon} size={18} />
                    </div>
                    <div
                      className={`w-0.5 h-14 mt-1 rounded-full ${
                        isAligned ? 'bg-emerald-400' : 'bg-gold-400/85'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Center Spirit-Level (Su Terazisi) */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div
                  className={`w-10 h-10 rounded-full border flex items-center justify-center bg-slate-950/75 backdrop-blur-sm transition-colors ${
                    isLevel ? 'border-emerald-400/60' : 'border-amber-400/70'
                  }`}
                >
                  <div
                    ref={bubbleRef}
                    className={`w-2.5 h-2.5 rounded-full transition-colors ${
                      isLevel ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                </div>
              </div>

              {/* Sensor Status Overlay */}
              {sensorStatus !== 'active-absolute' && (
                <div className="absolute -inset-2 z-40 rounded-[20px] bg-slate-950/92 backdrop-blur-md border border-slate-800/90 flex flex-col items-center justify-center p-4 text-center space-y-2.5 shadow-xl">
                  {sensorStatus === 'initializing' ? (
                    <>
                      <AppIcon icon={Loader2} size={26} className="animate-spin text-emerald-400" />
                      <p className="text-xs font-medium text-slate-200">
                        Pusula sensörü bağlanıyor...
                      </p>
                    </>
                  ) : sensorStatus === 'needs-sensor-permission' ? (
                    <>
                      <AppIcon icon={CompassIcon} size={26} className="text-gold-400" />
                      <p className="text-xs text-slate-200 leading-relaxed max-w-[210px]">
                        Canlı pusula sensörünü başlatmak için dokunun.
                      </p>
                      <button
                        onClick={activateCompassFromGesture}
                        className="min-h-[44px] px-5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold active:scale-95 transition-all"
                      >
                        Pusulayı Başlat
                      </button>
                    </>
                  ) : (
                    <>
                      <AppIcon icon={CompassIcon} size={24} className="text-gold-400" />
                      <p className="text-sm font-semibold text-white leading-snug">
                        Canlı Pusulaya Erişilemedi
                      </p>
                      <p className="text-xs text-slate-300 leading-relaxed max-w-[225px]">
                        {sensorStatus === 'permission-denied'
                          ? 'Cihaz sensör izni kısıtlı veya kapalı görünüyor.'
                          : 'Bu cihazda manyetik pusula sensörü bulunamadı veya yanıt vermiyor.'}
                      </p>
                      <button
                        onClick={() => setMode('map')}
                        className="w-full max-w-[210px] min-h-[44px] px-4 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold active:scale-95 transition-all"
                      >
                        Harita ile Bul
                      </button>
                      <div className="flex items-center justify-center gap-2 pt-0.5">
                        <button
                          onClick={() => setMode('sun')}
                          className="min-h-[40px] px-3 rounded-[8px] bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium whitespace-nowrap"
                        >
                          Güneş ile Bul
                        </button>
                        <button
                          onClick={activateCompassFromGesture}
                          className="min-h-[40px] px-3 rounded-[8px] bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium whitespace-nowrap"
                        >
                          Tekrar Dene
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          )}

          {/* Bottom Precision Readout */}
          <div className="shrink-0 w-full max-w-xs space-y-2">
            <div
              className={`px-4 py-3.5 rounded-[12px] border transition-colors flex items-center justify-between arch-soft-shadow ${
                isAligned
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border-limestone-200/10 text-slate-900 dark:text-slate-100'
              }`}
            >
              <div>
                <span
                  className={`text-[11px] block mb-0.5 ${
                    isAligned ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Cihaz Yönü / Kıble
                </span>
                <div className="font-mono text-xl font-semibold tabular-nums leading-none">
                  <span>{Math.round(displayHeading)}°</span>
                  <span className="mx-1.5 opacity-45">/</span>
                  <span>{Math.round(qiblaAngle)}°</span>
                </div>
              </div>

              <div className="text-right">
                <span
                  className={`text-sm font-semibold block ${
                    isAligned ? 'text-white' : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {isAligned ? 'Elhamdülillah' : turnGuidance}
                </span>
                <span
                  className={`text-[11px] block mt-0.5 ${
                    isAligned ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isAligned
                    ? 'Kıble yönü doğrulandı'
                    : applyDeclination
                      ? `Gerçek Kuzey (${formattedDeclination} sapma)`
                      : 'Manyetik Kuzey modu'}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : mode === 'map' ? (
        /* Mode 2: Interactive Geodesic Street & Satellite Map */
        <div className="flex-1 flex flex-col px-4 pb-4 pt-1 min-h-0 overflow-y-auto no-scrollbar gap-2.5">
          <div className="relative isolate flex-1 min-h-[190px] sm:min-h-[260px] rounded-[14px] overflow-hidden border border-slate-300/80 dark:border-slate-800 bg-slate-900 arch-soft-shadow">
            <div ref={mapContainerRef} className="w-full h-full touch-none z-10" />

            {/* Top-left Layer Switcher (Satellite vs Street) */}
            <div className="absolute top-3 left-3 z-20 flex items-center p-1 rounded-[10px] bg-slate-950/80 backdrop-blur-md border border-white/10">
              <button
                onClick={() => setMapLayer('satellite')}
                className={`min-h-[34px] px-2.5 rounded-[7px] text-xs font-medium whitespace-nowrap transition-colors ${
                  mapLayer === 'satellite' ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:text-white'
                }`}
              >
                Uydu
              </button>
              <button
                onClick={() => setMapLayer('street')}
                className={`min-h-[34px] px-2.5 rounded-[7px] text-xs font-medium whitespace-nowrap transition-colors ${
                  mapLayer === 'street' ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:text-white'
                }`}
              >
                Sokak
              </button>
            </div>

            {/* Top-right Map Focus Actions */}
            <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5 items-end">
              <button
                onClick={focusBuildingOnMap}
                className="min-h-[36px] px-2.5 rounded-[9px] bg-slate-950/80 backdrop-blur-md border border-white/10 text-xs font-medium text-white flex items-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap"
              >
                <AppIcon icon={Target} size={13} className="text-emerald-400" />
                <span>Binama Odaklan</span>
              </button>
              <button
                onClick={fitFullKaabaPathOnMap}
                className="min-h-[36px] px-2.5 rounded-[9px] bg-slate-950/80 backdrop-blur-md border border-white/10 text-xs font-medium text-white flex items-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap"
              >
                <AppIcon icon={Layers} size={13} className="text-gold-400" />
                <span>Kâbe Yolu</span>
              </button>
              {pinnedCoords && (
                <button
                  onClick={() => setPinnedCoords(null)}
                  className="min-h-[36px] px-2.5 rounded-[9px] bg-amber-600/90 backdrop-blur-md text-xs font-medium text-white flex items-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap"
                >
                  <AppIcon icon={RotateCcw} size={12} />
                  <span>Konuma Dön</span>
                </button>
              )}
            </div>
          </div>

          <div className="shrink-0 limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 rounded-[12px] px-4 py-3 arch-soft-shadow">
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Pusula sensörüne ihtiyaç duymadan haritada kendi binanıza dokunun veya işareti sürükleyin; yeşil çizgi doğrudan <strong className="font-semibold text-emerald-700 dark:text-emerald-400">Kıble doğrultusunu ({qiblaAngle.toFixed(1)}°)</strong> gösterir.
            </p>
          </div>
        </div>
      ) : (
        /* Mode 3: Astronomical Sun & Shadow Qibla Alignment */
        <div className="flex-1 flex flex-col px-4 pb-4 pt-1 min-h-0 overflow-y-auto no-scrollbar gap-3">
          {/* Reference Selector: Face Sun / Align Shadow / North */}
          <div className="grid grid-cols-3 gap-1.5 shrink-0">
            {[
              { id: 'sun' as const, label: 'Güneşi Üste Al' },
              { id: 'shadow' as const, label: 'Gölgeyi Üste Al' },
              { id: 'north' as const, label: 'Kuzey Sabit' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setSunDialReference(opt.id)}
                className={`min-h-[40px] px-2 rounded-[9px] text-xs font-medium border whitespace-nowrap transition-colors ${
                  sunDialReference === opt.id
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-warm-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Solar Dial */}
          <div className="shrink-0 my-auto flex items-center justify-center pt-5 pb-2">
            <div
              className="relative"
              style={{ width: 'min(62vw, 246px)', height: 'min(62vw, 246px)' }}
            >
              {/* Fixed Top Aim Notch */}
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
                <div className="w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent border-t-amber-500" />
              </div>

              <div
                className="absolute inset-0 rounded-full border border-slate-300 dark:border-slate-700 bg-slate-900 shadow-lg overflow-hidden transition-transform duration-300"
                style={{ transform: `rotate(${sunDialRotationDeg}deg)` }}
              >
                {/* Cardinal Ring */}
                <span className="absolute top-4 left-1/2 -translate-x-1/2 text-[11px] font-mono text-rose-400 font-semibold">
                  K
                </span>
                <span className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[11px] font-mono text-slate-400">
                  G
                </span>
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">
                  B
                </span>
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">
                  D
                </span>

                {/* Shadow Ray (opposite sun) */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ transform: `rotate(${solar.shadowAzimuthDeg}deg)` }}
                >
                  <div className="absolute top-7 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <span className="text-[10px] font-medium text-slate-300 bg-slate-800 px-1.5 py-0.5 rounded">
                      Gölge
                    </span>
                    <div className="w-0.5 h-12 mt-1 border-l-2 border-dashed border-slate-400/70" />
                  </div>
                </div>

                {/* Sun Vector */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ transform: `rotate(${solar.sunAzimuthDeg}deg)` }}
                >
                  <div className="absolute top-5 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-amber-400/20 border border-amber-300 flex items-center justify-center text-amber-300">
                      <AppIcon icon={Sun} size={16} />
                    </div>
                    <div className="w-0.5 h-12 mt-1 bg-amber-400/80 rounded-full" />
                  </div>
                </div>

                {/* Qibla Vector */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ transform: `rotate(${qiblaAngle}deg)` }}
                >
                  <div className="absolute top-5 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <div className="w-8 h-8 rounded-lg bg-emerald-600 border border-emerald-300 text-white flex items-center justify-center shadow">
                      <AppIcon icon={KaabaIcon} size={16} />
                    </div>
                    <div className="w-0.5 h-14 mt-1 bg-emerald-400 rounded-full" />
                  </div>
                </div>

                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-3 h-3 rounded-full bg-slate-800 border-2 border-gold-400" />
                </div>
              </div>
            </div>
          </div>

          {/* Astronomical Summary Card */}
          <div className="shrink-0 limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 rounded-[12px] p-4 space-y-2.5 arch-soft-shadow">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 border-b border-slate-200/70 dark:border-slate-800 pb-2">
              <span>Güneş: {Math.round(solar.sunAzimuthDeg)}° ({Math.round(solar.sunAltitudeDeg)}° yük.)</span>
              <span>Gölge: {Math.round(solar.shadowAzimuthDeg)}°</span>
            </div>
            <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
              {renderSolarActionHint()}
            </p>
            {!solar.isDaylight && (
              <button
                onClick={() => setMode('map')}
                className="w-full min-h-[40px] rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                Uydu Haritasına Geç
              </button>
            )}
          </div>
        </div>
      )}

      {/* Calibration & Sensor Diagnostics Sheet */}
      <PortalSheet
        isOpen={showCalibrationSheet}
        onClose={() => setShowCalibrationSheet(false)}
        maxWidthClass="max-w-[480px] sm:max-w-[560px]"
        heightClass="max-h-[min(88dvh,calc(var(--vvh,100dvh)-16px))]"
        ariaLabel="Pusula Kalibrasyonu"
      >
        {/* Sticky Header */}
        <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
              Pusula Kalibrasyonu
            </h3>
            <button
              type="button"
              onClick={() => setShowCalibrationSheet(false)}
              aria-label="Kapat"
              className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
            >
              <AppIcon icon={X} sizeName="sm" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-4 text-xs text-slate-700 dark:text-slate-300">
          <div className="p-3.5 rounded-[10px] bg-warm-200/70 dark:bg-slate-800/70 space-y-2 font-mono tabular-nums">
            <div className="flex items-start justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400 font-sans shrink-0">Aktif Sensör</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-right break-words min-w-0">
                {sensorSourceLabel}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400 font-sans shrink-0">Manyetik Sapma</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                {formattedDeclination} (WMM2025)
              </span>
            </div>
            {compassAccuracyDeg !== null && (
              <div className="flex items-start justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400 font-sans shrink-0">Tahmini Hata Payı</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                  ±{compassAccuracyDeg}°
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setApplyDeclination((prev) => !prev)}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[10px] border border-slate-200 dark:border-slate-800 bg-warm-100/70 dark:bg-slate-800/50 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                Manyetik Sapma Düzeltmesi
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block leading-snug mt-0.5">
                Manyetik kuzeyi coğrafi gerçek kuzeye çevirir ({formattedDeclination})
              </span>
            </div>
            <span
              className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                applyDeclination
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-transparent'
              }`}
            >
              <AppIcon icon={Check} size={14} />
            </span>
          </button>

          <div className="space-y-2 leading-relaxed">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              En Doğru Sonuç İçin:
            </p>
            <p>1. Telefonu havada geniş bir <strong>8 (sonsuzluk)</strong> çizerek 5–6 saniye çevirin.</p>
            <p>2. Mıknatıslı telefon kılıfı, hoparlör, kalorifer peteği ve beton demirinden uzaklaşın.</p>
            <p>3. İç mekânda pusula sapıyorsa <strong>Harita</strong> sekmesinden uydu görüntüsüyle evinizin duvarlarına göre kesin kıbleyi bulabilir veya gündüz <strong>Güneş</strong> sekmesiyle doğrulayabilirsiniz.</p>
          </div>
        </div>

        {/* Pinned Bottom Button */}
        <div className="shrink-0 px-5 pt-3 pb-3 border-t border-slate-200/80 dark:border-slate-800 bg-warm-50/95 dark:bg-slate-900/95">
          <button
            type="button"
            onClick={() => setShowCalibrationSheet(false)}
            className="w-full min-h-[44px] rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm active:scale-[0.99] transition-all"
          >
            Anladım
          </button>
        </div>
      </PortalSheet>
    </div>
  );
};
