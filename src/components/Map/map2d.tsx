"use client";

import { MapContainer, TileLayer, Marker, Popup, GeoJSON, ScaleControl } from 'react-leaflet';
import L from 'leaflet';
import { useState, useEffect, useRef } from 'react';
import { FeatureCollection } from 'geojson';
import { BASEMAPS, BasemapKey } from '@/lib/basemaps';
import { Beaker } from 'lucide-react';

interface WreckSites {
    id: number;
    name: string;
    position: [number, number];
    depth: string;
    type: string;
}

const WRECK_SITES: WreckSites[] = [
    { id: 1, name: 'Poso Wreck', position: [-5.7380, 106.6082], depth: '12m', type: 'Cargo' },
    { id: 2, name: 'Tabularasa Wreck', position: [-5.7450, 106.6075], depth: '18m', type: 'Fishing Vessel' },
    { id: 3, name: 'Survey Base Point', position: [-5.7407, 106.6080], depth: 'varies', type: 'Reference' },
];

function fixLeafletIcon() {
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
        iconRetinaUrl: '/leaflet/marker-icon-2x.png',
        iconUrl: '/leaflet/market-icon.png',
        shadowUrl: '/leaflet/market.shadow.png',
    });
}

function bathymetryColor(value: number, minVal: number, maxVal: number): string | null{
    if(value === undefined || isNaN(value) || value === 0) return null;

    const range = maxVal - minVal;
    if (range === 0) return 'rgba(100, 149, 237, 0.85)';

    const pct = (value - minVal) / range;

    let r = 0, g = 0, b = 0;

     if (pct < 0.2) {
        // Sangat dalam — biru sangat tua hampir hitam
        r = 0;
        g = Math.round(pct * 5 * 50);
        b = Math.round(50 + pct * 5 * 80);
    } else if (pct < 0.4) {
        // Dalam — biru tua
        const t = (pct - 0.2) * 5;
        r = 0;
        g = Math.round(50 + t * 80);
        b = Math.round(130 + t * 80);
    } else if (pct < 0.6) {
        // Sedang — biru
        const t = (pct - 0.4) * 5;
        r = Math.round(t * 30);
        g = Math.round(130 + t * 70);
        b = Math.round(210 - t * 30);
    } else if (pct < 0.8) {
        // Dangkal — cyan ke hijau kebiruan
        const t = (pct - 0.6) * 5;
        r = Math.round(30 + t * 50);
        g = Math.round(200 + t * 30);
        b = Math.round(180 - t * 100);
    } else {
        // Sangat dangkal / hampir permukaan — hijau kekuningan
        const t = (pct - 0.8) * 5;
        r = Math.round(80 + t * 120);
        g = Math.round(230 - t * 30);
        b = Math.round(80 - t * 40);
    }

    return `rgba(${r}, ${g}, ${b}, 0.88)`;
}

async function loadGMRTRaster(
    map: L.Map,
    layerRef: React.MutableRefObject<any>,
    setLoading: (v: boolean) => void,
    setError: (v: string | null) => void
    ) {
    // Jangan load ulang kalau sudah ada
    if (layerRef.current) return;

    setLoading(true);
    setError(null);

    try {
    // Dynamic import — package ini tidak bisa di-SSR
    // @ts-ignore
    const parseGeoraster = (await import('georaster')).default;
    // @ts-ignore
    const GeoRasterLayer = (await import('georaster-layer-for-leaflet')).default;

    console.log('[GMRT] Mengambil file raster...');
    const response = await fetch('/data/GMRT.tif');
    if (!response.ok) throw new Error(`HTTP ${response.status}: Gagal mengambil GMRT.tif`);

    const arrayBuffer = await response.arrayBuffer();
    console.log(`[GMRT] File diunduh: ${(arrayBuffer.byteLength / 1024 / 1024).toFixed(1)} MB`);

    const georaster = await parseGeoraster(arrayBuffer);
    console.log('[GMRT] Metadata raster:', {
      width: georaster.width,
      height: georaster.height,
      noDataValue: georaster.noDataValue,
      mins: georaster.mins,
      maxs: georaster.maxs,
      projection: georaster.projection,
    });

    const minVal = georaster.mins[0];
    const maxVal = georaster.maxs[0];

    const layer = new GeoRasterLayer({
      georaster,
      opacity: 0.85,
      resolution: 256, // resolusi render — naikkan ke 512 untuk lebih detail (lebih lambat)
      pixelValuesToColorFn: (values: number[]) => {
        const v = values[0];
        // Skip nodata dan nilai tidak valid
        if (
          v === georaster.noDataValue ||
          v === undefined ||
          isNaN(v) ||
          v === 0
        ) return null;

        return bathymetryColor(v, minVal, maxVal);
      },
    });

    layer.addTo(map);
    layerRef.current = layer;

    const bounds = layer.getBounds();
    if (bounds.isValid()) {
        map.fitBounds(bounds, {padding: [60, 60], maxZoom: 16});
    }

    console.log('[GMRT] Layer raster berhasil ditambahkan ke peta ✓');
    setLoading(false);

  } catch (err: any) {
    console.error('[GMRT] Gagal load raster:', err);
    setError(err.message ?? 'Gagal memuat GMRT.tif');
    setLoading(false);
  }
}


// Komponen helper — dipanggil setelah MapContainer selesai inisialisasi
const MapReadyHandler = ({ onReady }: { onReady: (map: L.Map) => void }) => {
  const { useMap } = require('react-leaflet');
  const map = useMap();
  useEffect(() => {
    if (map) onReady(map);
  }, [map, onReady]);
  return null;
};

// Tangkap props cdnReady dari file page.tsx sebelumnya
export default function MapComponent({ cdnReady }: { cdnReady?: boolean }) {
    const mapRef = useRef<L.Map | null>(null);
    const rasterLayerRef = useRef<any>(null);
    const [geoData, setGeoData] = useState<FeatureCollection | null>(null);
    const [rasterLoading, setRasterLoading] = useState(false);
    const [rasterError, setRasterError] = useState<string | null>(null);
    const [activeBasemap, setActiveBasemap] = useState<BasemapKey>("satellite");

    const center: [number, number] = [-5.7407, 106.6080];

    const customIcon = new L.Icon({
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
    });

    useEffect(() => {
        fixLeafletIcon();

        fetch('/data/survey-area.geojson')
            .then((res) => {
                if(!res.ok) throw new Error('GeoJSON not Found: ${res.status}');
                return res.json();
            })
            .then((data: FeatureCollection) => setGeoData(data))
            .catch((err) => console.error('GeoJSON error:', err));

        if (rasterLayerRef.current){
            rasterLayerRef.current.bringToFront();
        }

    }, [activeBasemap]); // Mengunci trigger eksekusi murni pada perubahan status cdnReady

    
    return (
        <div className="relative w-full h-full">

            <div
                className="absolute top-4 right-3 z-[1000]
                            bg-white dark:bg-gray-900 rounded-xl
                            shadow-lg p-3 min-w-[130px]"
                >
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500
                                mb-2 uppercase tracking-widest">
                    Basemap
                </p>
                {(Object.entries(BASEMAPS) as [BasemapKey, (typeof BASEMAPS)[BasemapKey]][]).map(
                    ([key, bm]) => (
                    <button
                        key={key}
                        onClick={() => setActiveBasemap(key)}
                        className={`w-full text-left text-sm px-3 py-1.5 rounded-lg mb-1
                                    transition-colors duration-200 ${
                                    activeBasemap === key
                                        ? 'bg-blue-600 text-white font-semibold'
                                        : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                                    }`}
                    >
                        {bm.label}
                    </button>
                    )
                )}
                </div>

            {/* Loading indicator raster */}
            {rasterLoading && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[10000]
                            bg-slate-900/90 text-white text-xs font-bold
                            px-4 py-2 rounded-full shadow-lg backdrop-blur-sm">
                ⏳ Memuat data batimetri GMRT...
            </div>
            )}

            {/* Error indicator */}
            {rasterError && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[10000]
                            bg-red-900/90 text-white text-xs font-bold
                            px-4 py-2 rounded-full shadow-lg">
                ❌ {rasterError}
            </div>
            )}

            <MapContainer 
                center={center}
                zoom={14}
                style={{ height: '100%', width: '100%' }}
                ref={(map) => { if (map) mapRef.current = map; }}
                minZoom={10}
                maxZoom={18}
                maxBounds={[
                    [-6.1, 106.3],
                    [-5.2, 107.0],
                ]}
                maxBoundsViscosity={0.8}
            >

                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org">OpenStreetMap</a>'
                    url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
                /> 

                <TileLayer
                    key={activeBasemap}
                    url={BASEMAPS[activeBasemap].url}
                    attribution={BASEMAPS[activeBasemap].attribution}
                    maxZoom={BASEMAPS[activeBasemap].maxZoom}
                />

                {/* Handler: dipanggil tepat setelah peta siap → load raster */}
                <MapReadyHandler
                    onReady={(map) => 
                    loadGMRTRaster(map, rasterLayerRef, setRasterLoading, setRasterError)}
                />

                {/* Boundary GeoJSON */}
                {geoData && (
                    <GeoJSON
                    key={JSON.stringify(geoData)}
                    data={geoData}
                    style={{
                        color: '#FFD700',
                        weight: 2,
                        fillOpacity: 0,
                        dashArray: '6, 4',
                    }}
                    onEachFeature={(feature, layer) => {
                        if (!feature.properties?.name) return;
                        layer.bindPopup(`
                        <div style="font-family:sans-serif; padding:4px">
                            <strong style="color:#1B3A5C">${feature.properties.name}</strong>
                            <p style="color:#666; font-size:12px; margin-top:4px">
                            Data kedalaman dari GMRT.tif
                            </p>
                        </div>
                        `);
                    }}
                    />
                )}

                {geoData && (
                    <GeoJSON
                        key={JSON.stringify(geoData)}
                        data={geoData}
                        style={{
                            color: '#FFD700',
                            weight: 2, 
                            fillOpacity: 0,
                            dashArray: '6, 4',
                        }}
                        onEachFeature={(feature,layer)=>{
                            if (!feature.properties!.name) return;
                            layer.bindTooltip(feature.properties.name, {
                                permanent: false,
                                direction: 'center',
                                className: 'bg-slate-900 text-white text-xs font-bold px-2 py-1 rounded',
                            });
                            layer.bindPopup(`
                                <div style="font-family:sans-serif; padding:4px">
                                <strong style="color:#1B3A5C">${feature.properties.name}</strong>
                                <p style="color:#666; font-size:12px; margin-top:4px">
                                    Area boundary Survey - data kedalaman dari GMRT.tif
                                </p>
                            </div>
                        `);
                    }}
                />
                )}

                {WRECK_SITES.map((site) => (
                    <Marker key={site.id} position={site.position} icon={customIcon}>
                        <Popup>
                            <div style={{ minWidth: '160px', fontFamily: 'sans-serif' }}>
                                <p style={{ fontWeight: 'bold', marginBottom: '4px', color: '#1B3A5C' }}>{site.name}</p>
                                <p> Jenis: {site.type}</p>
                                <p> Kedalaman: {site.depth}</p>
                            </div>
                        </Popup>
                    </Marker>
                ))}
                <ScaleControl position="bottomleft" imperial={false} />
            </MapContainer>
        </div>
    );
}