import React from "react";
import Image from "next/image";
import Link from "next/link";
import { conferences, intermissions } from "../../../app/api/data";

const Historical = () => {
  return (
    <>
      <main className='pt-32 pb-16 min-h-[70vh]'>
        <h1 className="text-4xl font-bold text-center">
          Shipwreck Historical Records
        </h1>
      </main>
    </>
  );
};

export default Historical;
