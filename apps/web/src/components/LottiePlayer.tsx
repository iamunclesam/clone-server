"use client";

import { Lottie } from "lottie-react";

interface LottiePlayerProps {
  src: string | object;
  className?: string;
  loop?: boolean;
  autoplay?: boolean;
}

export default function LottiePlayer({
  src,
  className = "",
  loop = true,
  autoplay = true,
}: LottiePlayerProps) {
  return (
    <Lottie
      src={src}
      loop={loop}
      autoplay={autoplay}
      className={className}
    />
  );
}
