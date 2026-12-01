import type { ImgHTMLAttributes } from "react";
/** Responsive Unsplash derivatives; photographs remain explicitly illustrative. */
export function Photo({
  src,
  sizes = "(max-width: 600px) 100vw, (max-width: 900px) 50vw, 40vw",
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const srcSet = src?.startsWith("https://images.unsplash.com/")
    ? [400, 800, 1200]
        .map((width) => `${src.replace(/w=\d+/, `w=${width}`)} ${width}w`)
        .join(", ")
    : undefined;
  return (
    <img {...props} src={src} srcSet={srcSet} sizes={sizes} decoding="async" />
  );
}
