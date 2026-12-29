import React, { useEffect, useRef, useState } from 'react';
import { loadMapTilerSDK } from '../utils/mapTilerLoader';
import { ExternalLink, Navigation, MapPin, AlertCircle, Key, RefreshCw, LocateFixed } from 'lucide-react';

const BANK_COLORS = {
  'HDFC Bank': '#004c8f',
  'SBI': '#280071',
  'ICICI Bank': '#f58220',
  'Axis Bank': '#97144d',
  'Kotak Mahindra Bank': '#ed1c24',
  'IndusInd Bank': '#8b0000',
  'Federal Bank': '#003366',
  'IDFC FIRST Bank': '#9c1c26',
  'Punjab National Bank': '#a20a1d'
};

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function sanitizeUrl(url) {
  if (!url) return '#';
  const clean = String(url).trim();
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean.replace(/["'<>]/g, '');
  }
  return '#';
}

function getBankColor(bankName) {
  const norm = String(bankName || '').trim();
  for (const [key, color] of Object.entries(BANK_COLORS)) {
    if (norm.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(norm.toLowerCase())) {
      return color;
    }
  }
  return '#006B50';
}

function getCategoryMarkerMeta(branchType) {
  const upper = String(branchType || 'Branch').trim().toUpperCase();
  switch (upper) {
    case 'ATM': return { icon: '🏧', label: 'ATM', accent: '#159B72' };
    case 'CRM': return { icon: '♻️', label: 'CRM', accent: '#B45309' };
    case 'CDM': return { icon: '💵', label: 'CDM', accent: '#92400E' };
    case 'KIOSK': return { icon: '🖥️', label: 'Kiosk', accent: '#0F766E' };
    case 'CSC': return { icon: '🏛️', label: 'CSC', accent: '#7C2D12' };
    case 'E_LOBBY': return { icon: '⚡', label: 'E-Lobby', accent: '#047857' };
    case 'OTHER': return { icon: '📍', label: 'Service Point', accent: '#475569' };
    default: return { icon: '🏦', label: 'Branch', accent: null };
  }
}

function MapTilerMap({
  userCoords,
  branches = [],
  focusedBranch = null,
  onSelectBranch = null,
  onRequestLocation = null,
  radiusKm = 10,
  className = ""
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const fallbackAppliedRef = useRef(false);

  const [sdkStatus, setSdkStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [errorMessage, setErrorMessage] = useState(null);
  const [currentZoom, setCurrentZoom] = useState(12);

  const apiKey = import.meta.env.MAPTILER_API_KEY || import.meta.env.VITE_MAPTILER_API_KEY || '';
  const isKeyConfigured = apiKey && apiKey.trim() !== '' && apiKey !== 'your-maptiler-api-key';
  const [usingOsmFallback, setUsingOsmFallback] = useState(!isKeyConfigured);

  const FALLBACK_OSM_STYLE = {
    version: 8,
    sources: {
      'osm-tiles': {
        type: 'raster',
        tiles: [
          'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
        ],
        tileSize: 256,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
      }
    },
    layers: [
      {
        id: 'osm-tiles-layer',
        type: 'raster',
        source: 'osm-tiles',
        minzoom: 0,
        maxzoom: 19
      }
    ]
  };

  // 1. Initialize Map
  useEffect(() => {
    let isSubscribed = true;

    loadMapTilerSDK()
      .then((maptilersdk) => {
        if (!isSubscribed || !mapContainerRef.current) return;

        if (isKeyConfigured) {
          maptilersdk.config.apiKey = apiKey.trim();
        }

        // Default center: User coordinates or fallback to Kharar/Chandigarh (30.7463, 76.6469)
        const centerLng = userCoords?.lng || 76.6469;
        const centerLat = userCoords?.lat || 30.7463;

        // Clean existing map instance if any
        if (mapInstanceRef.current) {
          try {
            mapInstanceRef.current.remove();
          } catch (e) {
            // ignore cleanup error
          }
        }

        fallbackAppliedRef.current = !isKeyConfigured;
        setUsingOsmFallback(!isKeyConfigured);

        const map = new maptilersdk.Map({
          container: mapContainerRef.current,
          style: isKeyConfigured ? maptilersdk.MapStyle.STREETS : FALLBACK_OSM_STYLE,
          center: [centerLng, centerLat],
          zoom: 12,
          navigationControl: false
        });

        // Add standard navigation & fullscreen controls
        map.addControl(new maptilersdk.NavigationControl(), 'top-right');
        map.addControl(new maptilersdk.FullscreenControl(), 'top-right');

        mapInstanceRef.current = map;

        map.on('load', () => {
          if (isSubscribed) {
            setCurrentZoom(map.getZoom());
            setSdkStatus('ready');
          }
        });

        map.on('zoomend', () => {
          if (isSubscribed) {
            setCurrentZoom(map.getZoom());
          }
        });

        map.on('error', (e) => {
          console.warn('[Map Warning/Notice]:', e);
          // If MapTiler key returns 403 Forbidden or style fails, switch to OSM style ONCE (no loop)
          if (isSubscribed && !fallbackAppliedRef.current) {
            fallbackAppliedRef.current = true;
            setUsingOsmFallback(true);
            try {
              map.setStyle(FALLBACK_OSM_STYLE);
              setSdkStatus('ready');
            } catch (styleErr) {
              console.warn('[Map Fallback Error]:', styleErr);
            }
          }
        });
      })
      .catch((err) => {
        console.warn('[Map SDK Load Notice]:', err);
        if (isSubscribed) {
          setErrorMessage(err.message || 'Unable to connect to map tiles.');
          setSdkStatus('error');
        }
      });

    return () => {
      isSubscribed = false;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch (e) {
          // ignore cleanup
        }
        mapInstanceRef.current = null;
      }
    };
  }, [apiKey, isKeyConfigured]);

  // 2. Update User & Branch Markers when map is ready or branches change
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || sdkStatus !== 'ready' || !window.maptilersdk) return;

    // A. Clear old branch markers safely
    markersRef.current.forEach((item) => {
      try {
        if (item.marker && typeof item.marker.remove === 'function') {
          item.marker.remove();
        } else if (typeof item.remove === 'function') {
          item.remove();
        }
      } catch (e) {
        // ignore
      }
    });
    markersRef.current = [];

    // B. Place or Update User Marker
    if (userMarkerRef.current) {
      try {
        if (typeof userMarkerRef.current.remove === 'function') {
          userMarkerRef.current.remove();
        }
      } catch (e) {
        // ignore
      }
      userMarkerRef.current = null;
    }

    if (userCoords?.lat && userCoords?.lng) {
      const userEl = document.createElement('div');
      userEl.className = 'relative flex items-center justify-center cursor-pointer group';
      userEl.innerHTML = `
        <div class="absolute -inset-2 bg-[#159B72]/20 rounded-full animate-ping"></div>
        <div class="w-8 h-8 rounded-full bg-[#006B50] text-white flex items-center justify-center shadow-lg border-2 border-white font-bold text-xs">
          📍
        </div>
      `;

      const userPopup = new window.maptilersdk.Popup({ offset: 25 }).setHTML(`
        <div class="p-2 text-xs font-sans">
          <p class="font-extrabold text-[#006B50]">Your Detected Location</p>
          <p class="text-slate-600 mt-0.5 text-[11px]">${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}</p>
        </div>
      `);

      userMarkerRef.current = new window.maptilersdk.Marker({ element: userEl })
        .setLngLat([userCoords.lng, userCoords.lat])
        .setPopup(userPopup)
        .addTo(map);
    }

    // C. Place Clustered or Individual Branch Markers
    const bounds = new window.maptilersdk.LngLatBounds();
    let hasPoints = false;

    if (userCoords?.lat && userCoords?.lng) {
      bounds.extend([userCoords.lng, userCoords.lat]);
      hasPoints = true;
    }

    const validBranches = branches.filter((branch) => {
      const lat = Number(branch.latitude);
      const lng = Number(branch.longitude);
      return !isNaN(lat) && !isNaN(lng) && lat >= 6.0 && lat <= 38.0 && lng >= 68.0 && lng <= 98.0;
    });

    // Grid-based marker clustering at lower zoom levels (zoom < 12)
    const shouldCluster = currentZoom < 12 && validBranches.length > 6;
    if (shouldCluster) {
      const cellDeg = currentZoom < 7 ? 1.5 : currentZoom < 9 ? 0.5 : 0.12;
      const clusters = new Map();
      for (const b of validBranches) {
        const lat = Number(b.latitude);
        const lng = Number(b.longitude);
        const key = `${Math.floor(lat / cellDeg)}_${Math.floor(lng / cellDeg)}`;
        if (!clusters.has(key)) clusters.set(key, { lats: [], lngs: [], items: [] });
        const cl = clusters.get(key);
        cl.lats.push(lat);
        cl.lngs.push(lng);
        cl.items.push(b);
      }

      clusters.forEach((cl) => {
        const avgLat = cl.lats.reduce((a, c) => a + c, 0) / cl.lats.length;
        const avgLng = cl.lngs.reduce((a, c) => a + c, 0) / cl.lngs.length;
        bounds.extend([avgLng, avgLat]);
        hasPoints = true;

        if (cl.items.length > 1) {
          const clusterEl = document.createElement('div');
          clusterEl.className = 'cursor-pointer transition-transform hover:scale-110';
          clusterEl.setAttribute('role', 'button');
          clusterEl.setAttribute('aria-label', `${cl.items.length} banking locations cluster`);
          clusterEl.innerHTML = `<div class="w-9 h-9 rounded-full bg-[#006B50] text-white border-2 border-white shadow-lg flex items-center justify-center text-xs font-black">${cl.items.length}</div>`;
          const marker = new window.maptilersdk.Marker({ element: clusterEl })
            .setLngLat([avgLng, avgLat])
            .addTo(map);
          clusterEl.addEventListener('click', () => {
            map.flyTo({ center: [avgLng, avgLat], zoom: Math.min(14, currentZoom + 2), duration: 700 });
          });
          markersRef.current.push({ id: `cluster_${avgLat}_${avgLng}`, marker });
        } else {
          const branch = cl.items[0];
          const lat = Number(branch.latitude);
          const lng = Number(branch.longitude);
          const bankName = branch.bank_name || branch.bankName || branch.bankId || 'Bank';
          const branchName = branch.branch_name || branch.branchName || 'Branch';
          const branchType = branch.branch_type || branch.branchType || 'Branch';
          const catMeta = getCategoryMarkerMeta(branchType);
          const color = catMeta.accent || getBankColor(bankName);
          const singleEl = document.createElement('div');
          singleEl.className = 'cursor-pointer hover:scale-110 transition-transform';
          singleEl.setAttribute('role', 'button');
          singleEl.setAttribute('aria-label', `${bankName} - ${branchName} (${catMeta.label})`);
          singleEl.innerHTML = `<div style="background-color:${color};" class="px-2 py-1 rounded-lg text-white font-black text-[10px] shadow-md border-2 border-white flex items-center gap-1"><span>${catMeta.icon}</span><span class="max-w-[70px] truncate">${escapeHtml(bankName)}</span></div>`;
          const marker = new window.maptilersdk.Marker({ element: singleEl }).setLngLat([lng, lat]).addTo(map);
          singleEl.addEventListener('click', () => { if (onSelectBranch) onSelectBranch(branch); });
          markersRef.current.push({ id: branch.id || branch.branchId || `${lat}_${lng}`, marker, branch });
        }
      });
    } else validBranches.forEach((branch) => {
      const lat = Number(branch.latitude);
      const lng = Number(branch.longitude);
      // Validate coordinates within India bounds
      if (isNaN(lat) || isNaN(lng) || lat < 6.0 || lat > 38.0 || lng < 68.0 || lng > 98.0) return;

      const bankName = branch.bank_name || branch.bankName || branch.bankId || 'Bank';
      const branchName = branch.branch_name || branch.branchName || 'Branch';
      const branchId = branch.id || branch.branchId || `${lat}_${lng}`;
      const branchType = branch.branch_type || branch.branchType || 'Branch';
      const catMeta = getCategoryMarkerMeta(branchType);
      const color = catMeta.accent || getBankColor(bankName);
      const directionsUrl = branch.directionsUrl || `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

      bounds.extend([lng, lat]);
      hasPoints = true;

      const markerEl = document.createElement('div');
      const isFocused = focusedBranch && (focusedBranch.id === branchId || focusedBranch.branchId === branchId);
      markerEl.className = `relative cursor-pointer transition-transform hover:scale-110 active:scale-95 ${isFocused ? 'scale-115 z-30' : ''}`;
      markerEl.id = `map-marker-${escapeHtml(branchId)}`;
      markerEl.setAttribute('role', 'button');
      markerEl.setAttribute('aria-label', `${bankName} - ${branchName} (${catMeta.label})`);
      markerEl.innerHTML = `
        <div style="background-color: ${color};" class="px-2 py-1 rounded-lg text-white font-black text-[10px] shadow-md border-2 ${isFocused ? 'border-amber-300 ring-4 ring-[#006B50]/35' : 'border-white'} flex items-center gap-1">
          <span>${catMeta.icon}</span>
          <span class="max-w-[80px] truncate">${escapeHtml(bankName)}</span>
        </div>
      `;

      const safeDirectionsUrl = sanitizeUrl(directionsUrl);
      const popupContent = `
        <div class="p-3 text-xs font-sans max-w-[240px] text-left">
          <div class="flex items-center gap-1.5 font-black text-slate-900 mb-1">
            <span class="text-sm">${catMeta.icon}</span>
            <span>${escapeHtml(bankName)}</span>
          </div>
          <p class="font-bold text-[#006B50] text-[10px] uppercase tracking-wide">${escapeHtml(catMeta.label)}</p>
          <p class="font-bold text-slate-800 text-[11px]">${escapeHtml(branchName)}</p>
          <p class="text-slate-600 text-[10px] mt-1 leading-snug">${escapeHtml(branch.address || '')}, ${escapeHtml(branch.city || '')} - ${escapeHtml(branch.pincode || '')}</p>
          <div class="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span class="font-extrabold text-emerald-600">${escapeHtml(branch.distanceFormatted || '')}</span>
            <a 
              href="${safeDirectionsUrl}" 
              target="_blank" 
              rel="noopener noreferrer" 
              class="inline-flex items-center gap-1 px-2 py-1 bg-[#006B50] text-white rounded text-[10px] font-bold hover:bg-[#064E3B] transition-colors"
            >
              Directions ↗
            </a>
          </div>
        </div>
      `;

      const popup = new window.maptilersdk.Popup({ offset: 25 }).setHTML(popupContent);

      const marker = new window.maptilersdk.Marker({ element: markerEl })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map);

      markerEl.addEventListener('click', () => {
        if (onSelectBranch) onSelectBranch(branch);
      });

      markersRef.current.push({ id: branchId, marker, popup, branch });
    });

    // D. Fit bounds smoothly
    if (hasPoints) {
      map.fitBounds(bounds, {
        padding: { top: 60, bottom: 60, left: 60, right: 60 },
        maxZoom: 14,
        duration: 1000
      });
    }

    return () => {
      markersRef.current.forEach((item) => {
        try {
          if (item.marker && typeof item.marker.remove === 'function') {
            item.marker.remove();
          }
        } catch (e) {
          // ignore
        }
      });
      markersRef.current = [];
    };
  }, [branches, userCoords, sdkStatus, onSelectBranch, currentZoom, focusedBranch]);

  // 3. React to focusedBranch change (from card click or View on Map)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusedBranch) return;

    const lat = Number(focusedBranch.latitude);
    const lng = Number(focusedBranch.longitude);
    if (isNaN(lat) || isNaN(lng)) return;

    map.flyTo({
      center: [lng, lat],
      zoom: 15,
      essential: true,
      duration: 1200
    });

    const branchId = focusedBranch.id || focusedBranch.branchId;
    const target = markersRef.current.find((m) => m.id === branchId);
    if (target && target.marker) {
      target.marker.togglePopup();
    }
  }, [focusedBranch]);

  // Error state
  if (sdkStatus === 'error') {
    return (
      <div className={`flex flex-col items-center justify-center p-6 text-center rounded-3xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 min-h-[420px] ${className}`}>
        <AlertCircle className="w-10 h-10 text-amber-500 mb-3" />
        <h4 className="font-extrabold text-sm">Map Connection Notice</h4>
        <p className="text-xs text-slate-500 max-w-sm mt-1">{errorMessage || 'Map tiles temporarily unavailable.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 px-4 py-2 bg-[#006B50] hover:bg-[#064E3B] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reload Page</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-md ${className}`}>
      {sdkStatus === 'loading' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs text-white text-xs font-bold">
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/90 border border-slate-700 shadow-lg">
            <div className="w-4 h-4 border-2 border-[#159B72] border-t-transparent rounded-full animate-spin"></div>
            <span>Loading Map...</span>
          </div>
        </div>
      )}

      {/* Map Canvas Container */}
      <div ref={mapContainerRef} className="w-full h-full min-h-[420px]" />

      {/* Map Overlay Badge + Subtle OSM Fallback Indicator */}
      <div className="absolute top-3 left-3 z-10 pointer-events-none flex flex-col items-start gap-1.5">
        <span className="px-3 py-1 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md text-[10px] font-black text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Interactive Map • {branches.length} Locations within {radiusKm} km</span>
        </span>
        {usingOsmFallback && (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50/95 dark:bg-slate-900/90 text-[10px] font-bold text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700/60 shadow-xs">
            OpenStreetMap fallback active
          </span>
        )}
      </div>

      {/* Current Location Control Button */}
      <button
        type="button"
        onClick={() => {
          if (typeof onRequestLocation === 'function') {
            onRequestLocation();
          } else if (mapInstanceRef.current && userCoords?.lat && userCoords?.lng) {
            mapInstanceRef.current.flyTo({ center: [userCoords.lng, userCoords.lat], zoom: 13, duration: 900 });
          }
        }}
        title="Center on my location"
        aria-label="Center map on current location"
        className="absolute bottom-14 right-3 z-10 p-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-[#006B50] hover:bg-[#FAF9F4] shadow-md transition-all cursor-pointer active:scale-95"
      >
        <LocateFixed className="w-4 h-4" />
      </button>
    </div>
  );
}

export default MapTilerMap;
