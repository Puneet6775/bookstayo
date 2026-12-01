import {useEffect,useState,type ReactNode} from 'react';
import {motion,MotionConfig,useScroll,useSpring} from 'motion/react';
import {Feather,Leaf,Sparkles} from 'lucide-react';
import {SmoothScroll} from './SmoothScroll';

export function MotionExperience({children}:{children:ReactNode;routeKey:string}){
 const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const {scrollYProgress}=useScroll();
 const progress=useSpring(scrollYProgress,{stiffness:120,damping:28});
 const [visible,setVisible]=useState(true);
 useEffect(()=>{const sync=()=>setVisible(!document.hidden);sync();document.addEventListener('visibilitychange',sync);return()=>document.removeEventListener('visibilitychange',sync);},[]);
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const sync=()=>setReduced(media.matches);media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync);},[]);
 const stopped=reduced||!visible;
 return <div className={`motion-experience${stopped?' effects-paused':''}`}>
  <SmoothScroll disabled={stopped}/>
  {!stopped&&<motion.div className="reading-progress" style={{scaleX:progress}} aria-hidden="true"/>}
  <div className="travel-atmosphere" aria-hidden="true"><Leaf className="drifting-leaf leaf-one"/><Feather className="drifting-leaf leaf-two"/><Leaf className="drifting-leaf leaf-three"/><Sparkles className="drifting-leaf leaf-four"/></div>
  <MotionConfig reducedMotion={reduced?'always':'user'}>{children}</MotionConfig>
 </div>;
}
