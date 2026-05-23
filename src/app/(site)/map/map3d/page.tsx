import React from "react";
import Mapping3D from "@/components/Map/map3d";
import HeroSub from "@/components/SharedComponent/HeroSub";
import { Metadata } from "next";
import TicketSection from "@/components/Home/TicketSection";
export const metadata: Metadata = {
  title: "OMG-DIVE | 3D Point Cloud",
};

const BlogPage = () => {
    const breadcrumbLinks = [
        { href: "/", text: "Home" },
        { href: "/map3d", text: "3D Point Cloud" },
    ];
    return (
        <>
            
            <Mapping3D />
            <TicketSection/>
        </>
    );
};

export default BlogPage;