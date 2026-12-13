"use client";

import { useEffect, useRef, useState } from "react";

export function PriceFlash({
  price,
  formatted,
  className = "",
}: {
  price: number;
  formatted: string;
  className?: string;
}) {
  const prevRef = useRef<number>(price);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    if (price > prevRef.current) {
      setFlash("up");
    } else if (price < prevRef.current) {
      setFlash("down");
    }
    prevRef.current = price;
    const t = setTimeout(() => setFlash(null), 550);
    return () => clearTimeout(t);
  }, [price]);

  return (
    <span
      className={`font-mono-num rounded px-1 py-0.5 transition-colors ${
        flash === "up"
          ? "tick-flash-up text-emerald-300"
          : flash === "down"
            ? "tick-flash-down text-rose-300"
            : ""
      } ${className}`}
    >
      {formatted}
    </span>
  );
}
