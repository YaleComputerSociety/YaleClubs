"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

/** Shown when an event has no usable image: Cross Campus and Sterling Memorial Library. */
export const DEFAULT_EVENT_IMAGE = "/assets/default-event.webp";

/**
 * Image shapes we know about (width / height):
 * - YaleConnect event photos are made for 2:1 banners (its own listing shows them at 378x189).
 * - Flyers uploaded on YaleClubs are cropped to a square (see AddFlyerSection).
 */
export const EVENT_BANNER_RATIO = 2;

/**
 * How far (as a ratio) an image's shape may differ from its frame and still fill it.
 * 1.1 trims at most ~5% from each edge, so text near an edge isn't cut off.
 */
const FILL_TOLERANCE = 1.1;

/**
 * YaleConnect keeps a cropped copy of every upload next to the original, with "e3_" before
 * the file name. When an original fails to load we try that copy before the default image.
 */
export function yaleConnectCroppedCopy(url: string): string | null {
  const match = url.match(/^(https:\/\/yaleconnect\.yale\.edu\/upload\/.*\/)(image_upload_[^/]+)$/i);
  return match ? `${match[1]}e3_${match[2]}` : null;
}

/** Shape of the frame for `ratio="auto"`: the image's own shape, kept between square and 2:1. */
const AUTO_MIN_RATIO = 1;
const AUTO_MAX_RATIO = EVENT_BANNER_RATIO;

type EventCoverImageProps = {
  /** The event's image URL (the `flyer` field); empty or missing uses the default image. */
  src?: string | null | undefined;
  alt?: string | undefined;
  /**
   * Frame shape as width / height. "auto" sizes the frame to the image's own shape
   * (between square and 2:1). Omit it when the parent sets the size (e.g. a fixed height).
   */
  ratio?: number | "auto" | undefined;
  /** Classes for the frame, e.g. rounded corners. */
  className?: string | undefined;
  /** Classes for the image itself, e.g. a hover zoom. */
  imageClassName?: string | undefined;
  sizes?: string | undefined;
  priority?: boolean | undefined;
};

/**
 * An event's cover image in a frame. A picture close to the frame's shape fills it; any
 * other shape is shown whole, centered over a blurred copy of itself, so flyer text is
 * never cut off. Uses the default campus photo when the event has no image or its image
 * fails to load (e.g. a deleted YaleConnect upload).
 */
export default function EventCoverImage({
  src,
  alt,
  ratio,
  className = "",
  imageClassName = "",
  sizes = "100vw",
  priority = false,
}: EventCoverImageProps) {
  const wanted = src && src.trim() !== "" ? src.trim() : DEFAULT_EVENT_IMAGE;
  const [current, setCurrent] = useState(wanted);
  const [imageRatio, setImageRatio] = useState<number | null>(null);
  const [frameRatio, setFrameRatio] = useState<number | null>(null);

  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrent(wanted);
    setImageRatio(null);
  }, [wanted]);

  // With no ratio given, the parent sizes the frame: track its shape as it resizes.
  useEffect(() => {
    const el = frameRef.current;
    if (ratio !== undefined || !el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      if (el.clientHeight > 0) setFrameRatio(el.clientWidth / el.clientHeight);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ratio]);

  const shownRatio =
    ratio === "auto"
      ? imageRatio
        ? Math.min(AUTO_MAX_RATIO, Math.max(AUTO_MIN_RATIO, imageRatio))
        : EVENT_BANNER_RATIO
      : ratio;

  // Compare against the frame's real shape when the parent sets the size.
  const compareTo = shownRatio ?? frameRatio;
  const fills =
    imageRatio !== null &&
    compareTo !== null &&
    Math.max(imageRatio / compareTo, compareTo / imageRatio) <= FILL_TOLERANCE;
  const isDefault = current === DEFAULT_EVENT_IMAGE;
  // Until the image loads we don't know its shape; show it whole so nothing is cut off.
  const showWhole = !fills && !isDefault;

  return (
    <div
      ref={frameRef}
      className={`relative overflow-hidden bg-gray-100 ${shownRatio ? "w-full" : "w-full h-full"} ${className}`}
      style={shownRatio ? { aspectRatio: String(shownRatio) } : undefined}
    >
      {showWhole && (
        <Image
          src={current}
          alt=""
          aria-hidden
          fill
          sizes={sizes}
          className="object-cover scale-110 blur-2xl opacity-70"
        />
      )}
      <Image
        src={current}
        alt={alt || "Event cover image"}
        fill
        sizes={sizes}
        priority={priority}
        className={`${showWhole ? "object-contain" : "object-cover"} ${imageClassName}`}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth && img.naturalHeight) setImageRatio(img.naturalWidth / img.naturalHeight);
        }}
        onError={() => {
          if (current === DEFAULT_EVENT_IMAGE) return;
          setImageRatio(null);
          setCurrent(yaleConnectCroppedCopy(current) ?? DEFAULT_EVENT_IMAGE);
        }}
      />
    </div>
  );
}
