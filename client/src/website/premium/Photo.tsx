import {useEffect,useState,type ImgHTMLAttributes} from "react";
/** Responsive Unsplash derivatives; photographs remain explicitly illustrative. */
export function Photo({
  src,
  fallbackSrc,
  onError,
  sizes = "(max-width: 600px) 100vw, (max-width: 900px) 50vw, 40vw",
  ...props
}: ImgHTMLAttributes<HTMLImageElement>&{fallbackSrc?:string}) {
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[src]);
  const displayed=failed&&fallbackSrc?fallbackSrc:src;
  const srcSet = displayed?.startsWith("https://images.unsplash.com/")
    ? [400, 800, 1200]
        .map((width) => `${displayed.replace(/w=\d+/, `w=${width}`)} ${width}w`)
        .join(", ")
    : undefined;
  return (
    <img {...props} src={displayed} srcSet={srcSet} sizes={sizes} decoding="async" onError={event=>{onError?.(event);if(fallbackSrc&&displayed!==fallbackSrc)setFailed(true);}}/>
  );
}
