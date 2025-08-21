"use client";

import { Suspense } from "react";
import Provider from "./Provider";
import ShaderBackground from "@/components/shader-background";
import Header from "@/components/header";

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Provider>
      <ShaderBackground>
        <Header />
        <Suspense fallback={<div className="min-h-screen bg-black" />}>
          {children}
        </Suspense>
      </ShaderBackground>
    </Provider>
  );
}
