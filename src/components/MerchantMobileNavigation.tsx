import React from "react";
import {motion,useReducedMotion} from "framer-motion";
import {MoreHorizontal,type LucideIcon} from "lucide-react";
import {clsx,type ClassValue} from "clsx";
import {twMerge} from "tailwind-merge";
function cn(...inputs:ClassValue[]){return twMerge(clsx(inputs))}
export type MerchantNavItem={id:string;label:string;icon:LucideIcon;badge?:number|null};
export function MerchantMobileNavigation({navItems,activeTab,setActiveTab,navAttention,isMobileMoreOpen,onMore}:{navItems:MerchantNavItem[];activeTab:string;setActiveTab:(id:string)=>void;navAttention:Readonly<Record<string,number|undefined>>;isMobileMoreOpen:boolean;onMore:()=>void}){
 const reduceNavMotion=useReducedMotion();
 return (
        <nav className="md:hidden fixed bottom-[max(8px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[calc(100%-16px)] max-w-[360px] z-[100] bg-white/95 dark:bg-surface-container-lowest/95 backdrop-blur-2xl rounded-le-capsule border border-outline-variant/20 shadow-[0_4px_22px_rgba(0,0,0,0.12)]">
          <div className="grid grid-cols-5 items-stretch gap-1 p-1.5 min-w-0">
            {(() => {
              const primaryMobileTabIds = ["dashboard", "orders", "menu", "riders"];
              const primaryMobileNavItems = navItems.filter((item) => primaryMobileTabIds.includes(item.id));
              const secondaryMobileNavItems = navItems.filter((item) => !primaryMobileTabIds.includes(item.id));
              const isMoreActive = !primaryMobileTabIds.includes(activeTab);

              return (
                <>
                  {primaryMobileNavItems.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <motion.button
                        key={item.id}
                        onClick={() => setActiveTab(item.id)}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "le-merchant-mobile-tab flex flex-col items-center justify-center min-w-0 min-h-[52px] px-0.5 py-2 rounded-full relative isolate group",
                          isActive
                            ? "text-[#9a3412] dark:text-orange-200"
                            : "text-on-surface-variant hover:text-primary",
                        )}
                      >
                        {isActive && (
                          <motion.div
                            layoutId="mobileActiveTabBackground"
                            className="absolute inset-0 bg-primary/10 dark:bg-primary/20 rounded-full -z-10"
                            transition={reduceNavMotion?{duration:0}:{duration:0.18,ease:"easeOut"}}
                          />
                        )}
                        <div className={cn(
                          "relative",
                          "shrink-0"
                        )}>
                          <span key={`mobile-${item.id}-${navAttention[item.id]??0}`}
                            className={cn("inline-flex",navAttention[item.id]&&"localeats-nav-notice-wiggle")}>
                            <item.icon size={20} className={cn(isActive ? "stroke-[2.5px]" : "stroke-[1.5px]")} />
                          </span>
                          {item.badge && (
                            <span className={cn(
                              "absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold tabular-nums border-2 border-white dark:border-zinc-950",
                              isActive ? "bg-white text-[#9a3412]" : "bg-[#c2410c] text-white"
                            )}>
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <span className={cn(
                          "text-[11px] leading-tight font-semibold mt-1 text-center max-w-full [overflow-wrap:anywhere]",
                          "text-inherit"
                        )}>
                          {item.label === "Dashboard" ? "Home" : item.label}
                        </span>
                      </motion.button>
                    );
                  })}

                  {/* More Button */}
                  <motion.button
                    onClick={() => onMore()}
                    aria-expanded={isMobileMoreOpen}
                    aria-label="More"
                    aria-current={isMoreActive?"page":undefined}
                    className={cn(
                      "le-merchant-mobile-tab flex flex-col items-center justify-center min-w-0 min-h-[52px] px-0.5 py-2 rounded-full relative isolate group",
                      isMoreActive
                        ? "text-[#9a3412] dark:text-orange-200"
                        : "text-on-surface-variant hover:text-primary",
                    )}
                  >
                    {isMoreActive && (
                      <motion.div
                        layoutId="mobileActiveTabBackground"
                        className="absolute inset-0 bg-primary/10 dark:bg-primary/20 rounded-full -z-10"
                        transition={reduceNavMotion?{duration:0}:{duration:0.18,ease:"easeOut"}}
                      />
                    )}
                    <div className="relative">
                      <span key={`mobile-more-${secondaryMobileNavItems.map(item=>navAttention[item.id]??0).join("-")}`}
                        className={cn("inline-flex",secondaryMobileNavItems.some(item=>navAttention[item.id])&&"localeats-nav-notice-wiggle")}>
                        <MoreHorizontal size={20} className={cn(isMoreActive ? "stroke-[2.5px]" : "stroke-[1.5px]")}/>
                      </span>
                      {secondaryMobileNavItems.some(item => item.badge) && (
                        <span className={cn(
                          "absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold tabular-nums border-2 border-white",
                          isMoreActive ? "bg-white text-[#9a3412]" : "bg-[#c2410c] text-white"
                        )}>
                          {secondaryMobileNavItems.reduce((acc, curr) => acc + (typeof curr.badge === 'number' ? curr.badge : curr.badge ? 1 : 0), 0)}
                        </span>
                      )}
                    </div>
                    <span className={cn(
                      "text-[11px] leading-tight font-semibold mt-1 text-center max-w-full [overflow-wrap:anywhere]",
                      "text-inherit"
                    )}>
                      More
                    </span>
                  </motion.button>
                </>
              );
            })()}
          </div>
        </nav>
 );
}
