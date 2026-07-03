"use client";

import dynamic from "next/dynamic";

const MigrationMap2D = dynamic(() => import("@/components/MigrationMap2D"), {
  ssr: false,
});

export default function Home() {
  return <MigrationMap2D />;
}
