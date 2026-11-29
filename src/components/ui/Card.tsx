import { ReactNode } from "react";
import { cn } from "../../lib/utils";

interface CardProps {
 children: ReactNode;
 className?: string;
 /** Layout and spacing of the actual children, not the surrounding card shell. */
 contentClassName?: string;
 title?: string;
 subtitle?: string;
 footer?: ReactNode;
 noPadding?: boolean;
 hoverable?: boolean;
 onClick?: () => void;
}

/** True when the caller already pads the card, so the inner shell does not add a second inset. */
function callerSetsPadding(className?: string) {
 return /(?:^|\s)(?:[\w-]+:)*p[trblxy]?-/.test(className ?? '');
}

export default function Card({ 
 children, 
 className, 
 contentClassName,
 title, 
 subtitle, 
 footer, 
 noPadding,
 hoverable = false,
 onClick
}: CardProps) {
 const paddedByCaller = noPadding || callerSetsPadding(className);
 // Inverse (dark / accent) cards: the title must not keep the default dark ink.
 const inverse = /(?:^|\s)bg-(?:stone-900|stone-800|black)(?:\s|$)/.test(className ?? '');
 return (
  <div 
   data-ui="card"
   onClick={onClick}
   className={cn(
    "card-minimal min-w-0 flex flex-col transition-all duration-300",
    hoverable && "hover:bg-stone-50/40 hover:shadow-[0_4px_14px_rgba(28,25,23,0.06)] cursor-pointer",
    onClick && "active:scale-[0.99] active:duration-100",
    className
   )}
  >
   {(title || subtitle) && (
    <div className={cn(callerSetsPadding(className) ? "pb-3" : "px-4 py-3 sm:px-5 sm:py-3.5")}>
     {title && <h3 className={cn("text-sm font-medium tracking-tight leading-snug", inverse ? "text-white" : "text-stone-900")}>{title}</h3>}
     {subtitle && <p className={cn("text-xs font-normal mt-0.5 leading-normal", inverse ? "text-white/85" : "text-stone-500")}>{subtitle}</p>}
    </div>
   )}
   <div data-ui="card-content" className={cn(
    "min-w-0 w-full flex-1",
    !paddedByCaller && "p-4 sm:p-5",
    !paddedByCaller && (title || subtitle) && "pt-0 sm:pt-0",
    paddedByCaller && !noPadding && (title || subtitle) && "pt-3",
    paddedByCaller && !noPadding && footer && "pb-3",
    contentClassName
   )}>
    {children}
   </div>
   {footer && (
    <div className={cn("bg-stone-50/60 rounded-b-lg", paddedByCaller ? "pt-4" : "px-4 py-3 sm:px-5 sm:py-3.5")}>
     {footer}
    </div>
   )}
  </div>
 );
}
