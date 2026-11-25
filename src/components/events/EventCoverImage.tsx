"use client";

import { useEffect, useState } from "react";
import Image, { ImageProps } from "next/image";

export const DEFAULT_EVENT_IMAGE = "/assets/default-background.png";

type EventCoverImageProps = Omit<ImageProps, "src" | "alt"> & {
  /** The event's image URL (the `flyer` field); empty or missing uses the default image. */
  src?: string | null | undefined;
  alt?: string | undefined;
};

/**
 * An event's cover image. Uses the default campus photo when the event has no image,
 * or when its image fails to load (e.g. a deleted YaleConnect upload).
 */
export default function EventCoverImage({ src, alt, ...props }: EventCoverImageProps) {
  const wanted = src && src.trim() !== "" ? src.trim() : DEFAULT_EVENT_IMAGE;
  const [current, setCurrent] = useState(wanted);

  useEffect(() => setCurrent(wanted), [wanted]);

  return (
    <Image
      {...props}
      src={current}
      alt={alt || "Event cover image"}
      onError={() => {
        if (current !== DEFAULT_EVENT_IMAGE) setCurrent(DEFAULT_EVENT_IMAGE);
      }}
    />
  );
}
