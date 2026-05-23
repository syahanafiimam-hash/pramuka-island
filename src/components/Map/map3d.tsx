"use client";

import React, {useState, useEffect, Suspense, useMemo, useCallback} from "react";
import {Canvas} from "@react-three/fiber"
import { OrbitControls, PerspectiveCamera, Stars, Center} from "@react-three/drei";
import * as THREE from "three";
import { motion, AnimatePresence } from "framer-motion";
import { Box, ChevronRight, ChevronLeft, Eye, EyeOff, List, Globe, Wind, Loader2, Sliders, Layers } from "lucide-react";



interface PointCloudProps {
    id: string;
    url: string;
    active: boolean;
    density: number;
    onDataLoaded: (id: string, count: number, minZ: number, maxZ: number) => void;
    onLoadingChange: (id: string, isLoading: boolean) => void;
}

const PointCloudModel = ({ id, url, active, density, onDataLoaded, onLoadingChange}: PointCloudProps) => {
    const [fullGeoData, setFullGeoData] = useState<{ positions: Float32Array, colors: Float32Array } | null>(null);
    const [zBounds, setZBounds] = useState({ min: 0, max: 0})
    const [hasFetched, setHasFetched] = useState(false);

    useEffect(() => {
        if (!active || hasFetched) return;
        if (fullGeoData) return;

        async function loadXYZFile(){
            setHasFetched(true);
            onLoadingChange(id, true);
            try {
                const res  = await fetch(url);
                const text = await res.text();
                const lines = text.split('\n')
                    .filter(l => l.trim() && !l.startsWith('#'));

                const parsed: [number, number, number][] = [];

                let minX = Infinity, maxX= -Infinity,
                    minY = Infinity, maxY = -Infinity, 
                    minZ = Infinity, maxZ = -Infinity;

                for (const line of lines) {
                    const parts = line.trim().split(/\s+/);
                    if (parts.length < 3) continue;
                    const [x, y, z] = parts.map(Number);
                    if ([x, y, z].some(isNaN)) continue;
                    parsed.push([x, y, z]);
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
                }


                    const count     = parsed.length;
                    const scale     = 20 / (Math.max(maxX-minX, maxY-minY, maxZ-minZ) || 1);
                    const centerX   = (minX + maxX) / 2;
                    const centerY   = (minY + maxY) / 2;
                    const centerZ   = (minZ + maxZ) / 2;

                    const centeredPositions = new Float32Array(count * 3);
                    let finalMinY = Infinity, finalMaxY = -Infinity;

                    parsed.forEach(([x, y, z], i) => {
                        centeredPositions[i*3]   = (x - centerX) * scale;
                        centeredPositions[i*3+1] = (z - centerZ) * scale; // Z → Y Three.js
                        centeredPositions[i*3+2] = -(y - centerY) * scale;
                        const h = centeredPositions[i*3+1];
                        if (h < finalMinY) finalMinY = h;
                        if (h > finalMaxY) finalMaxY = h;
                    });

                    // Warna elevation — sama seperti sebelumnya
                    const colors    = new Float32Array(count * 3);
                    const color1    = new THREE.Color("#081d58");
                    const color2    = new THREE.Color("#1d91c0");
                    const color3    = new THREE.Color("#7fcdbb");
                    const color4    = new THREE.Color("#ffffd9");
                    const tempColor = new THREE.Color();

                    for (let i = 0; i < count; i++) {
                        const height = centeredPositions[i*3+1];
                        const t = finalMaxY === finalMinY ? 0
                            : Math.max(0, Math.min(1, (height - finalMinY) / (finalMaxY - finalMinY)));

                        if (t < 0.33)      tempColor.lerpColors(color1, color2, t / 0.33);
                        else if (t < 0.66) tempColor.lerpColors(color2, color3, (t - 0.33) / 0.33);
                        else               tempColor.lerpColors(color3, color4, (t - 0.66) / 0.34);

                        colors[i*3] = tempColor.r; colors[i*3+1] = tempColor.g; colors[i*3+2] = tempColor.b;
                    }

                    setFullGeoData({ positions: centeredPositions, colors });
                    setZBounds({ min: minZ, max: maxZ });

                } catch (error) {
                    console.error(`Gagal load XYZ (${id}):`, error);
                } finally {
                    onLoadingChange(id, false);
                }
            }

            loadXYZFile();
                }, [active, hasFetched, id, url]);
            

    const displayData = useMemo(() => {
        if (!fullGeoData) return null;
        const { positions, colors } = fullGeoData;
        const reducedCount = Math.floor((positions.length / 3) / density);
        const newPos = new Float32Array(reducedCount * 3);
        const newCol = new Float32Array(reducedCount * 3);

        let pIndex = 0;
        for (let i = 0; i < positions.length; i += 3 * density) {
            newPos[pIndex] = positions[i];
            newPos[pIndex+1] = positions[i+1];
            newPos[pIndex+2] = positions[i+2];
            newCol[pIndex]   = colors[i];   
            newCol[pIndex+1] = colors[i+1]; 
            newCol[pIndex+2] = colors[i+2];
            pIndex += 3;
        }
        return { positions: newPos, colors: newCol, count: reducedCount };
    }, [fullGeoData, density]);

    useEffect(() => {
        if (displayData){
            onDataLoaded(id, displayData.count, zBounds.min, zBounds.max);
        }
    }, [displayData, zBounds, id, onDataLoaded]);

    if (!active || !displayData) return null;

    return (
        <points frustumCulled={false}>
            <bufferGeometry
                key={`${id}-${displayData.count}`}
                onUpdate={(self) => self.computeBoundingSphere()}
            >

                <bufferAttribute
                    attach="attributes-position"
                    args={[displayData.positions,3]}
                    itemSize={3}
                />

                <bufferAttribute
                    attach="attributes-color"
                    args={[displayData.positions,3]}
                    itemSize={3}
                />
            </bufferGeometry>
            <pointsMaterial
                vertexColors={true}
                transparent={false}
                depthWrite={true}
                sizeAttenuation={true}
                size={0.08}
            />
        </points>
    );
};

const Mapping3D = () => {
    const [mounted, setMounted] = useState(false);
    const [isPanelOpen, setIsPanelOpen] = useState(true);

    const [activeLayers, setActiveLayers] = useState({
        tes: true,
        tes2: false,
        grid: true,
    });

    const [pointDensity, setPointDensity] = useState<number>(4);

    const [layerStats, setLayerStats] = useState<Record<string, { count: number, minZ: number, maxZ: number }>>({});
    const [loadingLayers, setLoadingLayers] = useState<Record<string, boolean>>({});

    const isAnyLoading = Object.values(loadingLayers).some(status => status === true);

    const engineStats = useMemo(() => {
    if (isAnyLoading) return { 
      points: "Loading...", 
      status: "Parsing Data", 
      statusColor: "text-primary bg-primary/10" 
    };
    
    let totalPoints = 0;
    let absoluteMinZ = Infinity;
    let absoluteMaxZ = -Infinity;
    let activeCloudCount = 0;

    if (activeLayers.tes && layerStats['tabularasa']) {
      totalPoints += layerStats['tabularasa'].count;
      absoluteMinZ = Math.min(absoluteMinZ, layerStats['tabularasa'].minZ);
      absoluteMaxZ = Math.max(absoluteMaxZ, layerStats['tabularasa'].maxZ);
      activeCloudCount++;
    }
    if (activeLayers.tes2 && layerStats['tes2']) {
      totalPoints += layerStats['tes2'].count;
      absoluteMinZ = Math.min(absoluteMinZ, layerStats['tes2'].minZ);
      absoluteMaxZ = Math.max(absoluteMaxZ, layerStats['tes2'].maxZ);
      activeCloudCount++;
    }

    return {
      points: activeCloudCount > 0 ? `${totalPoints.toLocaleString()} pts` : "0 pts",
      status: activeCloudCount > 0 ? "Optimal" : (activeLayers.grid ? "Standby" : "Idle"),
      statusColor: activeCloudCount > 0 
        ? "text-green-500 bg-green-500/10" 
        : "text-yellow-500 bg-yellow-500/10",
      minZ: absoluteMinZ === Infinity ? 0 : absoluteMinZ,
      maxZ: absoluteMaxZ === -Infinity ? 0 : absoluteMaxZ,
      hasActiveCloud: activeCloudCount > 0
    };
  }, [activeLayers, layerStats, isAnyLoading]);

  useEffect(() => { setMounted(true); }, []);

  const handleDataLoaded = useCallback((id: string, count: number, minZ: number, maxZ: number) => {
    setLayerStats(prev => ({ ...prev, [id]: { count, minZ, maxZ } }));
  }, []);

  const handleLoadingChange = useCallback((id: string, isLoading: boolean) => {
    setLoadingLayers(prev => ({ ...prev, [id]: isLoading }));
  }, []);

  const toggleLayer = (layerName: keyof typeof activeLayers) => {
    setActiveLayers(prev => ({ ...prev, [layerName]: !prev[layerName] }));
  };

  if (!mounted) return (
    <div className="h-screen w-full flex items-center justify-center bg-[#050505]">
       <motion.div 
         animate={{ rotate: 360 }} 
         transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
       >
         <Globe className="text-primary w-10 h-10 opacity-20" />
       </motion.div>
    </div>
  );

  return (
    <section className="relative h-screen w-full overflow-hidden bg-white dark:bg-darklight pt-24">
      
      {/* Spacer untuk navbar */}
      <div className="absolute top-0 left-0 w-full h-24 bg-white dark:bg-secondary z-40 border-b border-gray-100 dark:border-white/5" />

      {/* INDIKATOR LOADING */}
      {isAnyLoading && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[50] 
                        flex flex-col items-center gap-3 bg-black/60 backdrop-blur-md 
                        px-6 py-4 rounded-2xl border border-white/10">
          <Loader2 className="text-primary w-8 h-8 animate-spin" />
          <span className="text-white text-xs font-bold tracking-widest uppercase">
            Decrypting Point Cloud...
          </span>
        </div>
      )}

      {/* 3D SCENE */}
      <div className="absolute top-24 bottom-0 left-0 right-0 z-0 cursor-move">
        <Canvas 
          frameloop="demand" 
          dpr={[1, 2]} 
          gl={{ antialias: false, logarithmicDepthBuffer: true }}
        >
          <color attach="background" args={["#050505"]} />
          <PerspectiveCamera makeDefault position={[15, 15, 15]} near={0.1} far={1000} />
          <OrbitControls 
            makeDefault enableDamping dampingFactor={0.1} 
            />
          <ambientLight intensity={0.5} />
          <pointLight position={[10, 10, 10]} intensity={1.5} />
          
          <Suspense fallback={null}>
            <Center>
              {activeLayers.grid && (
                <gridHelper args={[30, 30, "#1e1e1e", "#121212"]} position={[0, -2, 0]} />
              )}
              
              <PointCloudModel 
                id="tabularasa"
                url="/data/sample-pointcloud.xyz"
                active={activeLayers.tes} 
                density={pointDensity}
                onDataLoaded={handleDataLoaded}
                onLoadingChange={handleLoadingChange}
              />
              
              <PointCloudModel 
                id="poso"
                url="/data"
                active={activeLayers.tes2} 
                density={pointDensity}
                onDataLoaded={handleDataLoaded}
                onLoadingChange={handleLoadingChange}
              />
            </Center>
            <Stars radius={100} depth={50} count={3000} factor={4} fade speed={1} />
          </Suspense>
        </Canvas>
      </div>

      <motion.div
        animate={{ x: isPanelOpen ? 0 : 345 }}
        className="absolute top-[120px] left-6 bottom-10 w-[360px] z-[1] flex pointer-events-none h-[calc(100vh-160px)]"
    >
     <div className="flex-1 bg-white/90 dark:bg-gray-900/95 backdrop-blur-xl border border-gray-200 dark:border-white/10 rounded-[2.5rem] shadow-2xl p-8 flex flex-col pointer-events-auto overflow-hidden">

        {/* Header */}
        <div className="mb-6 shrink-0">
            <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tighter uppercase flex items-center gap-3">
                <Box className="text-primary" /> 3D<span className="text-primary">Data</span>
            </h2>
            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-2 flex items-center gap-2">
                <Layers size={12} /> Multiple Survey Data
            </p>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto pr-2">

            {/* Layer Tabularasa */}
            <div className={`rounded-3xl border p-4 transition-all ${activeLayers.tes ? "bg-primary/5 border-primary/20" : "bg-gray-50 dark:bg-white/5 border-gray-100 dark:border-white/5"}`}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => toggleLayer("tes")} disabled={isAnyLoading}
                            className={`p-2.5 rounded-2xl transition-all ${activeLayers.tes ? "bg-primary text-white shadow-lg shadow-primary/30" : "bg-gray-200 dark:bg-white/10 text-gray-400"} ${isAnyLoading ? "opacity-50 cursor-not-allowed" : ""}`}>
                            {activeLayers.tes ? <Eye size={16} /> : <EyeOff size={16} />}
                        </button>
                        <div>
                            <h4 className="text-[11px] font-black text-gray-900 dark:text-white uppercase tracking-tight">Tabularasa Shipwreck</h4>
                            <span className="text-[9px] text-gray-500 font-bold">Wreck Site 1</span>
                        </div>
                    </div>
                    <Wind size={16} className={`${activeLayers.tes ? "text-primary" : "text-gray-400"} opacity-50`} />
                </div>
            </div>

            {/* Layer Poso */}
            <div className={`rounded-3xl border p-4 transition-all ${activeLayers.tes2 ? "bg-primary/5 border-primary/20" : "bg-gray-50 dark:bg-white/5 border-gray-100 dark:border-white/5"}`}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => toggleLayer("tes2")} disabled={isAnyLoading}
                            className={`p-2.5 rounded-2xl transition-all ${activeLayers.tes2 ? "bg-primary text-white shadow-lg shadow-primary/30" : "bg-gray-200 dark:bg-white/10 text-gray-400"} ${isAnyLoading ? "opacity-50 cursor-not-allowed" : ""}`}>
                            {activeLayers.tes2 ? <Eye size={16} /> : <EyeOff size={16} />}
                        </button>
                        <div>
                            <h4 className="text-[11px] font-black text-gray-900 dark:text-white uppercase tracking-tight">Poso Shipwreck</h4>
                            <span className="text-[9px] text-gray-500 font-bold">Wreck Site 2</span>
                        </div>
                    </div>
                    <Wind size={16} className={`${activeLayers.tes2 ? "text-primary" : "text-gray-400"} opacity-50`} />
                </div>
            </div>

            {/* Render Quality */}
            <div className="mt-6 border-t border-gray-200 dark:border-white/10 pt-4">
                <div className="flex items-center gap-2 mb-3">
                    <Sliders size={14} className="text-gray-400" />
                    <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Render Quality</span>
                </div>
                <div className="flex gap-2 bg-gray-100 dark:bg-black/30 p-1.5 rounded-2xl">
                    {[{ label: "Low", value: 10 }, { label: "Med", value: 4 }, { label: "High", value: 1 }].map(p => (
                        <button key={p.label} onClick={() => setPointDensity(p.value)}
                            disabled={isAnyLoading || !engineStats.hasActiveCloud}
                            className={`flex-1 py-2 rounded-xl text-[10px] font-bold uppercase transition-all ${pointDensity === p.value ? "bg-white dark:bg-gray-800 text-primary shadow-sm" : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"}`}>
                            {p.label}
                        </button>
                    ))}
                </div>
            </div>

        </div>
    </div>

    {/* Tombol buka/tutup */}
    <div className="flex flex-col justify-center ml-2 pointer-events-auto">
        <button onClick={() => setIsPanelOpen(!isPanelOpen)}
            className="w-10 h-24 bg-primary rounded-2xl flex items-center justify-center text-white shadow-xl transition-all active:scale-95">
            {isPanelOpen ? <ChevronLeft size={24} /> : <ChevronRight size={24} />}
        </button>
    </div>
    </motion.div>

    {/* Panel kanan bawah — Engine Diagnostics */}
    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
    className="absolute bottom-10 right-20 z-[1000] pointer-events-none">
    <div className="bg-white/90 dark:bg-gray-900/95 backdrop-blur-xl border border-gray-200 dark:border-white/10 rounded-[2rem] shadow-2xl p-6 w-64 pointer-events-auto">

        <h5 className="text-[10px] font-black text-gray-400 uppercase mb-5 tracking-[0.2em] flex items-center gap-2">
            <List size={14} className="text-primary" /> Engine Diagnostics
        </h5>

        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-tight">System Status</span>
                <AnimatePresence mode="wait">
                    <motion.span key={engineStats.status}
                        initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}
                        className={`text-[9px] font-black px-2 py-1 rounded-lg italic ${engineStats.statusColor}`}>
                        {engineStats.status}
                    </motion.span>
                </AnimatePresence>
            </div>
            <div className="flex justify-between items-center">
                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-tight">Active Points</span>
                <motion.span animate={{ color: engineStats.hasActiveCloud ? "#3b82f6" : "#6b7280" }}
                    className="text-[10px] font-black italic">
                    {engineStats.points}
                </motion.span>
            </div>
            <div className="w-full h-1 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden">
                <motion.div animate={{
                    width: engineStats.hasActiveCloud && !isAnyLoading ? "100%" : (isAnyLoading ? "60%" : "30%"),
                    backgroundColor: isAnyLoading ? "#3b82f6" : (engineStats.hasActiveCloud ? "#10b981" : "#eab308"),
                }} className="h-full" />
            </div>
        </div>

        {/* Color ramp legend */}
        <AnimatePresence>
            {engineStats.hasActiveCloud && !isAnyLoading && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="mt-5 border-t border-gray-100 dark:border-white/10 pt-4 overflow-hidden">
                    <span className="text-[9px] text-gray-400 font-bold uppercase tracking-widest mb-3 block text-center">Depth Scale (Z-Axis)</span>
                    <div className="flex items-center justify-center gap-4">
                        <div className="w-4 h-32 rounded-full shadow-inner border border-white/10"
                            style={{ background: "linear-gradient(to top, #081d58, #1d91c0, #7fcdbb, #ffffd9)" }} />
                        <div className="flex flex-col justify-between h-32 py-1">
                            <span className="text-[11px] font-mono font-bold text-gray-700 dark:text-gray-300">{engineStats.maxZ.toFixed(2)} m</span>
                            <span className="text-[11px] font-mono font-bold text-gray-500">{((engineStats.minZ + engineStats.maxZ) / 2).toFixed(2)} m</span>
                            <span className="text-[11px] font-mono font-bold text-gray-700 dark:text-gray-300">{engineStats.minZ.toFixed(2)} m</span>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>    

        </div>
    </motion.div>
  </section>
  );
};

export default Mapping3D;
