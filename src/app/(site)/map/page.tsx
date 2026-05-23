import React from "react";
import MapWrapper from "@/components/Map/MapWrapper";
import HeroSub from "@/components/SharedComponent/HeroSub";
import { Metadata } from "next";
import TicketSection from "@/components/Home/TicketSection";
// 1. Impor komponen Script bawaan Next.js
import Script from "next/script";

export const metadata: Metadata = {
  title: "OMG-DIVE | 2D MAP",
};

const BlogPage = () => {
    const breadcrumbLinks = [
        { href: "/", text: "Home" },
        { href: "/map2d", text: "2D Map" },
    ];
    
    return (
        <>
            {/* 2. DAFTARKAN CDN GEORASTER DI SINI */}
            {/* Memuat fungsi inti parser GeoTIFF sebelum halaman interaktif */}
            
            {/* Memuat layer penghubung ke canvas Leaflet */}
            <Script 
                src="https://unpkg.com/georaster-layer-for-leaflet" 
                strategy="lazyOnload" 
            />
            
            <Script 
                src="https://unpkg.com/georaster" 
                strategy="beforeInteractive" 
            />

            <main className="pt-32">
                {/* relative z-0 sangat PENTING agar peta tidak menutupi menu dropdown header */}
                <div className="relative z-0 w-full h-[calc(100vh-6rem)]">
                    <MapWrapper />
                </div>
            </main>
        </>
    );
};

export default BlogPage;