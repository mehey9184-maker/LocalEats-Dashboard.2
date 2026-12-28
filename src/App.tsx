import {confirmedAvailabilityMessage} from "./services/merchantHomePickup";
import { merchantConnectionHealth } from "./services/merchantConnectionHealth";
import { AppVersion } from "./components/AppVersion";
import {syncNotificationDataSaver} from "./services/notificationDataSaver";
import {createMerchantAlertAudio,merchantAlertStyle} from "./services/merchantAlertAudio";
import {merchantMenuScope} from "./services/merchantMenuSnapshot";
import {verifiedMenuRevision} from "./services/menuReadCache";
import {pickupOrderingEnabled} from "./services/merchantPickupPolicy";
import {isPickupOrder} from "./services/merchantPickupPolicy";
import { checkPrinterConnectivity, printViaBluetooth, printViaUSB } from "./utils/escPosEngine";
import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  useCallback,
  useSyncExternalStore,
} from "react";
import type { LucideIcon } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion, useDragControls } from "framer-motion";
import { useScreenScrollMemory } from "./hooks/useScreenScrollMemory";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { toast, Toaster } from "sonner";
import {
  Store,
  TrendingUp,
  DollarSign,
  Users,
  Sparkles,
  Bike,
  RefreshCw,
  Settings,
  HelpCircle,
  ShieldCheck,
  MapPin,
  AlertTriangle,
  Sun,
  Moon,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Volume1,
  WifiOff,
  Activity,
  Megaphone,
  CreditCard,
  Truck,
  Copy,
  Wallet,
  Ticket,
  Rocket,
  Bell,
  BellRing,
  CalendarClock,
  UserRound,
  BellOff,
  UtensilsCrossed,
  ReceiptText,
  User as UserIcon,
  LayoutDashboard,
  PauseCircle,
  Circle,
  Loader2,
  ArrowRight,
  Heart,
  QrCode,
  Download
} from "lucide-react";
import { supabase } from "./lib/supabase";
import {
  auth as firebaseAuth,
  firebaseSignOutUser,
  formatFirebaseUserSession,
  onAuthStateChanged,
  updateFirestoreShop,
} from "./lib/firebase";
import { useKitchenAlerter } from "./hooks/useKitchenAlerter";
import { useOrderWorkflow } from "./hooks/useOrderWorkflow";
import { useShopLocation } from "./hooks/useShopLocation";
import { useAppNavigation } from "./hooks/useAppNavigation";
import { isRootAppWorker, observeRootUpdate, newerMerchantBuild, readMerchantWorkerBuild, applyMerchantUpdate, type MerchantUpdateProgress as UpdateProgress } from "./utils/appUpdate";
declare const __MERCHANT_APP_BUILD_ID__: string;
import {merchantCriticalWorkActive,subscribeMerchantCriticalWork,merchantPickupRecoveryPending,merchantUpdateBlockReason,tryBeginMerchantUpdate} from "./utils/merchantUpdateGuard";
import {MerchantUpdateNotice,MerchantUpdateProgress} from "./components/MerchantUpdateProgress";
import {rememberMerchantUpdate,readMerchantUpdateMarker,confirmMerchantUpdateMarker,clearMerchantUpdateMarker} from "./utils/merchantUpdatePresentation";
import {version as merchantVersion} from "../package.json";
import merchantReleaseHistory from "../release-history.json";
import { usePageNotificationAttention } from "./hooks/usePageNotificationAttention";
import { isMerchantPreviewSimulatorEnabled } from "./services/merchantPreviewSimulator";
import { useAppInitializer } from "./hooks/useAppInitializer";
import { usePushNotifications, merchantPushScope } from "./hooks/usePushNotifications";
import { merchantPushSession, merchantPushIntentGeneration, retireMerchantDevice } from "./services/merchantPushSession";
import { onForegroundMessage } from "./lib/firebase";
import {
  Order,
  Shop,
  User,
  MenuItem,
} from "./types";
import { LocalEatsLogo } from "./components/LocalEatsLogo";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
const DashboardOverview = React.lazy(() => import("./components/DashboardOverview").then(module => ({default:module.DashboardOverview})));
const ShopProfile = React.lazy(() => import("./components/ShopProfile").then(module => ({default:module.ShopProfile})));
const OrdersManagement = React.lazy(() => import("./components/OrdersManagement").then(module => ({default:module.OrdersManagement})));
const MenuManagement = React.lazy(() => import("./components/MenuManagement").then(module => ({default:module.MenuManagement})));
const Coupons = React.lazy(() => import("./components/Coupons").then(module => ({default:module.Coupons})));
const Marketing = React.lazy(() => import("./components/Marketing").then(module => ({default:module.Marketing})));
const Insights = React.lazy(() => import("./components/Insights").then(module => ({default:module.Insights})));
const PaymentHistory = React.lazy(() => import("./components/PaymentHistory").then(module => ({default:module.PaymentHistory})));
import {MerchantSubscriptionPlans,parsePlanExpiry} from "./components/MerchantSubscriptionPlans";
import {SimpleOpeningHours} from "./components/SimpleOpeningHours";
import {purgeLegacyBillingDraft} from "./services/legacyBillingSafety";
const LegalDocsModal = React.lazy(() => import("./components/LegalDocsModal").then(module => ({default:module.LegalDocsModal})));
const DiagnosticUtilityModal = React.lazy(() => import("./components/DiagnosticUtilityModal").then(module => ({default:module.DiagnosticUtilityModal})));
const ShopDiagnosticPanel = React.lazy(() => import("./components/ShopDiagnosticPanel").then(module => ({default:module.ShopDiagnosticPanel})));
import { OnboardingTour } from "./components/OnboardingTour";
import { InstallAppInvite } from "./components/InstallAppInvite";
import { appAlreadyInstalled, availableInstallEvent, requestNativeInstall, subscribeToInstallability } from "./services/pwaInstallInvite";
const CreateShopOnboarding = React.lazy(() => import("./components/CreateShopOnboarding").then(module => ({default:module.CreateShopOnboarding})));
import { PendingShopApproval } from "./components/PendingShopApproval";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ConnectivityMonitor } from "./components/ConnectivityMonitor";
import { LocationSyncIndicator } from "./components/LocationSyncIndicator";
import { ConfirmModal } from "./components/ui/ConfirmModal";
import { FirebaseInitializingOverlay } from "./components/ui/FirebaseInitializingOverlay";
import { Skeleton, DashboardSkeleton } from "./components/ui/Skeleton";
import { SignIn } from "./components/SignIn";
const SignUp = React.lazy(() => import("./components/SignUp").then(module => ({default:module.SignUp})));
import { VerificationPending } from "./components/VerificationPending";
const EditProfile = React.lazy(() => import("./components/EditProfile").then(module => ({default:module.EditProfile})));
import {optionalStorageGet,optionalStorageSet,optionalStorageRemove} from "./utils/optionalStorage";
import { MerchantAvailabilityNotice, MerchantHeaderAvailability } from "./components/MerchantAvailabilityNotice";
import {MerchantMobileNavigation} from "./components/MerchantMobileNavigation";
import { NotificationCenterSidePanel } from "./components/NotificationCenterSidePanel";
import {
  syncShopAvailability,
} from "./utils/availabilityChecker";
import {
  cleanLocalStorageCache,
} from "./utils/storageCleanup";
import {
} from "./utils/timeSync";
import {
  QueuedPrintJob,
  generateReceiptBytes,
  getFailedPrints,
  getFailedPrint,
  ownsPrintJob,
  type PrintQueueSession,
  queueFailedPrint,
  deleteFailedPrint,
} from "./utils/escPosEngine";
import {
  isShopOwnedByUser,
  registerVerifiedShopId,
  clearVerifiedShopOwnership,
} from "./utils/shopOwnership";
import { MerchantApi, MerchantApiError } from "./services/MerchantApi";
import { confirmedPrintOrder } from "./services/merchantOrderPresentation";
import { createMerchantOrderReadCoordinator } from "./services/merchantOrderRecovery";
import {MerchantOrderReadWarning} from "./components/MerchantOrderReadWarning";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const clearMerchantShopOperationalCache = () => {
  [
    "localeats_cached_shops",
    "localeats_cached_menu_items",
    "localeats_my_shop_id",
    "localeats_vendor_shop_id",
    "localeats_last_selected_shop_id",
    "le_menu",
  ].forEach((key) => optionalStorageRemove(key));
};

type MerchantShopGateState =
  | { status: "checking" }
  | { status: "no-shop" }
  | { status: "ready"; shop: Shop }
  | { status: "approval-required"; shop: Shop }
  | { status: "error"; message: string };

const getMerchantShopErrorMessage = (error: unknown): string => {
  if (error instanceof MerchantApiError) {
    if (error.status === 401 || error.status === 403) {
      return "Your sign-in could not be confirmed. Please sign out and sign in again.";
    }
    if (error.status === null) {
      return "Please check your connection and try again.";
    }
    if (error.status === 429) return "Please wait a moment before trying again.";
  }
  return "Your shop is temporarily unavailable. Please try again shortly.";
};

// Read adapter errors defensively: the legacy query bridge can return unknown values.
const compatErrorCode = (error: unknown): string | undefined =>
  typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code : undefined;
const compatErrorMessage = (error: unknown): string | undefined =>
  typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
    ? error.message : undefined;

function App() {
  console.log("[App] App component function executing");
  const [isSessionChecking, setIsSessionChecking] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const [loading, setLoading] = useState(true);
  const [authView, setAuthView] = useState<"signin" | "signup">("signin");
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [signupEmail] = useState<string>("");
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  const { activeTab, setActiveTab: navigateTab } = useAppNavigation("dashboard");
  const rememberBeforeNavigation = useScreenScrollMemory(activeTab);
  const setActiveTab = useCallback((tab: string) => {
    rememberBeforeNavigation(tab);
    navigateTab(tab);
  }, [rememberBeforeNavigation, navigateTab]);
  const moreDragControls = useDragControls();
  const reduceNavMotion=useReducedMotion();
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const [dataSaverMode] = useState<boolean>(() => optionalStorageGet("localeats_data_saver") === "true");
  useEffect(()=>syncNotificationDataSaver(dataSaverMode),[dataSaverMode]);
  const [darkMode, setDarkMode] = useState<boolean>(() => optionalStorageGet("darkMode") === "true");
  const [showOfflineInfoModal, setShowOfflineInfoModal] = useState<boolean>(false);
  const [testingConnection, setTestingConnection] = useState<boolean>(false);

  const handleTestConnection = async () => {
    setTestingConnection(true);
    try {
      if (!navigator.onLine) {
        toast.error("Your device is offline.");
        return;
      }
      if(await verifyShopConnection())toast.success("Shop connection verified. Checking current orders.");
      else toast.error("LocalEats connection could not be verified. Retry when connected.");
    } finally {
      setTestingConnection(false);
    }
  };
  const [isOffline, setIsOffline] = useState<boolean>(() => typeof navigator !== "undefined" ? !navigator.onLine : false);

  // --- Real-Time Heartbeat Telemetry & State Re-hydration ---
  const [dismissedOfflineOverlay, setDismissedOfflineOverlay] = useState<boolean>(false);
  const wasOffline = useRef(false);

  // --- ESC/POS Failed Printing Queue ---
  const [failedPrints, setFailedPrints] = useState<QueuedPrintJob[]>([]);
  const [printingHardwareLoading, setPrintingHardwareLoading] = useState<boolean>(false);
  const printSessionRef = useRef<(PrintQueueSession & { invalidate(): void }) | null>(null);
  const failedPrintRequest = useRef(0);
  const invalidatePrintSession = useCallback(() => {
    const previous = printSessionRef.current;
    printSessionRef.current = null;
    previous?.invalidate();
    failedPrintRequest.current++;
    setFailedPrints([]);
    setPrintingHardwareLoading(false);
  }, []);


  const [showAutoAcceptModal, setShowAutoAcceptModal] = useState<boolean>(false);
  const [soundAlerts, setSoundAlerts] = useState<boolean>(() => optionalStorageGet("soundAlerts") !== "false");
  const [soundStyle, setSoundStyle] = useState<string>(() => merchantAlertStyle(optionalStorageGet("soundStyle")));
  const [soundVolume, setSoundVolume] = useState<number>(() => Number(optionalStorageGet("soundVolume") || "70"));
  // Client-side automatic acceptance remains safety-locked. It must not accept
  // old orders after reconnection or based solely on a browser-stored toggle.
  const [autoAcceptOrders, setAutoAcceptOrders] = useState<boolean>(false);
  const [autoPrint, setAutoPrint] = useState<boolean>(() => optionalStorageGet("autoPrint") === "true");
  const [printingFormat, setPrintingFormat] = useState<"80mm" | "58mm">(() => (optionalStorageGet("printingFormat") as "80mm" | "58mm") || "80mm");
  const [deliverySettings, setDeliverySettings] = useState({ 
    type: "fixed", 
    baseFee: 15, 
    freeDeliveryOver: 200, 
    minOrderAmount: 0, 
    maxDistanceKm: 10,
    radiusEnabled: true,
  });
  const [kitchenMode, setKitchenMode] = useState<boolean>(() => optionalStorageGet("localeats_kitchen_mode") === "true");

  useEffect(() => {
    optionalStorageSet("localeats_kitchen_mode", kitchenMode ? "true" : "false");
  }, [kitchenMode]);


  // Root app updates (Firebase registration is independent)
  const [updateBuild, setUpdateBuild] = useState<string|null>(null);
  const criticalWork=useSyncExternalStore(subscribeMerchantCriticalWork,merchantCriticalWorkActive,()=>false);
  const [updateBusy,setUpdateBusy]=useState(false);
  const [updateDialogOpen,setUpdateDialogOpen]=useState(false);
  const [updateError,setUpdateError]=useState<string|null>(null);
  const [updateCompleted,setUpdateCompleted]=useState(false);
  const [updateProgress,setUpdateProgress]=useState<UpdateProgress|null>(null);
  const [updatePhase,setUpdatePhase]=useState<"checking"|"reopening">("checking");
  const dismissedBuild=useRef<string|null>(null);
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState(false);
  const topNavScrollRef = useRef<HTMLDivElement>(null);
  const shopsRef = useRef<Shop[]>([]);
  const notifiedPendingOrders = useRef<{scope:string|null;ids:Set<string>}>({scope:null,ids:new Set()});
  const activeSoundRef = useRef<{ pause: () => void } | null>(null);
  const merchantAlertAudio = useRef(createMerchantAlertAudio());

  useEffect(()=>{
    let active=true;
    // A same-tab marker may request notes, but never proves installation. Verify the
    // exact running bundle against the selected controlling root worker after reopening.
    try{
      const storage=window.sessionStorage,running=__MERCHANT_APP_BUILD_ID__;
      if(readMerchantUpdateMarker(storage,running)){
        if(!("serviceWorker" in navigator)){clearMerchantUpdateMarker(storage);return;}
        const container=navigator.serviceWorker,controller=container.controller;
        void readMerchantWorkerBuild(controller,window.location.origin).then(build=>{
          if(active&&confirmMerchantUpdateMarker(storage,running,container.controller===controller?build:null))setUpdateCompleted(true);
        });
      }
    }catch{/* Optional notes; unavailable storage cannot affect safe update. */}
    return()=>{active=false;};
  },[]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const container = navigator.serviceWorker;
    let active=true,sequence=0;
    let watched:ServiceWorkerRegistration|undefined,installing:ServiceWorker|null=null;
    const changed=()=>{void inspect();};
    const watch=(registration:ServiceWorkerRegistration|undefined)=>{
      if(watched!==registration){watched?.removeEventListener("updatefound",changed);watched=registration;watched?.addEventListener("updatefound",changed);}
      const next=registration?.installing??null;
      if(next!==installing){installing?.removeEventListener("statechange",changed);installing=next;installing?.addEventListener("statechange",changed);}
    };
    const inspect=async()=>{
      const generation=++sequence;
      let registration:ServiceWorkerRegistration|undefined;
      try{registration=await container.getRegistration("/");}catch{return;}
      if(!active||generation!==sequence)return;
      watch(registration);
      const candidate=registration?.waiting;
      const workerBuild=await (isRootAppWorker(candidate,window.location.origin)
        ?readMerchantWorkerBuild(candidate,window.location.origin,"merchant-app-stage")
        :readMerchantWorkerBuild(container.controller,window.location.origin));
      if(!active||generation!==sequence)return;
      let dismissed=dismissedBuild.current;
      try{dismissed=localStorage.getItem("localeats-merchant-dismissed-build")??dismissed;}catch{/* Optional. */}
      setUpdateBuild(newerMerchantBuild(__MERCHANT_APP_BUILD_ID__,workerBuild,dismissed));
    };
    const stop = observeRootUpdate(container, window.location.origin, () => {void inspect();});
    let lastAttempt = 0;
    const check = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      if (Date.now() - lastAttempt < 5 * 60_000) return;
      try {
        const registration = await container.getRegistration("/");
        if (!registration || !isRootAppWorker(registration.active, window.location.origin)) return;
        lastAttempt = Date.now();
        await registration.update();
        void inspect();
      } catch { /* Offline or a transient worker update is safe to retry later. */ }
    };
    void inspect();void check();
    void container.ready.then(()=>{if(active)void inspect();}).catch(()=>{});
    window.addEventListener("load", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    const timer = dataSaverMode ? undefined : window.setInterval(check, 5 * 60_000);
    return () => {
      active=false;sequence++;stop();watched?.removeEventListener("updatefound",changed);installing?.removeEventListener("statechange",changed);
      window.removeEventListener("load", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [dataSaverMode]);

  const [orders, setOrders] = useState<Order[]>([]);

  // --- Live Kitchen Alerter & Screen Wake ---
  const {
    isAudioEnabled,
    enableAudio,
  } = useKitchenAlerter(orders, false);
  const [shops, setShops] = useState<Shop[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [merchantShopGate, setMerchantShopGate] = useState<MerchantShopGateState>({ status: "checking" });
  const [merchantShopVerifiedAt,setMerchantShopVerifiedAt]=useState<number|null>(null);
    const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [isPwaInstalled, setIsPwaInstalled] = useState(() => appAlreadyInstalled());
  const [isPwaInstallAvailable, setIsPwaInstallAvailable] = useState(() => Boolean(availableInstallEvent()));
  useEffect(() => subscribeToInstallability(() => {
    setIsPwaInstalled(appAlreadyInstalled());
    setIsPwaInstallAvailable(Boolean(availableInstallEvent()));
  }), []);
  const onInstallPwa = () => {
    // The genuine browser installation chooser must be invoked in this click.
    void requestNativeInstall().then(result => {
      if (result === "error") toast.error("Installation is unavailable. Try again later.");
    });
  };
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
  // Kitchen status state available if needed

  const currentShop = useMemo(
    () => shops.find((s) => isShopOwnedByUser(s, user)) || null,
    [shops, user],
  );

  const canOfferPwaInstall = Boolean(
    user?.id && currentShop?.id && currentShop.owner_id === user.id &&
    merchantShopGate.status === "ready" && !isSessionChecking && isAuthReady
  );

  const merchantShopRequest=useRef(0);
  const verifiedMerchantUid=useRef<string|null>(null);
  const acceptAuthoritativeMerchantShop = useCallback((firebaseUid: string, shop: Shop) => {
    if(firebaseAuth.currentUser?.uid!==firebaseUid)return;
    if(shop.owner_id!==firebaseUid)throw Error("Shop ownership could not be verified for this account.");
    const printScope = printSessionRef.current?.scope;
    if (printScope && (printScope.merchantUid !== firebaseUid ||
        printScope.shopId !== String(shop.id) || shop.approval_status !== "approved")) invalidatePrintSession();
    registerVerifiedShopId(firebaseUid, shop.id);
    setShops([shop]);
    if (shop.approval_status === "approved") {
      verifiedMerchantUid.current=firebaseUid;
      setMerchantShopVerifiedAt(Date.now());
      setMerchantShopGate({ status: "ready", shop });
      return;
    }

    setOrders([]);
    setMenuItems([]);
    verifiedMerchantUid.current=null;
    setMerchantShopGate({ status: "approval-required", shop });
  }, [invalidatePrintSession]);

  const resolveMerchantShop = useCallback(async (firebaseUid: string,background=false): Promise<Shop | null> => {
    if(firebaseAuth.currentUser?.uid!==firebaseUid)return null;
    const request=++merchantShopRequest.current;
    const sameVerifiedAccount=background && verifiedMerchantUid.current===firebaseUid && firebaseAuth.currentUser?.uid===firebaseUid;
    if(!sameVerifiedAccount){invalidatePrintSession();setOrders([]);setMerchantShopGate({ status: "checking" });}
    const current=()=>request===merchantShopRequest.current && firebaseAuth.currentUser?.uid===firebaseUid;
    try {
      const verifiedShop = await MerchantApi.getMerchantShop();
      if(!current())return null;
      if (!verifiedShop || verifiedShop.id === null || verifiedShop.id === undefined) {
        invalidatePrintSession();
        verifiedMerchantUid.current=null;
        clearVerifiedShopOwnership();
        clearMerchantShopOperationalCache();
        setShops([]);
        setMenuItems([]);
        setOrders([]);
        setMerchantShopGate({ status: "no-shop" });
        return null;
      }

      const shop = verifiedShop as Shop;
      acceptAuthoritativeMerchantShop(firebaseUid, shop);
      return shop;
    } catch (error) {
      if(!current())return null;
      invalidatePrintSession();
      verifiedMerchantUid.current=null;
      console.warn("[Shop Discovery] API verification failed closed:", error);
      clearVerifiedShopOwnership();
      clearMerchantShopOperationalCache();
      setShops([]);
      setMenuItems([]);
      setOrders([]);
      setMerchantShopGate({ status: "error", message: getMerchantShopErrorMessage(error) });
      return null;
    }
  }, [acceptAuthoritativeMerchantShop, invalidatePrintSession]);

  const handleCreatedMerchantShop = useCallback(async (shop: Shop) => {
    const firebaseUid = firebaseAuth.currentUser?.uid;
    if (!firebaseUid) {
      setOrders([]);
      setMenuItems([]);
      setMerchantShopGate({
        status: "error",
        message: "Your merchant session could not be verified. Please sign out and sign in again.",
      });
      throw new Error("Authenticated Firebase user is required to accept a created shop.");
    }

    acceptAuthoritativeMerchantShop(firebaseUid, shop);
  }, [acceptAuthoritativeMerchantShop]);

  const refreshAuthoritativeMerchantShop = useCallback(async () => {
    const firebaseUid = firebaseAuth.currentUser?.uid;
    if (!firebaseUid) {
      setOrders([]);
      setMenuItems([]);
      setMerchantShopGate({
        status: "error",
        message: "Your merchant session could not be verified. Please sign out and sign in again.",
      });
      return null;
    }
    return resolveMerchantShop(firebaseUid,true);
  }, [resolveMerchantShop]);

  // Centralized Shop Location & Sync State Engine
  const {
    locationState: currentShopLocation,
    syncAnalysis: currentShopLocationSync,
    isLocating: isLocatingShopGPS,
    isSaving: isSavingShopLocation,
    detectCurrentGPS: detectShopGPS,
    autoAlignWithCoordinates: autoAlignShopCity,
    saveLocation: saveShopLocationSettings,
  } = useShopLocation({
    shop: currentShop,
    onLocationSaved: (updated) => {
      setShops((prev) =>
        prev.map((s) => (s.id === currentShop?.id ? { ...s, ...updated } : s))
      );
    },
  });

  const shopId = currentShop?.id;
  const deliveryRadiusKm = currentShop?.delivery_radius_km;
  const deliveryRadiusEnabled = currentShop?.delivery_radius_enabled;

  useEffect(() => {
    if (shopId) {
      setDeliverySettings((prev) => {
        const nextDist = deliveryRadiusKm ?? prev.maxDistanceKm ?? 10;
        const nextEnabled = deliveryRadiusEnabled ?? prev.radiusEnabled ?? true;
        if (prev.maxDistanceKm === nextDist && prev.radiusEnabled === nextEnabled) {
          return prev;
        }
        return {
          ...prev,
          maxDistanceKm: nextDist,
          radiusEnabled: nextEnabled,
        };
      });

    }
  }, [
    shopId,
    deliveryRadiusKm,
    deliveryRadiusEnabled,
  ]);

  // Never synthesize 30-day trials or billing deadlines from shop creation.
  // The approved three-month offer only gets a countdown once the merchant API
  // returns an explicit timezone-aware trial_end_date for the verified shop.
  const trialInfo=useMemo(()=>{
    if(!currentShop||currentShop.subscription_status!=="trial")return null;
    const expiry=parsePlanExpiry(currentShop.trial_end_date);
    if(expiry===null)return null;
    const daysRemaining=Math.max(0,Math.ceil((expiry-Date.now())/86400000));
    return {daysRemaining,isExpired:expiry<=Date.now()};
  },[currentShop]);

  const [settingsCategory, setSettingsCategory] = useState<string>("storefront");
  const [mobileSettingsDetail,setMobileSettingsDetail]=useState(false);
  useEffect(()=>{if(activeTab!=="settings")setMobileSettingsDetail(false);},[activeTab]);
  const [storeStatus, setStoreStatus] = useState<"open" | "busy" | "closed">("open");
  const [prepTime, setPrepTime] = useState<number>(20);
  const [operatingHours, setOperatingHours] = useState<Array<{ day: string; open: string; close: string; active: boolean }>>([
    { day: "Mon", open: "08:00", close: "17:00", active: true },
    { day: "Tue", open: "08:00", close: "17:00", active: true },
    { day: "Wed", open: "08:00", close: "17:00", active: true },
    { day: "Thu", open: "08:00", close: "17:00", active: true },
    { day: "Fri", open: "08:00", close: "17:00", active: true },
    { day: "Sat", open: "08:00", close: "17:00", active: true },
    { day: "Sun", open: "08:00", close: "17:00", active: false },
  ]);

  // Legacy Settings once saved raw PAN/CVV in localStorage. Do not ever read
  // that draft into React; discard the whole legacy key on this device.
  const [legacyBillingCleanupFailed,setLegacyBillingCleanupFailed]=useState(false);
  useEffect(()=>{
    if(!purgeLegacyBillingDraft())setLegacyBillingCleanupFailed(true);
  },[]);

  // Overview is an explicit safe boundary; editable Menu/Storefront/Marketing,
  // Orders, kitchen mode and open dialogs cannot be interrupted by an update.
  const updateSafety={activeTab,critical:criticalWork||isSavingShopLocation||printingHardwareLoading,
    editing:isEditingProfile||isLocatingShopGPS||confirmDialog.isOpen||showHelp||showLegal||showOfflineInfoModal||showAutoAcceptModal||isMobileMoreOpen||isDiagnosticOpen||isNotificationCenterOpen||onboardingOpen,
    recovering:merchantPickupRecoveryPending(user?.id),kitchenMode,offline:isOffline};
  const updateSafetyRef=useRef(updateSafety);updateSafetyRef.current=updateSafety;
  const updateReason=merchantUpdateBlockReason(updateSafety);
  const handleMerchantUpdate=async()=>{
    if(!updateBuild||!("serviceWorker" in navigator))return;
    const uid=user?.id;
    const safe=()=>!!uid&&firebaseAuth.currentUser?.uid===uid&&!merchantUpdateBlockReason({...updateSafetyRef.current,
      critical:updateSafetyRef.current.critical||merchantCriticalWorkActive(),
      recovering:merchantPickupRecoveryPending(firebaseAuth.currentUser?.uid)});
    if(!safe()){setUpdateError(merchantUpdateBlockReason(updateSafetyRef.current)||"Finish current work before updating.");return;}
    const releaseLock=tryBeginMerchantUpdate();if(!releaseLock){setUpdateError("Finish current work before updating.");return;}
    setUpdateError(null);setUpdateBusy(true);setUpdateProgress(null);setUpdatePhase("checking");
    try{
      await applyMerchantUpdate(navigator.serviceWorker,window.location.origin,updateBuild,safe,setUpdateProgress,setUpdatePhase);
      if(!safe())throw Error("Work is active. The current page was kept.");
      // Marker has no authority; only the new running bundle + selected controller can consume it.
      try{rememberMerchantUpdate(window.sessionStorage,__MERCHANT_APP_BUILD_ID__,updateBuild);}catch{/* Optional. */}
      window.location.reload();
      // A browser can cancel a navigation; never lock this old tab indefinitely.
      setTimeout(()=>{
        try{clearMerchantUpdateMarker(window.sessionStorage);}catch{/* Optional. */}
        releaseLock();setUpdateBusy(false);setUpdateError("The dashboard did not reopen. Keep this page and try again.");
      },4000);
    }catch(error){
      try{clearMerchantUpdateMarker(window.sessionStorage);}catch{/* Optional. */}
      setUpdateError(error instanceof Error?error.message:"Update could not be verified. Try again later.");
      releaseLock();setUpdateBusy(false);
    }
  };

  const dismissMerchantUpdate=()=>{
    if(updateBuild){dismissedBuild.current=updateBuild;try{localStorage.setItem("localeats-merchant-dismissed-build",updateBuild);}catch{/* Optional. */}}
    setUpdateBuild(null);setUpdateDialogOpen(false);setUpdateError(null);
  };

  useEffect(() => {
    if (user?.user_metadata?.weekly_operating_hours) {
      setOperatingHours(user.user_metadata.weekly_operating_hours);
    }
  }, [user]);

  useEffect(() => {
    if (currentShop) {
      setStoreStatus(currentShop.is_active ? "open" : "closed");
    }
  }, [currentShop]);

  useEffect(() => {
    try {
      const cachedOrders = optionalStorageGet("le_orders");
      if (cachedOrders) {
        JSON.parse(cachedOrders);
        // Cached orders cannot establish API pickup authority; load them only from authenticated reads.
      }
    } catch (e) {
      console.error("Error parsing cached orders. Resetting item.", e);
      optionalStorageRemove("le_orders");
    }

  }, []);

  useEffect(() => {
    shopsRef.current = shops;
  }, [shops]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      optionalStorageSet("darkMode", "true");
    } else {
      document.documentElement.classList.remove("dark");
      optionalStorageSet("darkMode", "false");
    }
  }, [darkMode]);

  useEffect(() => {
    optionalStorageSet("soundAlerts", soundAlerts.toString());
  }, [soundAlerts]);

  useEffect(() => {
    optionalStorageSet("soundStyle", soundStyle);
  }, [soundStyle]);

  useEffect(() => {
    optionalStorageSet("soundVolume", soundVolume.toString());
  }, [soundVolume]);

  useEffect(() => {
    const handleForceLogout = async () => {
      invalidatePrintSession();
      const signingOut=firebaseAuth.currentUser;
      try { await retireMerchantDevice(merchantPushScope(signingOut),true); }
      catch { toast.error("Could not confirm local notification shutdown. Disable notifications for this shared browser."); }
      if(firebaseAuth.currentUser!==signingOut)return;
      console.log("Force logout triggered");
      clearVerifiedShopOwnership();
      clearMerchantShopOperationalCache();
      setShops([]);
      setMenuItems([]);
      setOrders([]);
      setMerchantShopGate({ status: "checking" });
      setUser(null);
      optionalStorageRemove("localeats_user_session");
      firebaseSignOutUser().catch(() => {});
    };
    window.addEventListener("force_logout", handleForceLogout);

    // Listen for Firebase Auth state changes
    console.log("[Auth Init] Registering Firebase onAuthStateChanged listener...");
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      if((fbUser?.uid ?? null)!==(firebaseAuth.currentUser?.uid ?? null))return;
      console.log("[Auth Listener] Firebase Auth event triggered");
      if (fbUser) {
        try {
          const sessionUser = await formatFirebaseUserSession(fbUser);
          if(firebaseAuth.currentUser?.uid!==fbUser.uid)return;
          
          await resolveMerchantShop(fbUser.uid);
          if(firebaseAuth.currentUser?.uid!==fbUser.uid)return;

          setUser(sessionUser);
          optionalStorageSet("localeats_user_session", JSON.stringify(sessionUser));
          if (sessionUser.user_metadata?.dark_mode !== undefined) {
            setDarkMode(Boolean(sessionUser.user_metadata.dark_mode));
          }
        } catch (e) {
          if(firebaseAuth.currentUser?.uid!==fbUser.uid)return;
          console.warn("[Auth Listener] Warning formatting Firebase user session:", e);
          invalidatePrintSession();
          verifiedMerchantUid.current=null;
          clearVerifiedShopOwnership();
          clearMerchantShopOperationalCache();
          setShops([]);
          setMenuItems([]);
          setOrders([]);
          setMerchantShopGate({
            status: "error",
            message: "Your merchant session could not be verified. Please sign out and sign in again.",
          });
        }
      } else {
        // Phase 3.1: Clear ownership and properly clear session when unauthenticated
        invalidatePrintSession();
        verifiedMerchantUid.current=null;
        clearVerifiedShopOwnership();
        clearMerchantShopOperationalCache();
        setShops([]);
        setMenuItems([]);
        setOrders([]);
        setMerchantShopGate({ status: "checking" });
        setUser(null);
        setIsEditingProfile(false);
        optionalStorageRemove("localeats_user_session");
      }
      setIsSessionChecking(false);
      setIsAuthReady(true);
      setLoading(false);
    });

    return () => {
      unsubscribe();
      window.removeEventListener("force_logout", handleForceLogout);
    };
  }, [resolveMerchantShop,invalidatePrintSession]);

  useEffect(() => {
    // Run storage audit cleanup on initialization to purge stale caches while preserving user shop overrides
    cleanLocalStorageCache();
  }, []);

  // Availability is evaluated by Postgres; a dashboard must never auto-write a schedule.
  useEffect(() => {
    const confirmed=(event:Event)=>{const shop=(event as CustomEvent<Shop>).detail;setShops(prev=>prev.map(s=>String(s.id)===String(shop.id)?{...s,...shop}:s));};
    const reconciled=(event:Event)=>{const shop=(event as CustomEvent<Shop>).detail;if(firebaseAuth.currentUser?.uid===shop.owner_id)confirmed(event);};
    const recover=()=>void refreshAuthoritativeMerchantShop();
    window.addEventListener("localeats:availability-confirmed",confirmed);
    window.addEventListener("localeats:availability-reconciled",reconciled);
    window.addEventListener("localeats:availability-uncertain",recover);
    return ()=>{window.removeEventListener("localeats:availability-confirmed",confirmed);window.removeEventListener("localeats:availability-reconciled",reconciled);window.removeEventListener("localeats:availability-uncertain",recover);};
  },[refreshAuthoritativeMerchantShop]);


  // VAPID Push configuration moved to custom hook usePushNotifications
  const { pushEnabled, pushBusy, requestPushPermissions, disablePushNotifications } = usePushNotifications(false);
  // Delay by seven seconds so the merchant can switch apps before
  // observing a real background test. No real order or payment is created.
  const [pushTestState,setPushTestState]=useState<"idle"|"countdown"|"sending">("idle");
  const [pushTestStatus,setPushTestStatus]=useState("");
  const [localPushTestBusy,setLocalPushTestBusy]=useState(false);
  const [localPushTestStatus,setLocalPushTestStatus]=useState("");
  const pushTestTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{if(pushTestTimer.current)clearTimeout(pushTestTimer.current);},[]);
  // Separate device display from Firebase transport and the API.
  // Only an explicit click creates this local test notification.
  const testDeviceNotificationLocally=async()=>{
    if(localPushTestBusy)return;
    setLocalPushTestBusy(true);
    setLocalPushTestStatus("Checking this browser's notification permission…");
    try{
      if(!("Notification" in window) || !("serviceWorker" in navigator)){
        setLocalPushTestStatus("This browser does not support notifications. Keep Orders open.");
        return;
      }
      if(Notification.permission!=="granted"){
        setLocalPushTestStatus("Allow notifications in browser and device settings, then try again.");
        return;
      }
      const registration=await navigator.serviceWorker.getRegistration("/firebase-cloud-messaging-push-scope/");
      if(!registration?.active){
        setLocalPushTestStatus("The LocalEats Firebase background service worker is not active. Re-open the dashboard and register push again.");
        return;
      }
      const tag="localeats-local-device-check-"+Date.now();
      await registration.showNotification("LocalEats device check",{
        body:"Local test only. Firebase was not contacted. No order or payment was created.",
        icon:"/pwa-icon-192.png",badge:"/notification-badge.png",tag,data:{type:"merchant_push_test"}
      });
      const visible=await registration.getNotifications({tag});
      setLocalPushTestStatus(visible.length>0
        ? "Local alert created. If you missed it, check Do Not Disturb and browser notification settings."
        : "No local alert found. Check browser and device notification settings.");
    }catch{
      setLocalPushTestStatus("Local alert failed. Check browser and device notification permissions.");
    }finally{
      setLocalPushTestBusy(false);
    }
  };
  const scheduleMerchantPushTest=()=>{
    if(!pushEnabled || pushBusy || pushTestState!=="idle"){
      setPushTestStatus("Device registration or another test is in progress.");
      return;
    }
    const uid=firebaseAuth.currentUser?.uid;
    if(!uid || uid!==user?.id){
      setPushTestStatus("Sign in as the registered merchant first.");
      toast.error("Sign in as the registered merchant first.");return;
    }
    let installation:string|null=null;
    try{installation=localStorage.getItem("localeats-merchant-push-installation:"+uid);}catch { /* Browser storage may be blocked; continue without a cached push device ID. */ }
    if(!installation){
      setPushTestStatus("Register push notifications first.");
      toast.error("Register push notifications first.");return;
    }
    setPushTestState("countdown");
    setPushTestStatus("Test scheduled. Switch apps now. Sending in 7 seconds.");
    toast.info("Sending a test in 7 seconds. Switch apps now.");
    const generation=merchantPushIntentGeneration();
    pushTestTimer.current=setTimeout(async()=>{
      pushTestTimer.current=null;
      if(firebaseAuth.currentUser?.uid!==uid||merchantPushIntentGeneration()!==generation||
        !await merchantPushSession.allowed(uid,installation!).catch(()=>false)){
        setPushTestState("idle");
        setPushTestStatus("Signed-in merchant changed. Test cancelled.");
        return;
      }
      setPushTestState("sending");
      setPushTestStatus("Contacting Firebase for this device…");
      try{
        await MerchantApi.sendTestPushNotification(installation!);
        setPushTestStatus("Firebase accepted the test request. Delivery is unconfirmed. Check this device for the alert.");
        toast.success("Firebase accepted the test. Did this device show an alert?");
      }catch(error){
        const message=error instanceof Error?error.message:"Test alert could not be sent.";
        setPushTestStatus(message);
        toast.error(message);
      }finally{setPushTestState("idle");}
    },7000);
  };


  const playNotificationSound = useCallback((isRepeating = false, styleOverride?: "calm" | "friendly" | "sparkle") => {
    // Stop previous playing sound if active
    if (activeSoundRef.current) {
      try {
        activeSoundRef.current.pause();
      } catch (err) {
        console.warn("Error pausing previous audio ref:", err);
      }
      activeSoundRef.current = null;
    }

    // Vibrate if supported
    if ("vibrate" in navigator) {
      navigator.vibrate([200, 100, 200, 100, 200]);
    }

    const style = merchantAlertStyle(styleOverride || soundStyle);
    const vol = Number.isFinite(soundVolume) ? Math.min(1, Math.max(0, soundVolume / 100)) : 0.7; // 0.0 to 1.0

    let audioControl: { pause: () => void } = { pause: () => {} };

    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) {
        // Local calm chime fallback; no outside audio request.
        const audio = new Audio("/pickup-chime.wav");
        audio.volume = vol;
        if (isRepeating) {
          audio.loop = true;
          setTimeout(() => { audio.pause(); }, 10000);
        }
        audio.play().catch((e) => console.log("Audio play blocked or failed:", e));
        audioControl = { pause: () => audio.pause() };
        activeSoundRef.current = audioControl;
        return audioControl;
      }

      const ctx = new AudioContextClass();
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(vol * 0.15, ctx.currentTime); // Node scale volume for comfort
      masterGain.connect(ctx.destination);

      const now = ctx.currentTime;

      if (style === "calm") {
        // High-end dual glass chime
        const notes = [
          { freq: 659.25, time: 0 },   // E5
          { freq: 830.61, time: 0.1 },  // G#5
          { freq: 987.77, time: 0.2 }   // B5
        ];

        notes.forEach(({ freq, time }) => {
          const osc = ctx.createOscillator();
          const gainNode = ctx.createGain();

          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, now + time);

          gainNode.gain.setValueAtTime(0, now + time);
          gainNode.gain.linearRampToValueAtTime(0.8, now + time + 0.04);
          gainNode.gain.exponentialRampToValueAtTime(0.001, now + time + 0.8);

          osc.connect(gainNode);
          gainNode.connect(masterGain);

          osc.start(now + time);
          osc.stop(now + time + 0.8);
        });
      } else if (style === "friendly") {
        // Cozy organic bubble pop (marimba tap)
        const notes = [
          { freq: 440.00, time: 0, dur: 0.15 },
          { freq: 554.37, time: 0.05, dur: 0.2 }
        ];

        notes.forEach(({ freq, time, dur }) => {
          const osc = ctx.createOscillator();
          const gainNode = ctx.createGain();
          const filter = ctx.createBiquadFilter();

          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + time);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + time + dur);

          filter.type = "lowpass";
          filter.frequency.setValueAtTime(1200, now + time);

          gainNode.gain.setValueAtTime(0, now + time);
          gainNode.gain.linearRampToValueAtTime(1.0, now + time + 0.01);
          gainNode.gain.exponentialRampToValueAtTime(0.001, now + time + dur);

          osc.connect(filter);
          filter.connect(gainNode);
          gainNode.connect(masterGain);

          osc.start(now + time);
          osc.stop(now + time + dur);
        });
      } else if (style === "sparkle") {
        // Bright shining cascading glockenspiel
        const notes = [
          { freq: 523.25, time: 0 },
          { freq: 659.25, time: 0.06 },
          { freq: 783.99, time: 0.12 },
          { freq: 1046.50, time: 0.18 }
        ];

        notes.forEach(({ freq, time }) => {
          const osc = ctx.createOscillator();
          const gainNode = ctx.createGain();

          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + time);

          gainNode.gain.setValueAtTime(0, now + time);
          gainNode.gain.linearRampToValueAtTime(0.6, now + time + 0.01);
          gainNode.gain.exponentialRampToValueAtTime(0.001, now + time + 0.6);

          osc.connect(gainNode);
          gainNode.connect(masterGain);

          const subOsc = ctx.createOscillator();
          const subGain = ctx.createGain();
          subOsc.type = "triangle";
          subOsc.frequency.setValueAtTime(freq / 2, now + time);
          subGain.gain.setValueAtTime(0, now + time);
          subGain.gain.linearRampToValueAtTime(0.2, now + time + 0.01);
          subGain.gain.exponentialRampToValueAtTime(0.001, now + time + 0.3);

          subOsc.connect(subGain);
          subGain.connect(masterGain);

          osc.start(now + time);
          osc.stop(now + time + 0.6);
          subOsc.start(now + time);
          subOsc.stop(now + time + 0.3);
        });
      }

      // If repeating is true, schedule recurring oscillator runs
      let repeatInterval: ReturnType<typeof setInterval> | null = null;
      if (isRepeating) {
        let count = 0;
        repeatInterval = setInterval(() => {
          count++;
          if (count >= 5) { // Stop repeating after 10-12s
            if (repeatInterval) clearInterval(repeatInterval);
            return;
          }
          const repNow = ctx.currentTime;
          if (style === "calm") {
            const notes = [{ freq: 659.25, time: 0 }, { freq: 830.61, time: 0.1 }, { freq: 987.77, time: 0.2 }];
            notes.forEach(({ freq, time }) => {
              const osc = ctx.createOscillator();
              const gainNode = ctx.createGain();
              osc.type = "triangle";
              osc.frequency.setValueAtTime(freq, repNow + time);
              gainNode.gain.setValueAtTime(0, repNow + time);
              gainNode.gain.linearRampToValueAtTime(0.8, repNow + time + 0.04);
              gainNode.gain.exponentialRampToValueAtTime(0.001, repNow + time + 0.8);
              osc.connect(gainNode); gainNode.connect(masterGain);
              osc.start(repNow + time); osc.stop(repNow + time + 0.8);
            });
          } else if (style === "friendly") {
            const notes = [{ freq: 440.00, time: 0, dur: 0.15 }, { freq: 554.37, time: 0.05, dur: 0.2 }];
            notes.forEach(({ freq, time, dur }) => {
              const osc = ctx.createOscillator();
              const gainNode = ctx.createGain();
              const filter = ctx.createBiquadFilter();
              osc.type = "sine";
              osc.frequency.setValueAtTime(freq, repNow + time);
              osc.frequency.exponentialRampToValueAtTime(freq * 0.9, repNow + time + dur);
              filter.type = "lowpass"; filter.frequency.setValueAtTime(1200, repNow + time);
              gainNode.gain.setValueAtTime(0, repNow + time);
              gainNode.gain.linearRampToValueAtTime(1.0, repNow + time + 0.01);
              gainNode.gain.exponentialRampToValueAtTime(0.001, repNow + time + dur);
              osc.connect(filter); filter.connect(gainNode); gainNode.connect(masterGain);
              osc.start(repNow + time); osc.stop(repNow + time + dur);
            });
          } else if (style === "sparkle") {
            const notes = [{ freq: 523.25, time: 0 }, { freq: 659.25, time: 0.06 }, { freq: 783.99, time: 0.12 }, { freq: 1046.50, time: 0.18 }];
            notes.forEach(({ freq, time }) => {
              const osc = ctx.createOscillator();
              const gainNode = ctx.createGain();
              osc.type = "sine";
              osc.frequency.setValueAtTime(freq, repNow + time);
              gainNode.gain.setValueAtTime(0, repNow + time);
              gainNode.gain.linearRampToValueAtTime(0.6, repNow + time + 0.01);
              gainNode.gain.exponentialRampToValueAtTime(0.001, repNow + time + 0.6);
              osc.connect(gainNode); gainNode.connect(masterGain);

              const subOsc = ctx.createOscillator();
              const subGain = ctx.createGain();
              subOsc.type = "triangle";
              subOsc.frequency.setValueAtTime(freq / 2, repNow + time);
              subGain.gain.setValueAtTime(0, repNow + time);
              subGain.gain.linearRampToValueAtTime(0.2, repNow + time + 0.01);
              subGain.gain.exponentialRampToValueAtTime(0.001, repNow + time + 0.3);
              subOsc.connect(subGain); subGain.connect(masterGain);

              osc.start(repNow + time); osc.stop(repNow + time + 0.6);
              subOsc.start(repNow + time); subOsc.stop(repNow + time + 0.3);
            });
          }
        }, 2200);
      }

      audioControl = {
        pause: () => {
          if (repeatInterval) {
            clearInterval(repeatInterval);
          }
          try {
            if (ctx.state !== "closed") {
              ctx.close().catch(() => {});
            }
          } catch (err) {
            console.warn("Error stopping synth:", err);
          }
        }
      };

      if(!isRepeating)setTimeout(()=>audioControl.pause(),1200);
      activeSoundRef.current = audioControl;
      return audioControl;
    } catch (e) {
      console.warn("Synthesizer error, fallback:", e);
      return { pause: () => {} };
    }
  }, [soundStyle, soundVolume]);

  // Alert only for newly observed, verified pickup IDs, not just a change
  // in the pending COUNT. One collected/accepted and one new arrival may leave
  // the total unchanged; that must still raise an alert.
  useEffect(() => {
    const scope = user && currentShop && merchantShopGate.status === "ready"
      ? String(user.id) + ":" + String(currentShop.id) : null;
    if (!scope) {
      merchantAlertAudio.current.reconcile(null,new Set(),false);
      notifiedPendingOrders.current={scope:null,ids:new Set()};
      return;
    }
    const pendingIds=new Set(orders.filter(o=>o.status==="pending" &&
      String(o.shop_id)===String(currentShop?.id)).map(o=>String(o.id)));
    const prev=notifiedPendingOrders.current;
    const known=prev.scope===scope ? prev.ids : new Set<string>();
    const newIds=[...pendingIds].filter(id=>!known.has(id));
    notifiedPendingOrders.current={scope,ids:pendingIds};
    merchantAlertAudio.current.reconcile(scope,pendingIds,soundAlerts);
    if (!newIds.length) return;
    const stop=merchantAlertAudio.current.start(scope,new Set(newIds),()=>soundAlerts ? playNotificationSound(activeTab !== "orders") : null);
    toast.success("NEW PICKUP ORDER RECEIVED",{
      description:newIds.length + " new order" + (newIds.length===1?"":"s") +
        ". Open Orders to accept and start preparation.",
      duration:15000,
      icon:<Bell className="text-primary animate-bounce"/>,
      action:{label:"VIEW ORDERS",onClick:()=>{merchantAlertAudio.current.acknowledge();setActiveTab("orders");}},
      onDismiss:stop,onAutoClose:stop,
    });
  }, [orders,soundAlerts,user,currentShop,merchantShopGate.status,playNotificationSound,setActiveTab,activeTab]);

  useEffect(()=>{
    if(activeTab==="orders"||!soundAlerts){merchantAlertAudio.current.acknowledge();}
  },[activeTab,soundAlerts]);
  useEffect(()=>()=>{merchantAlertAudio.current.acknowledge();activeSoundRef.current?.pause();},[]);

  const processAndSetOrders = useCallback((firestoreOrdersList: Order[], supabaseOrdersList: Order[] = []) => {
    // Merge Orders by unique string ID, prioritizing latest updated_at or created_at
    const orderMap = new Map<string, Order>();
    
    // Insert Supabase orders first
    supabaseOrdersList.forEach((order) => {
      orderMap.set(String(order.id), order);
    });

    // Insert Firestore orders (merges or adds new orders from client app)
    firestoreOrdersList.filter(order=>!isPickupOrder(order)).forEach((order) => {
      const existing = orderMap.get(String(order.id));
      if (!existing) {
        orderMap.set(String(order.id), order);
      } else {
        const existingTime = new Date(existing.updated_at || existing.created_at || 0).getTime();
        const incomingTime = new Date(order.updated_at || order.created_at || 0).getTime();
        if (incomingTime >= existingTime) {
          orderMap.set(String(order.id), { ...existing, ...order });
        }
      }
    });

    const combinedOrders = Array.from(orderMap.values());

    // Sort by created_at descending
    combinedOrders.sort((a, b) => {
      const timeA = new Date(a.created_at || 0).getTime();
      const timeB = new Date(b.created_at || 0).getTime();
      return timeB - timeA;
    });

    // Confirmed orders stay only in component memory; customer details must not
    // survive logout or shop-switch in shared-browser localStorage.
    setOrders(combinedOrders);
  }, []);

  // Orders are always read from the authenticated API. Keep only the current
  // shop's verified rows, in component memory, never in browser storage.
  const orderReadCoordinator = useRef(createMerchantOrderReadCoordinator<Record<string, unknown>>());
  const orderReadShopId = currentShop?.id == null ? null : String(currentShop.id);
  const orderReadScope = user && merchantShopGate.status === "ready" && orderReadShopId
    ? JSON.stringify([user.id,orderReadShopId]) : null;
  const [orderReadStatus,setOrderReadStatus] = useState<{
    state:"unverified"|"fresh"|"failed";lastSuccessAt:number|null;
  }>({state:"unverified",lastSuccessAt:null});

  // Invalidate and clear prior shop/account orders before the browser paints.
  // A stale inbox can stay visible only during a failed refresh of the SAME scope.
  useLayoutEffect(()=>{
    orderReadCoordinator.current.activate(orderReadScope);
    setOrders([]);
    setOrderReadStatus({state:"unverified",lastSuccessAt:null});
    return ()=>orderReadCoordinator.current.activate(null);
  },[orderReadScope]);

  const fetchOrders = useCallback(async () => {
    if (!orderReadScope || !orderReadShopId) {
      setOrders([]);
      return;
    }

    const result = await orderReadCoordinator.current.refresh(orderReadScope, async(signal,current)=>{
      const data = await MerchantApi.getOrders(signal,current);
      return data;
    });
    if (result.kind === "stale") return;
    if (!orderReadCoordinator.current.isCurrent(orderReadScope,result)) return;
    if (result.kind === "failed") {
      // Explicit access denial is not a transient connection failure. Discard
      // prior rows instead of retaining another potentially revoked view.
      if (result.error instanceof MerchantApiError && [401,403].includes(result.error.status ?? 0)) {
        setOrders([]);
        setOrderReadStatus({state:"failed",lastSuccessAt:null});
        return;
      }
      // Keep the last verified rows visible, but clearly label them stale.
      // Polling must not flood the merchant with a new toast every 15 seconds.
      console.warn("[Orders Sync] Authoritative API unavailable:", result.error);
      setOrderReadStatus(previous => ({...previous,state:"failed"}));
      return;
    }
    const apiOrders = result.rows
      .filter(d=>String(d.shop_id)===orderReadShopId)
      .map((d: Record<string, unknown>) => ({
        ...d,
        id: String(d.id),
        total_price: Number(d.total_price ?? d.price ?? 0),
      })) as Order[];
    processAndSetOrders([], apiOrders);
    setOrderReadStatus({state:"fresh",lastSuccessAt:Date.now()});
  }, [orderReadScope,orderReadShopId,processAndSetOrders]);

  const verifyShopConnection = useCallback(async()=>{
    const uid=firebaseAuth.currentUser?.uid;
    if(!uid||!navigator.onLine)return false;
    const verifiedShop=await resolveMerchantShop(uid,true);
    if(!verifiedShop||firebaseAuth.currentUser?.uid!==uid)return false;
    void fetchOrders();
    return true;
  },[resolveMerchantShop,fetchOrders]);

  const menuReadShopId=currentShop?.id == null ? null : String(currentShop.id);
  const menuReadRevision=verifiedMenuRevision(currentShop?.menu_revision);
  const menuReadScope=merchantShopGate.status==="ready" ? merchantMenuScope(user?.id,menuReadShopId) : null;
  const menuReadNeeded=isNotificationCenterOpen||["dashboard","menu","marketing","insights"].includes(activeTab);
  const orderReadNeeded=pickupOrderingEnabled()||isNotificationCenterOpen||["dashboard","orders","marketing","coupons","insights","payments"].includes(activeTab);
  const [menuReadStatus,setMenuReadStatus]=useState<{scope:string|null;state:"loading"|"ready"|"failed"}>({scope:null,state:"loading"});
  const menuReadRequest = useRef(0);
  const refreshAfterAction = useCallback(async () => {
    if(!orderReadScope||!orderReadCoordinator.current.invalidate(orderReadScope))return;
    setOrderReadStatus(previous=>({...previous,state:"unverified"}));
    await fetchOrders();
  },[orderReadScope,fetchOrders]);
  useEffect(()=>{const refresh=()=>{void refreshAfterAction();};window.addEventListener("merchant-pickup-order-confirmed",refresh);return()=>window.removeEventListener("merchant-pickup-order-confirmed",refresh);},[refreshAfterAction]);
  // FCM may wake an open page, but never trust the payload as an order:
  // always fetch the verified, shop-scoped authoritative API inbox.
  useEffect(()=>{
    if(!orderReadScope)return;
    let active=true;
    let unsubscribe: (()=>void)|undefined;
    const ownsAlert=async(installation:string|undefined)=>{
      const uid=firebaseAuth.currentUser?.uid;
      const generation=merchantPushIntentGeneration();
      return Boolean(active&&uid&&await merchantPushSession.allowed(uid,installation).catch(()=>false)&&
        active&&firebaseAuth.currentUser?.uid===uid&&generation===merchantPushIntentGeneration());
    };
    void onForegroundMessage(payload=>{
      if(!active)return;
      void ownsAlert(payload.data?.installation_id).then(owned=>{
        if(!owned)return;
        if(payload.data?.type==="pickup_new_order")void fetchOrders();
        if(payload.data?.type==="merchant_push_test")
          toast.success("Test push reached this open dashboard. Test again with the dashboard in the background.");
      });
    }).then(fn=>{
      if (typeof fn !== "function") return;
      if (!active) fn();
      else unsubscribe=fn;
    });
    const fromWorker=(event:MessageEvent)=>{
      void ownsAlert(event.data?.installation_id).then(owned=>{
        if(!owned)return;
        if(event.data?.type==="merchant-pickup-order-push"){setActiveTab("orders");void fetchOrders();}
      });
    };
    navigator.serviceWorker?.addEventListener("message",fromWorker);
    return()=>{
      active=false;
      unsubscribe?.();
      navigator.serviceWorker?.removeEventListener("message",fromWorker);
    };
  },[orderReadScope,fetchOrders]);


  const fetchAllMenuItems = useCallback(async (force=false) => {
    const request = ++menuReadRequest.current;
    if (!menuReadScope || !menuReadShopId) { setMenuItems([]);setMenuReadStatus({scope:null,state:"loading"});return; }
    // Keep same-shop verified menu facts visible during a background refresh.
    setMenuReadStatus(previous=>!force && previous.scope===menuReadScope && previous.state==="ready" ? previous : {scope:menuReadScope,state:"loading"});
    let deadline:ReturnType<typeof setTimeout>|undefined;
    try { const rows = await Promise.race([MerchantApi.getMenuItems(menuReadShopId,force),new Promise<never>((_resolve,reject)=>{deadline=setTimeout(()=>reject(Error("Menu read timed out")),15000);})]); if (request === menuReadRequest.current) {setMenuItems(rows);setMenuReadStatus({scope:menuReadScope,state:"ready"});} }
    catch { if (request === menuReadRequest.current) {setMenuItems([]);setMenuReadStatus({scope:menuReadScope,state:"failed"});} }
    finally{clearTimeout(deadline);}
  }, [menuReadScope,menuReadShopId]);
  useLayoutEffect(()=>{
    menuReadRequest.current++;
    setMenuItems([]);
    setMenuReadStatus({scope:menuReadScope,state:"loading"});
  },[menuReadScope]);
  useEffect(()=>{
    if(!menuReadScope || !menuReadNeeded)return;
    const refresh=()=>{if(document.visibilityState==="visible" && navigator.onLine)void fetchAllMenuItems();};
    refresh();
    const interval=window.setInterval(refresh,120_000);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    const recover=()=>void fetchAllMenuItems(true);
    window.addEventListener("merchant-menu-confirmed",refresh);
    window.addEventListener("merchant-menu-uncertain",recover);
    return ()=>{
      menuReadRequest.current++;window.clearInterval(interval);
      window.removeEventListener("focus",refresh);
      document.removeEventListener("visibilitychange",refresh);
      window.removeEventListener("merchant-menu-confirmed",refresh);
      window.removeEventListener("merchant-menu-uncertain",recover);
    };
  },[menuReadScope,menuReadNeeded,menuReadRevision,fetchAllMenuItems]);

  const fetchShops = useCallback(async () => {
    if (!user) {
      clearVerifiedShopOwnership();
      clearMerchantShopOperationalCache();
      setShops([]);
      setMenuItems([]);
      setOrders([]);
      setMerchantShopGate({ status: "checking" });
      return;
    }

    await refreshAuthoritativeMerchantShop();
  }, [user, refreshAuthoritativeMerchantShop]);

  useEffect(()=>{
    if(!user) return;
    const refresh=()=>{if(document.visibilityState==="visible" && navigator.onLine)void fetchShops();};
    const timer=setInterval(refresh,30000);
    window.addEventListener("focus",refresh);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[user,fetchShops]);

  // Animate only the icon for the page to which a verified new alert belongs.
  // The cue is visual only; it never acknowledges messages or changes data.
  const {pulses:navAttention,pulseForTopic:pulseNavNotice}=usePageNotificationAttention({
    scope:orderReadScope && menuReadScope===orderReadScope && merchantShopGate.status==="ready" ? orderReadScope : null,
    ordersFresh:orderReadStatus.state==="fresh",
    orders,
    menuFresh:menuReadStatus.scope===menuReadScope && menuReadStatus.state==="ready",
    menuItems,
    activeTab,
  });

  const { serviceLoading } = useAppInitializer({
    user,
    role: "merchant",
    fetchOrders,
    fetchShops,
    fetchAllMenuItems,
    authReady: isAuthReady,
    initializeShops: false,
    initializeMenu: false,
    initializeOrders: false,
    operationalReady: merchantShopGate.status === "ready" && Boolean(currentShop),
  });

  // Polling is a recovery mechanism, not an alternative order authority.
  // Read only while the app is visible/online, and reconcile on focus or
  // visibility return. The coordinator coalesces overlapping triggers.
  useEffect(() => {
    if (!orderReadScope || !orderReadNeeded) return;
    const refreshVisibleOrders = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void fetchOrders();
    };
    refreshVisibleOrders();
    const pollingInterval = setInterval(refreshVisibleOrders, 15000);
    window.addEventListener("focus", refreshVisibleOrders);
    document.addEventListener("visibilitychange", refreshVisibleOrders);
    window.addEventListener("online", refreshVisibleOrders);
    return () => {
      clearInterval(pollingInterval);
      window.removeEventListener("focus", refreshVisibleOrders);
      document.removeEventListener("visibilitychange", refreshVisibleOrders);
      window.removeEventListener("online", refreshVisibleOrders);
    };
  }, [orderReadScope,fetchOrders,orderReadNeeded]);

  // The launch pilot has no approved server-authoritative bulk-delete endpoint.
  const deleteAllOrders = () => {
    toast.error("Bulk order deletion is unavailable during the pickup pilot. Orders are retained for audit and recovery.");
  };

  const { updateOrderStatus, requestRider, dispatchOrderToRider, convertOrderToPickup, unassignRider } = useOrderWorkflow({
    orders,
    setOrders,
    menuItems,
    setMenuItems,
    currentShop,
    supabase,
    fetchOrders:refreshAfterAction,
  });

  // --- Real-Time Connection Heartbeat & Print Queue Manager ---
  // The same real Firebase account and exact API-verified, approved shop must
  // own every queue operation. A new session object fences even A → B → A.
  const printMerchantUid = isAuthReady && !isSessionChecking &&
    merchantShopGate.status === "ready" && currentShop &&
    currentShop.owner_id === user?.id && user?.id &&
    String(merchantShopGate.shop.id) === String(currentShop.id)
      ? user.id : null;
  const printShopId = printMerchantUid && currentShop ? String(currentShop.id) : null;
  const printAuthUser = firebaseAuth.currentUser;

  const loadFailedPrints = useCallback(async (session: PrintQueueSession) => {
    if (!session.isCurrent()) return;
    const request = ++failedPrintRequest.current;
    try {
      const list = await getFailedPrints(session);
      if (session.isCurrent() && request === failedPrintRequest.current) setFailedPrints(list);
    } catch {
      if (session.isCurrent() && request === failedPrintRequest.current) {
        setFailedPrints([]);
        toast.error("Could not open the receipt queue. Close older LocalEats tabs and retry.");
      }
    }
  }, []);

  useLayoutEffect(() => {
    invalidatePrintSession();
    if (!printMerchantUid || !printShopId || printAuthUser?.uid !== printMerchantUid ||
        verifiedMerchantUid.current !== printMerchantUid) return;
    const controller = new AbortController();
    const session = {
      scope: { merchantUid: printMerchantUid, shopId: printShopId },
      signal: controller.signal,
      isCurrent: (): boolean => printSessionRef.current === session && !controller.signal.aborted &&
        firebaseAuth.currentUser === printAuthUser && verifiedMerchantUid.current === printMerchantUid,
      invalidate: () => controller.abort(),
    };
    printSessionRef.current = session;
    void loadFailedPrints(session);
    return invalidatePrintSession;
  }, [printMerchantUid, printShopId, printAuthUser, invalidatePrintSession, loadFailedPrints]);

  // Handle automatic database connection re-hydration upon recovery
  useEffect(() => {
    const isCurrentlyOffline = isOffline;
    if (!isCurrentlyOffline && wasOffline.current) {
      toast.info("Connection detected. Verifying orders with LocalEats...", {
        description: "The order list remains unverified until a successful API refresh. Old offline edits are not replayed.",
        duration: 5000,
      });
      void fetchOrders();
    }
    wasOffline.current = isCurrentlyOffline;
  }, [isOffline, fetchOrders]);

  // Recover authoritative server state only. Never replay legacy IndexedDB
  // order/menu commands directly into Firestore on reconnect or SW messages.
  useEffect(() => {
    const reconcileFromServer = () => {
      if (merchantShopGate.status === "error") {void fetchShops();return;}
      if (merchantShopGate.status !== "ready" || !currentShop) return;
      if(orderReadNeeded)void fetchOrders();
      void fetchShops();
      if(menuReadNeeded)void fetchAllMenuItems();
    };
    const handleOnline = () => {
      setIsOffline(false);
      setOrderReadStatus({state:"unverified",lastSuccessAt:null});
      setDismissedOfflineOverlay(false);
      reconcileFromServer();
    };
    const handleOffline = () => {
      setIsOffline(true);
      setOrderReadStatus({state:"unverified",lastSuccessAt:null});
      setDismissedOfflineOverlay(false);
    };
    const handleSWMessage = (event: MessageEvent) => {
      if (event.data?.type === "TRIGGER_OFFLINE_SYNC") reconcileFromServer();
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSWMessage);
    }
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSWMessage);
      }
    };
  }, [fetchOrders, fetchShops, fetchAllMenuItems, merchantShopGate.status, currentShop,menuReadNeeded,orderReadNeeded]);

  // --- ESC/POS Printing Actions ---
  const printOrderState = useRef({state:orderReadStatus.state,orders,shopId:orderReadShopId});
  const currentPrintReadState = !orderReadScope ? "unverified" : isOffline ? "failed" : orderReadStatus.state;
  useLayoutEffect(()=>{printOrderState.current={state:currentPrintReadState,orders,shopId:orderReadShopId};},[currentPrintReadState,orders,orderReadShopId]);
  const findVerifiedPrintRow=(id:string)=>{const snapshot=printOrderState.current;return confirmedPrintOrder(snapshot.state,snapshot.orders,snapshot.shopId,id);};

  const handlePrintDirect = async (order: Order, method: "bluetooth" | "usb") => {
    const session = printSessionRef.current;
    if (!session?.isCurrent() || String(order.shop_id) !== session.scope.shopId ||
        findVerifiedPrintRow(order.id)!==order) {
      toast.error("This receipt is not available for the current verified shop.");
      return;
    }
    const canContinue=()=>session.isCurrent()&&findVerifiedPrintRow(order.id)===order;
    const transport = method === "bluetooth" ? "Bluetooth" : "USB";
    toast.info("Running pre-flight printer diagnostic...");
    setPrintingHardwareLoading(true);
    let bytes: Uint8Array | undefined;
    try {
      bytes = generateReceiptBytes(order, currentShop?.name || "LocalEats Merchant", printingFormat === "58mm" ? 58 : 80);
      const diag = await checkPrinterConnectivity(method);
      if (!canContinue()) {if(session.isCurrent())toast.error("Order changed or could not be verified. Refresh before printing.");return;}
      if (!diag.supported) {
        toast.error(`Diagnostic: ${diag.statusText}`);
        return;
      }
      if (method === "bluetooth") await printViaBluetooth(bytes, canContinue);
      else await printViaUSB(bytes, canContinue);
      if (canContinue()) toast.success(`Receipt printed successfully via Web ${transport}!`);
      else if(session.isCurrent())toast.error("Print outcome uncertain. Check the physical ticket before retrying.");
    } catch (err: unknown) {
      if (!session.isCurrent()) return;
      const errorMsg = err instanceof Error ? err.message : String(err);
      try {
        if (!bytes) throw Error("Receipt could not be generated.");
        await queueFailedPrint({
          id: `print-${Date.now()}-${order.id}`,
          orderId: order.id,
          customerName: order.customer_name || "Guest",
          createdAt: new Date().toISOString(),
          binaryData: Array.from(bytes),
        }, session);
        if (!session.isCurrent()) return;
        toast.error(`Web ${transport} print failed: ${errorMsg}. Saved to offline queue.`);
        void loadFailedPrints(session);
      } catch {
        if (session.isCurrent()) toast.error(`Web ${transport} print failed. The receipt was not saved to the offline queue.`);
      }
    } finally {
      if (session.isCurrent()) setPrintingHardwareLoading(false);
    }
  };

  const handlePrintBluetoothDirect = (order: Order) => handlePrintDirect(order, "bluetooth");
  const handlePrintUSBDirect = (order: Order) => handlePrintDirect(order, "usb");

  const retryQueuedPrintDirect = async (selectedJob: QueuedPrintJob) => {
    const session = printSessionRef.current;
    if (!session?.isCurrent() || !ownsPrintJob(selectedJob, session.scope) || !findVerifiedPrintRow(selectedJob.orderId)) return;
    toast.info("Receipt Printing Requested");
    setPrintingHardwareLoading(true);
    try {
      // Re-read exact scoped job, then regenerate from the currently verified row.
      const job = await getFailedPrint(selectedJob.id, session);
      if (!session.isCurrent() || !job) return;
      const row=findVerifiedPrintRow(job.orderId);
      if(!row||String(row.shop_id)!==session.scope.shopId)return;
      const canContinue=()=>session.isCurrent()&&findVerifiedPrintRow(job.orderId)===row;
      const bytes=generateReceiptBytes(row,currentShop?.name||"LocalEats Merchant",printingFormat==="58mm"?58:80);
      if ((navigator as Navigator & { bluetooth?: unknown }).bluetooth) {
        toast.info("Attempting print retry over Bluetooth...");
        await printViaBluetooth(bytes, canContinue);
      } else {
        toast.info("Attempting print retry over USB...");
        await printViaUSB(bytes, canContinue);
      }
      if (!canContinue()) {if(session.isCurrent())toast.error("Print outcome uncertain. Check the physical ticket before retrying.");return;}
      await deleteFailedPrint(job.id, session);
      if (!session.isCurrent()) return;
      toast.success("Retry Print Succeeded! Removing job from queue.");
      void loadFailedPrints(session);
    } catch (err: unknown) {
      if (!session.isCurrent()) return;
      const errorMsg = err instanceof Error ? err.message : String(err);
      toast.error(`Print retry failed: ${errorMsg}. Check the queue before retrying.`);
    } finally {
      if (session.isCurrent()) setPrintingHardwareLoading(false);
    }
  };

  const clearPrintQueue = async () => {
    const session = printSessionRef.current;
    if (!session?.isCurrent()) return;
    try {
      for (const job of await getFailedPrints(session)) {
        await deleteFailedPrint(job.id, session);
      }
      if (!session.isCurrent()) return;
      toast.info("Offline failed print queue cleared completely.");
      void loadFailedPrints(session);
    } catch {
      if (session.isCurrent()) {
        toast.error("Could not clear the offline receipt queue. Please retry.");
        void loadFailedPrints(session);
      }
    }
  };

  // Never auto-accept from browser memory, including after a stale reconnect.
  // Future auto-accept requires a separately approved server-authoritative policy.


  const handleSignOut = async () => {
    invalidatePrintSession();
    const signingOut=firebaseAuth.currentUser,uid=signingOut?.uid,scope=merchantPushScope(signingOut);
    let installation:string|null=null;
    try{if(uid)installation=localStorage.getItem("localeats-merchant-push-installation:"+uid);}catch{/* Durable state is still checked. */}
    // Local privacy first; server revocation is a bounded best effort and
    // its pending ID is retained for the same owner on a later online login.
    try{await retireMerchantDevice(scope,true,installation);}
    catch{toast.error("Could not securely stop notifications on this device. Disable browser notifications and retry sign-out.");return;}
    if(uid&&installation&&navigator.onLine&&firebaseAuth.currentUser===signingOut){
      let timer:ReturnType<typeof setTimeout>|undefined;
      try{
        const revoked=await Promise.race([
          MerchantApi.revokePushDevice(installation).catch(()=>false),
          new Promise<false>(resolve=>{timer=setTimeout(()=>resolve(false),1200);}),
        ]);
        if(revoked)await merchantPushSession.forgetRetired(uid,installation);
      }catch{/* Retry remains pending; local notifications are already disabled. */}
      finally{if(timer!==undefined)clearTimeout(timer);}
    }
    if(firebaseAuth.currentUser!==signingOut)return;
    setOrders([]);
    await supabase.auth.signOut();
  };

  if (isSessionChecking || loading || !isAuthReady) {
    return (
      <div className="min-h-screen bg-surface p-6 font-body flex flex-col xl:flex-row gap-6 animate-in fade-in duration-350">
        <div className="hidden xl:flex flex-col w-72 h-[calc(100vh-3rem)] rounded-[2.5rem] bg-surface-container-lowest border border-outline-variant/10 p-6 space-y-8">
          <Skeleton className="h-10 w-3/4 rounded-xl" />
          <div className="space-y-4 pt-4">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
          </div>
        </div>
        <div className="flex-1 rounded-[2.5rem] flex flex-col space-y-12">
          <div className="space-y-6 pt-6 xl:pt-0">
            <div className="flex justify-between items-start">
               <div className="space-y-3">
                 <Skeleton className="h-12 w-64 md:w-80 rounded-2xl" />
                 <Skeleton className="h-4 w-48 rounded-lg" />
               </div>
               <Skeleton className="h-12 w-12 rounded-full" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
               <Skeleton className="h-40 rounded-[2rem]" />
               <Skeleton className="h-40 rounded-[2rem]" />
               <Skeleton className="h-40 rounded-[2rem]" />
            </div>
            <Skeleton className="h-[400px] rounded-[2.5rem]" />
          </div>
        </div>
      </div>
    );
  }

  if (isSessionChecking && !user) {
    console.log("[Render] loading-screen (session checking)");
    return (
      <FirebaseInitializingOverlay 
        message="Checking your sign-in..."
        subtext="Please wait while we confirm your account."
      />
    );
  }

  if (isVerifying) {
    console.log("[Render] verification-pending");
    return (
      <VerificationPending
        email={signupEmail}
        onBack={() => setIsVerifying(false)}
        onVerified={() => {
          setIsVerifying(false);
          setIsEditingProfile(false);
        }}
        onSupport={() => {
          window.location.href = "mailto:support@localeats.com";
        }}
      />
    );
  }

  if (user && merchantShopGate.status === "checking") {
    return (
      <FirebaseInitializingOverlay
        message="Getting your shop ready…"
        subtext="Checking that everything is ready for you."
      />
    );
  }

  if (user && merchantShopGate.status === "no-shop") {
    return (
      <React.Suspense fallback={<DashboardSkeleton />}><CreateShopOnboarding
        onCreated={handleCreatedMerchantShop}
        onSignOut={handleSignOut}
      /></React.Suspense>
    );
  }

  if (user && merchantShopGate.status === "approval-required") {
    return (
      <PendingShopApproval
        shop={merchantShopGate.shop}
        onRefresh={async()=>{await refreshAuthoritativeMerchantShop();}}
        onSignOut={handleSignOut}
      />
    );
  }

  if (user && merchantShopGate.status === "error") {
    return (
      <div className="min-h-screen bg-surface px-4 py-10 text-on-surface">
        <div className="mx-auto flex min-h-[80vh] max-w-xl items-center justify-center">
          <section className="w-full rounded-[2rem] border border-error/15 bg-surface-container-lowest p-8 text-center shadow-xl">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-error/10 text-error">
              <AlertTriangle size={30} />
            </div>
            <h1 className="font-headline text-2xl font-black">We couldn't open your shop.</h1>
            <p className="mt-3 text-sm font-medium leading-6 text-on-surface-variant">{merchantShopGate.message}</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => void refreshAuthoritativeMerchantShop()} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-black text-on-primary">
                <RefreshCw size={18} /> Retry
              </button>
              <button type="button" onClick={() => void handleSignOut()} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-outline-variant/30 px-5 py-3 text-sm font-black text-on-surface-variant hover:bg-surface-container">
                <LogOut size={18} /> Sign Out
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (isEditingProfile && user && firebaseAuth.currentUser?.uid===user.id && verifiedMerchantUid.current===user.id) {
    console.log("[Render] editing-profile");
    return (
      <React.Suspense fallback={<DashboardSkeleton />}>
        <EditProfile
          onBack={() => setIsEditingProfile(false)}
          key={user.id}
          initialData={{
            fullName: user?.user_metadata?.full_name || "",
            email: user?.email || signupEmail,
            phone: user?.user_metadata?.phone || "",
            avatarUrl: user?.user_metadata?.avatar_url || "",
            marketing: user?.user_metadata?.marketing_preferences === true ? true : user?.user_metadata?.marketing_preferences === false ? false : undefined,
            darkMode: user?.user_metadata?.dark_mode ?? darkMode,
          }}
        />
      </React.Suspense>
    );
  }

  if (!user) {
    console.log("[Render] sign-in/sign-up");
    return authView === "signin" ? (
      <SignIn
        onSignUpClick={() => setAuthView("signup")}
        onSuccess={(signedUser) => {
          if (signedUser && firebaseAuth.currentUser?.uid===signedUser.id) {
            optionalStorageSet("localeats_user_session", JSON.stringify(signedUser));
          }
        }}
      />
    ) : (
      <React.Suspense fallback={<DashboardSkeleton />}><SignUp
        onSignInClick={() => setAuthView("signin")}
        onSuccess={(signedUser) => {
          if (signedUser && firebaseAuth.currentUser?.uid===signedUser.id) {
            optionalStorageSet("localeats_user_session", JSON.stringify(signedUser));
            setIsEditingProfile(false);
          }
        }}
      /></React.Suspense>
    );
  }

  console.log("[Render] authenticated-dashboard");

  const pendingOrdersCount = orders.filter(
    (o) => o.status === "pending",
  ).length;
  const lowStockMenuCount = menuReadScope && menuReadStatus.scope===menuReadScope && menuReadStatus.state==="ready"
    ? menuItems.filter(item=>typeof item.stock_quantity==="number" && item.stock_quantity<5).length : 0;

  const navItems: Array<{ id: string; label: string; icon: LucideIcon; badge?: number | null }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "menu", label: "Menu", icon: UtensilsCrossed, badge: lowStockMenuCount>0 ? lowStockMenuCount : null },
    {
      id: "orders",
      label: "Orders",
      icon: ReceiptText,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : null,
    },
    { id: "riders", label: "Riders", icon: Bike },
    { id: "marketing", label: "Marketing", icon: Megaphone },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div
      className={cn(
        "min-h-screen bg-surface selection:bg-primary-fixed selection:text-on-primary-fixed transition-colors duration-300",
        darkMode && "dark",
      )}
    >
      {/* 1. Autoplay Audio & Wake whitelisting entry lock screen */}
      {!isAudioEnabled && (
        <div className="fixed inset-0 bg-zinc-950/95 backdrop-blur-md z-[10000] flex flex-col items-center justify-center p-4 select-none">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-8 max-w-md w-full shadow-2xl text-center space-y-6">
            <div className="mx-auto w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center text-[#FF5A36]">
              <Volume2 size={32} className="stroke-[2.5px] animate-bounce" />
            </div>
            <div className="space-y-2">
              <h2 className="font-headline font-black text-2xl text-zinc-900 dark:text-zinc-50 tracking-tight">
                LocalEatsSA Kitchen Dashboard
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Authorize high-reliability kitchen alarms, prevent screen auto-locking, and register ESC/POS direct thermal print handshakes.
              </p>
            </div>
            
            <div className="bg-zinc-50 dark:bg-zinc-950 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-900 text-left space-y-3">
              <div className="flex gap-3 text-xs">
                <span className="text-[#FF5A36] font-bold">●</span>
                <p className="text-zinc-600 dark:text-zinc-300">
                  <strong>Acoustic Siren Alerter:</strong> Plays a high-volume, dual-tone alarm pattern that halts only on manual resolution of `PENDING` orders.
                </p>
              </div>
              <div className="flex gap-3 text-xs">
                <span className="text-[#FF5A36] font-bold">●</span>
                <p className="text-zinc-600 dark:text-zinc-300">
                  <strong>Screen Wake :</strong> Safeguards continuous screen illumination during busy, high-noise kitchen shifts.
                </p>
              </div>
              <div className="flex gap-3 text-xs">
                <span className="text-[#FF5A36] font-bold">●</span>
                <p className="text-zinc-600 dark:text-zinc-300">
                  <strong>Direct s Interface:</strong> Streams byte-aligned ESC/POS receipts directly over Web Bluetooth and Web USB with IndexedDB queueing.
                </p>
              </div>
            </div>

            <button
              onClick={enableAudio}
              className="w-full py-4 bg-[#FF5A36] hover:bg-[#e04f2f] text-white font-bold rounded-2xl tracking-wider uppercase text-xs shadow-xl shadow-orange-500/10 transition-all duration-200 cursor-pointer active:scale-95"
            >
              Go Online & Initialize Dashboard
            </button>
          </div>
        </div>
      )}

      {/* 2. Real-Time Connection Lost / Database Uplink Overlay */}
      {(!dismissedOfflineOverlay && isOffline) && (
        <div className="fixed inset-0 bg-zinc-950/95 backdrop-blur-md z-[9999] flex flex-col items-center justify-center p-4 select-none">
          <div className="bg-white dark:bg-zinc-900 border border-amber-500/30 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-6">
            <div className="mx-auto w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center text-amber-500">
              <WifiOff size={32} className="stroke-[2.5px] animate-pulse" />
            </div>
            <div className="space-y-2">
              <h2 className="font-headline font-black text-xl text-zinc-900 dark:text-zinc-50 tracking-tight">
                {isOffline ? "No Internet Connection" : "Database Server Unreachable"}
              </h2>
              <p className="text-xs text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider animate-pulse">
                {isOffline ? "Device network connection lost" : "Internet is connected • Cloud database probe slow"}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed pt-1">
                {isOffline
                  ? "Your device is not connected to Wi-Fi or mobile data. We are actively attempting to reconnect."
                  : "Your Wi-Fi or mobile data is active, but the cloud backend is currently taking longer than expected to respond."}
              </p>
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-800/50 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-800 text-left space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-500 font-bold">Network Link:</span>
                <span className={`font-mono font-black text-[10px] ${isOffline ? "text-red-500" : "text-emerald-500"}`}>
                  {isOffline ? "OFFLINE" : "CONNECTED"}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-500 font-bold">Cloud Database:</span>
                <span className="font-mono text-amber-500 font-bold uppercase text-[10px] animate-pulse">
                  RETRYING PROBE...
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-500 font-bold">Local Data:</span>
                <span className="font-mono text-emerald-500 font-bold uppercase text-[10px]">NOT SAVED</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  toast.info("Checking LocalEats connection...");
                  void handleTestConnection();
                }}
                className="w-full py-3 px-4 bg-[#FF5A36] hover:bg-[#e04f2f] text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-md tracking-wide uppercase"
              >
                Retry Connection
              </button>
              <button
                type="button"
                onClick={() => {
                  setDismissedOfflineOverlay(true);
                  toast.info("Offline view only. Orders and changes require server confirmation.");
                }}
                className="w-full py-2.5 px-4 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-xs rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all cursor-pointer"
              >
                Continue in Read-only View
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(p => ({...p, isOpen: false}))}
      />
        {/* Existing Toaster */}
        <Toaster
          position="top-center"
          richColors
          theme={darkMode ? "dark" : "light"}
          closeButton
          expand={true}
        />
        <InstallAppInvite
          eligible={canOfferPwaInstall}
          allowAutoShow={activeTab === "dashboard" && isAudioEnabled && !onboardingOpen &&
            !isNotificationCenterOpen && !criticalWork && !isSavingShopLocation && !kitchenMode}
          appName="LocalEats Merchant"
          storageKey="localeats_merchant_install_defer_v2"
          variant="merchant"
        />

        <NotificationCenterSidePanel isOpen={isNotificationCenterOpen} onClose={() => setIsNotificationCenterOpen(false)}
          orders={orderReadScope?orders:[]} menuItems={menuReadScope&&menuReadStatus.scope===menuReadScope?menuItems:[]}
          orderState={isOffline?"failed":orderReadScope?orderReadStatus.state:"unverified"}
          menuState={isOffline?"failed":menuReadScope&&menuReadStatus.scope===menuReadScope?(menuReadStatus.state==="ready"?"fresh":menuReadStatus.state==="failed"?"failed":"unverified"):"unverified"}
          onRetry={()=>{void fetchOrders();void fetchAllMenuItems(true);}}
          onPreviewTestNotice={isMerchantPreviewSimulatorEnabled()
            ? (topic)=>{setIsNotificationCenterOpen(false);pulseNavNotice(topic);}
            : undefined}
        />        <OnboardingTour
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isOpen={onboardingOpen}
          onComplete={() => {
            setOnboardingOpen(false);
            optionalStorageSet("localeats_onboard_v1", "true");
            toast.success("🎉 Guided onboarding completed! You are fully configured.");
          }}
        />

        {/* Offline Info Modal */}
        <AnimatePresence>
          {showOfflineInfoModal && (
            <div role="dialog" aria-modal="true" className="fixed inset-0 z-[160] flex items-center justify-center p-4">
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowOfflineInfoModal(false)}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto"
              />

              {/* Modal Box */}
              <motion.div
                initial={{ scale: 0.95, opacity: 0, y: 15 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 15 }}
                className="relative bg-white dark:bg-zinc-900 border border-outline-variant/15 rounded-3xl p-6 shadow-2xl max-w-md w-full pointer-events-auto text-on-surface"
              >
                {/* Header */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500">
                    <WifiOff size={24} />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono font-black text-amber-500 uppercase tracking-widest flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                      Connection Unavailable
                    </div>
                    <h3 className="font-headline font-black text-lg text-on-surface tracking-tight mt-0.5">
                      Safe Connection Recovery
                    </h3>
                  </div>
                </div>

                {/* Subtitle */}
                <p className="text-xs text-on-surface-variant/80 leading-relaxed mb-5">
                  Your device cannot reach the ordering service. You can review this screen, but business changes need online server confirmation.
                </p>

                {/* Status Grid */}
                <div className="space-y-3 mb-6">
                  {/* Status Item 1 */}
                  <div className="flex gap-3 p-3 rounded-2xl bg-on-surface/[0.02] border border-outline-variant/5">
                    <div className="text-emerald-500 shrink-0 mt-0.5">
                      <Circle size={15} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black tracking-tight text-on-surface">No Offline Order Writes</h4>
                      <p className="text-[10px] text-on-surface-variant/75 mt-0.5">
                        Orders and menu changes are never considered saved without a successful server response.
                      </p>
                    </div>
                  </div>

                  {/* Status Item 2 */}
                  <div className="flex gap-3 p-3 rounded-2xl bg-on-surface/[0.02] border border-outline-variant/5">
                    <div className="text-emerald-500 shrink-0 mt-0.5">
                      <Circle size={15} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black tracking-tight text-on-surface">Fresh Server Confirmation</h4>
                      <p className="text-[10px] text-on-surface-variant/75 mt-0.5">
                        Reconnect and refresh to verify current orders, menu changes and shop status. Offline actions are not automatically submitted.
                      </p>
                    </div>
                  </div>

                  {/* Status Item 3 */}
                  <div className="flex gap-3 p-3 rounded-2xl bg-on-surface/[0.02] border border-outline-variant/5">
                    <div className="text-primary shrink-0 mt-0.5 animate-pulse">
                      <Activity size={15} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black tracking-tight text-on-surface">Verified Data on Reconnect</h4>
                      <p className="text-[10px] text-on-surface-variant/75 mt-0.5">
                        The latest order and payment status must come from an authenticated server read after reconnecting.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2.5">
                  <button
                    onClick={handleTestConnection}
                    disabled={testingConnection}
                    className="w-full py-3.5 bg-primary text-on-primary font-black rounded-xl text-xs uppercase tracking-widest hover:bg-opacity-90 active:scale-98 transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-primary/10"
                  >
                    {testingConnection ? (
                      <>
                        <Loader2 className="animate-spin" size={14} />
                        Testing Connection...
                      </>
                    ) : (
                      "Perform Connection Diagnosis"
                    )}
                  </button>

                  <button
                    onClick={() => setShowOfflineInfoModal(false)}
                    className="w-full py-3 bg-on-surface/5 text-on-surface-variant hover:text-on-surface hover:bg-on-surface/10 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Dismiss Information
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Auto-Accept Orders Confirm Modal */}
        <ConfirmModal
          isOpen={showAutoAcceptModal}
          title="Enable Automated Auto-Accept?"
          message="Enabling Auto-Accept will cause all incoming orders to instantly bypass manual review and move directly into your Preparing queue. Customer notes will not be shown before accepting, and you will not have the chance to adjust delivery estimated times. Please ensure you are ready to fulfill all incoming orders."
          confirmText="Yes, Enable Auto-Accept"
          cancelText="Cancel"
          onConfirm={() => {
            setAutoAcceptOrders(false);
            setShowAutoAcceptModal(false);
            toast.info("Auto-Accept is unavailable until server-authorized acceptance is approved.");
          }}
          onCancel={() => setShowAutoAcceptModal(false)}
          isDestructive={false}
        />

        {/* TopAppBar */}
        {!kitchenMode && (
          <header className="fixed top-0 w-full z-50 bg-white/70 dark:bg-surface-container-lowest/70 backdrop-blur-xl shadow-sm shadow-orange-900/5">
          <div className="flex justify-between items-center px-2.5 sm:px-4 md:px-6 h-16 max-w-[1600px] mx-auto">
            <div className="flex items-center gap-2 md:gap-3 shrink-0">
              <button
                onClick={() => setActiveTab("dashboard")}
                className="focus:outline-none cursor-pointer hover:opacity-85 active:scale-95 transition-all duration-200 flex items-center min-h-11"
                title="Go to Dashboard"
              >
                <span className="block w-[112px] min-[360px]:w-[148px] md:w-[140px]"><LocalEatsLogo width="100%" height={42} /></span>
              </button>

            </div>



            {/* Scrollable Tab Container with Arrow Buttons */}
            <div className="hidden md:flex items-center flex-1 min-w-0 relative mx-2 group">
              {/* Left Arrow Button */}
              <button
                type="button"
                onClick={() => topNavScrollRef.current?.scrollBy({ left: -160, behavior: reduceNavMotion ? 'auto' : 'smooth' })}
                className="relative shrink-0 z-10 w-11 h-11 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-primary dark:hover:text-primary hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all cursor-pointer opacity-30 group-hover:opacity-100 active:scale-90"
                title="Scroll Tabs Left"
              >
                <ChevronLeft size={14} className="stroke-[2.5px]" />
              </button>

              <nav
                ref={topNavScrollRef}
                className="flex-1 min-w-0 flex items-center justify-start gap-1 overflow-x-auto hide-scrollbar px-1 whitespace-nowrap scroll-smooth"
              >
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      aria-label={item.label}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "le-merchant-desktop-tab min-h-[44px] min-w-11 px-3 rounded-full font-semibold text-[13px] flex items-center justify-center gap-1.5 relative isolate shrink-0 cursor-pointer",
                        isActive
                          ? "text-[#9a3412] dark:text-orange-200 font-bold"
                          : "text-on-surface-variant hover:text-on-surface",
                      )}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeTabBackgroundMain"
                          className="absolute inset-x-0.5 inset-y-2 bg-primary/10 dark:bg-primary/20 rounded-full -z-10"
                          transition={reduceNavMotion?{duration:0}:{duration:0.18,ease:"easeOut"}}
                        />
                      )}
                      <span key={`desktop-${item.id}-${navAttention[item.id as keyof typeof navAttention]??0}`}
                        className={cn("inline-flex shrink-0",navAttention[item.id as keyof typeof navAttention]&&"localeats-nav-notice-wiggle")}>
                        <item.icon size={15} className={cn(isActive ? "stroke-[2.5px]" : "stroke-[1.8px]")} />
                      </span>
                      {item.label}
                      {item.badge && (
                        <span className="relative flex h-4 w-4 items-center justify-center rounded-full bg-[#c2410c] text-[10px] text-white shrink-0 ml-0.5 font-bold">
                          {item.badge}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </nav>

              {/* Right Arrow Button */}
              <button
                type="button"
                onClick={() => topNavScrollRef.current?.scrollBy({ left: 160, behavior: reduceNavMotion ? 'auto' : 'smooth' })}
                className="relative shrink-0 z-10 w-11 h-11 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-primary dark:hover:text-primary hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all cursor-pointer opacity-30 group-hover:opacity-100 active:scale-90"
                title="Scroll Tabs Right"
              >
                <ChevronRight size={14} className="stroke-[2.5px]" />
              </button>
            </div>

            <div className="flex items-center gap-0 sm:gap-1 md:gap-2 shrink-0">
              <ConnectivityMonitor
                healthStatus={merchantConnectionHealth({online:!isOffline,shopVerified:merchantShopGate.status==="ready",shopVerifiedAt:merchantShopVerifiedAt,orderReadNeeded,orderReadState:orderReadStatus.state,lastSuccessAt:orderReadStatus.lastSuccessAt})}
                onOpenDiagnostics={() => setIsDiagnosticOpen(true)}
              />
              {currentShop && (
                <MerchantHeaderAvailability available={currentShop.is_active} orderingEnabled={pickupOrderingEnabled()} holidayMode={optionalStorageGet(`localeats_holiday_mode_${currentShop.id}`) === "true"}
                  onToggle={async () => {
                    if (!currentShop) return;
                    const newStatus = !currentShop.is_active;

                    const { success, error, freshShop } = await syncShopAvailability({
                      shopId: currentShop.id,
                      isOpen: newStatus,
                    });

                    if (success && freshShop) {
                      toast.success(confirmedAvailabilityMessage(freshShop.is_active===true,pickupOrderingEnabled()));
                      // Force a re-fetch of the current state immediately after success
                      try {
                        const verifiedShop = freshShop;
                        if (verifiedShop) {
                           setShops((prev) => prev.map((s) => s.id === currentShop.id ? { ...s, ...verifiedShop, is_active: verifiedShop.is_active } : s));
                        }
                        await fetchShops();
                      } catch(e) {
                        console.error("Failed to re-fetch after toggling:", e);
                      }
                    } else {
                      // Rollback on error
                      toast.error(typeof error === "string" ? error : "Failed to update shop status");
                    }
                  }}
                />
              )}

              {canOfferPwaInstall && isPwaInstallAvailable && !isPwaInstalled && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  aria-label="Install LocalEats Merchant app"
                  title="Install LocalEats Merchant on this device"
                  className="hidden sm:inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-2 xl:px-3 text-xs font-bold text-primary hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Download size={18} aria-hidden="true" />
                  <span className="hidden xl:inline">Install App</span>
                </button>
              )}

              <button
                onClick={() => {
                  setSoundAlerts(!soundAlerts);
                  if (!soundAlerts) playNotificationSound();
                }}
                className={cn(
                  "min-h-11 min-w-11 inline-flex items-center justify-center p-2 transition-colors relative group",
                  soundAlerts ? "text-primary" : "text-on-surface-variant/40",
                )}
                title={
                  soundAlerts ? "Mute Order Alerts" : "Unmute Order Alerts"
                }
              >
                {soundAlerts ? (
                  <Bell size={18} className="md:w-5 md:h-5" />
                ) : (
                  <BellOff size={18} className="md:w-5 md:h-5" />
                )}
              </button>

              <button
                onClick={() => setDarkMode(!darkMode)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center p-2 text-on-surface-variant hover:text-primary transition-colors"
                title={
                  darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"
                }
              >
                {darkMode ? (
                  <Sun size={18} className="md:w-5 md:h-5" />
                ) : (
                  <Moon size={18} className="md:w-5 md:h-5" />
                )}
              </button>
              <button onClick={() => {setSettingsCategory("account");setMobileSettingsDetail(true);setActiveTab("settings");}} className="w-11 h-11 rounded-full flex items-center justify-center overflow-hidden border-2 border-primary/10 shadow-sm cursor-pointer hover:border-primary/30 transition-all focus:outline-none focus:ring-2 focus:ring-primary/50" title="My Account">
                {user?.user_metadata?.avatar_url ? (
                  <img
                    alt="Profile"
                    className="w-full h-full object-cover"
                    src={user.user_metadata.avatar_url}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center bg-primary"
                    style={{
                      background:
                        "radial-gradient(circle at 30% 30%, #ff9d4d 0%, #f58220 100%)",
                    }}
                  >
                    <UserIcon
                      size={20}
                      className="text-white drop-shadow-sm"
                      strokeWidth={2.5}
                    />
                  </div>
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      <main
        className={cn(
          "px-4 md:px-6 max-w-7xl mx-auto",
          kitchenMode ? "pt-4 pb-6" : "pt-[72px] md:pt-20 pb-28 md:pb-10",
        )}
      >
        {currentShop && !kitchenMode && (
          <MerchantAvailabilityNotice available={currentShop.is_active===true} orderingEnabled={pickupOrderingEnabled()}
             onOpen={async () => {
                const newStatus = true;

                const { success, error, freshShop } = await syncShopAvailability({
                  shopId: currentShop.id,
                  isOpen: newStatus,
                });
                if (success && freshShop) {
                  toast.success(confirmedAvailabilityMessage(freshShop.is_active===true,pickupOrderingEnabled()));
                  // Force a re-fetch of the current state immediately after success
                  try {
                    const verifiedShop = freshShop;
                    if (verifiedShop) {
                       setShops((prev) => prev.map((s) => s.id === currentShop.id ? { ...s, ...verifiedShop, is_active: verifiedShop.is_active } : s));
                    }
                    await fetchShops();
                  } catch(e) {
                    console.error("Failed to re-fetch after toggling:", e);
                  }
                } else {

                  toast.error(typeof error === "string" ? error : "Failed to go online");
                }
             }}
          />
        )}
        <div className="w-full">
            <React.Suspense fallback={<DashboardSkeleton />}>
              {activeTab === "dashboard" && currentShop && !kitchenMode && !pushEnabled && !pushBusy && (
                <div className="mb-3 flex flex-wrap items-center justify-center gap-x-3 text-xs text-on-surface-variant">
                  <span>Order alerts are off on this device. Enable them to avoid missing pickups.</span>
                  <button type="button" className="min-h-11 font-semibold text-primary"
                    onClick={()=>{
                      if(typeof Notification!=="undefined"&&Notification.permission!=="denied")void requestPushPermissions(user?.id,"merchant");
                      else{setSettingsCategory("preferences");setMobileSettingsDetail(true);setActiveTab("settings");}
                    }}>{typeof Notification!=="undefined"&&Notification.permission!=="denied" ? "Enable order alerts" : "Notification settings"}</button>
                </div>
              )}
              {activeTab === "dashboard" && (
                <DashboardOverview
                  orders={orders}
                  orderReadState={orderReadStatus.state}
                  loading={loading}
                  shops={shops}
                  user={user}
                  onNavigate={setActiveTab}
                  onRefresh={async () => {
                    const verified=await refreshAuthoritativeMerchantShop();
                    if(!verified||verified.approval_status!=="approved"||String(verified.id)!==String(currentShop?.id)||verified.owner_id!==firebaseAuth.currentUser?.uid)return null;
                    const verificationGeneration=merchantShopRequest.current;
                    await Promise.all([fetchOrders(), fetchAllMenuItems(true)]);
                    return verificationGeneration===merchantShopRequest.current&&verifiedMerchantUid.current===verified.owner_id&&firebaseAuth.currentUser?.uid===verified.owner_id?verified:null;
                  }}
                  onEditProfile={() => setActiveTab("storefront")}
                  onInstallApp={canOfferPwaInstall && isPwaInstallAvailable && !isPwaInstalled ? onInstallPwa : undefined}
                  menuItems={menuItems}
                  menuReadState={menuReadStatus.scope===menuReadScope ? menuReadStatus.state : "loading"}
                  trialInfo={trialInfo}
                  currentShop={currentShop}
                  darkMode={darkMode}
                />
              )}
              {activeTab === "menu" && (
                <MenuManagement
                  shops={shops}
                  user={user}
                  menuSnapshot={{...menuReadStatus,items:menuItems}}
                  onRetryMenu={()=>void fetchAllMenuItems(true)}
                />
              )}
              {activeTab === "orders" && (
                <>
                  {orderReadStatus.state === "failed" && (
                    <MerchantOrderReadWarning lastSuccessAt={orderReadStatus.lastSuccessAt} onRetry={() => void fetchOrders()}/>
                  )}
                <OrdersManagement
                  key={orderReadScope ?? "unverified"}
                  orders={orders}
                  onUpdateStatus={updateOrderStatus}
                  onDispatchToRider={dispatchOrderToRider}
                  onConvertOrderToPickup={convertOrderToPickup}
                  onDeleteAllOrders={deleteAllOrders}
                  loading={loading}
                  orderReadState={currentPrintReadState}
                  onRefresh={fetchOrders}
                  kitchenMode={kitchenMode}
                  setKitchenMode={setKitchenMode}
                  soundAlerts={soundAlerts}
                  setSoundAlerts={setSoundAlerts}
                  onRequestRider={requestRider}
                  onUnassignRider={unassignRider}
                  onTabChange={setActiveTab}
                  currentShop={currentShop}
                  printingFormat={printingFormat}
                  setPrintingFormat={setPrintingFormat}
                  failedPrints={printSessionRef.current?.isCurrent() ? failedPrints : []}
                  printingHardwareLoading={printingHardwareLoading}
                  handlePrintBluetoothDirect={handlePrintBluetoothDirect}
                  handlePrintUSBDirect={handlePrintUSBDirect}
                  retryQueuedPrintDirect={retryQueuedPrintDirect}
                  clearPrintQueue={clearPrintQueue}
                />
                </>
              )}
              {activeTab === "marketing" && (
                <Marketing
                  currentShop={currentShop}
                  setShops={setShops}
                  shops={shops}
                  menuItems={menuReadScope && menuReadStatus.scope === menuReadScope && menuReadStatus.state === "ready" ? menuItems : []}
                  orders={orders}
                  user={user}
                  onNavigateTab={setActiveTab}
                />
              )}
              {activeTab === "coupons" && (
                <Coupons currentShop={currentShop} orders={orders} />
              )}
              {activeTab === "insights" && (
                <Insights
                  orders={orders}
                  menuItems={menuItems}
                  loading={loading}
                  currentShop={currentShop}
                />
              )}
              {activeTab === "riders" && (
                <section aria-labelledby="riders-coming-soon-title" className="min-h-[60vh] flex items-center justify-center px-4">
                  <div className="w-full max-w-lg rounded-3xl border border-outline-variant/20 bg-surface-container-low p-8 md:p-12 text-center shadow-sm">
                    <div aria-hidden="true" className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Bike size={30} />
                    </div>
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-primary">Riders</p>
                    <h1 id="riders-coming-soon-title" className="font-headline text-3xl font-black text-on-surface">Coming Soon</h1>
                    <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
                      Rider management is not available yet. Pairing, dispatch, and deliveries are disabled.
                    </p>
                  </div>
                </section>
              )}
              {activeTab === "payments" && (
                currentShop ? (
                  <PaymentHistory
                    shopId={currentShop.id}
                    currentShop={currentShop}
                    shopVerified={merchantShopGate.status==="ready"
                      && !!user?.id
                      && currentShop.owner_id===user.id}
                    orders={orders}
                    ordersVerified={merchantShopGate.status==="ready"
                      && currentPrintReadState==="fresh"
                      && orderReadScope===JSON.stringify([user?.id,String(currentShop.id)])}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
                    <p className="text-on-surface-variant font-medium">Create a shop first to view payments.</p>
                    <button onClick={() => setActiveTab("storefront")} className="px-4 py-2 bg-primary text-white rounded-xl font-bold">Go to Storefront</button>
                  </div>
                )
              )}
            </React.Suspense>

            {activeTab === "settings" && (
              <div className="max-w-5xl mx-auto space-y-6 md:space-y-8">
                <header className="space-y-1 px-4 md:px-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl md:text-3xl font-headline font-bold text-on-surface tracking-tight">
                      Settings
                    </h2>
                  </div>
                  <p className="text-sm text-on-surface-variant font-medium">
                    Manage your account and storefront preferences.
                  </p>
                  <AppVersion />
                </header>

                <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-start px-4 md:px-0">
                  {/* Sidebar */}
                  <nav aria-label="Merchant settings sections" className={cn("w-full md:w-64 shrink-0 flex-col gap-2 pb-4 md:pb-0 md:pr-4",mobileSettingsDetail ? "hidden md:flex" : "flex")}>
                     {[
                       { id: "storefront", label: "My Shop", icon: Store, iconTone: "bg-primary/10 text-primary" },
                       { id: "operations", label: "Opening Hours", icon: CalendarClock, iconTone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
                       { id: "preferences", label: "Notifications & Appearance", icon: BellRing, iconTone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
                       { id: "account", label: "My Account", icon: UserRound, iconTone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
                     ].map(category => {
                       const selected = settingsCategory === category.id;
                       return (
                       <button
                         key={category.id}
                         type="button"
                         aria-current={selected ? "page" : undefined}
                         onClick={() => {setSettingsCategory(category.id);setMobileSettingsDetail(true);}}
                         className={cn(
                           "group flex items-center gap-3 min-h-14 px-3 py-2.5 rounded-xl text-sm font-bold shrink-0 whitespace-normal text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                           selected
                             ? "bg-primary text-on-primary shadow-sm"
                             : "text-on-surface-variant hover:bg-surface-container-high"
                         )}
                       >
                         <span aria-hidden="true" className={cn(
                           "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                           selected ? "bg-white/20 text-on-primary" : category.iconTone
                         )}>
                           <category.icon size={21} strokeWidth={2.2} aria-hidden="true"/>
                         </span>
                         <span className={cn("flex-1 min-w-0 break-words", selected ? "text-on-primary" : "text-on-surface")}>{category.label}</span>
                         <ChevronRight aria-hidden="true" size={18} className="md:hidden shrink-0"/>
                       </button>
                       );
                     })}
                  </nav>

                  {/* Settings Content Panels */}
                  <div className={cn("flex-1 min-w-0 w-full space-y-4 max-w-3xl pb-16",mobileSettingsDetail ? "block" : "hidden md:block")}>
                    <button type="button" className="md:hidden min-h-11 flex items-center gap-2 text-primary font-semibold" onClick={()=>setMobileSettingsDetail(false)}><ChevronLeft size={20} aria-hidden="true"/> All settings</button>
                    {settingsCategory === "diagnostics" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <h3 className="font-headline font-bold text-lg mb-2">Firestore Diagnostics</h3>
                        <React.Suspense fallback={<p role="status">Loading diagnostics…</p>}><ShopDiagnosticPanel currentShop={currentShop} /></React.Suspense>
                      </div>
                    )}
                    
                    {settingsCategory === "storefront" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <h3 className="font-headline font-bold text-lg mb-2">My Shop</h3>
                        
                        {/* The full location diagnostic and location editor are retained
                            on Storefront Profile, not duplicated in owner Settings. */}
                        <div className="rounded-2xl border border-outline-variant/10 bg-surface-container-low px-4 py-4 space-y-2 text-left">
                          <p className="text-xs font-semibold text-on-surface-variant">Your shop</p>
                          {merchantShopGate.status==="ready" && !!user?.id && currentShop?.owner_id===user.id ? (
                            <>
                              <p className="text-base font-bold text-on-surface break-words">{currentShop?.name || "Shop"}</p>
                              <p className="flex items-start gap-2 text-xs text-on-surface-variant">
                                <MapPin size={14} className="shrink-0 mt-0.5" aria-hidden="true"/>
                                <span className="break-words">{currentShop?.address || currentShop?.location || currentShop?.city || "Shop location not yet provided"}</span>
                              </p>
                            </>
                          ) : (
                            <p role="status" className="text-xs text-on-surface-variant">Shop information is being verified.</p>
                          )}
                        </div>

                        <button
                          onClick={() => setActiveTab("storefront")}
                    className="w-full flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-0 p-5 bg-primary/5 hover:bg-primary/10 rounded-2xl transition-all border border-primary/20 group shadow-sm shadow-primary/5"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform shrink-0">
                        <Store size={20} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">
                          Shop profile
                        </p>
                        <p className="text-xs text-on-surface-variant line-clamp-1 md:line-clamp-none">
                          View your shop name, photos and address. Editing is unavailable.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-end md:self-auto">
                      <span className="text-[10px] items-center font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                        View profile
                      </span>
                      <ChevronRight
                        size={18}
                        className="text-on-surface-variant/40"
                      />
                    </div>
                  </button>
                      </div>
                    )}

                    {settingsCategory === "account" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <h3 className="font-headline font-bold text-lg mb-2">My Account</h3>
                  <button
                    onClick={() => setIsEditingProfile(true)}
                    className="w-full flex items-center justify-between p-5 bg-surface-container-low hover:bg-surface-container-high rounded-2xl transition-all border border-outline-variant/10 group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                        <UserIcon size={20} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">
                          View account details
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          View your name, email and phone. Account editing is unavailable.
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      size={18}
                      className="text-on-surface-variant/40"
                    />
                  </button>
                      </div>
                    )}

                    {settingsCategory === "account" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <h3 className="font-headline font-bold text-lg mb-2">App Preferences</h3>
                  <button
                    onClick={() => {
                      setActiveTab("dashboard");
                      setOnboardingOpen(true);
                      toast.success("Opening app guide…");
                    }}
                    className="w-full flex items-center justify-between p-5 bg-gradient-to-r from-primary/[0.04] to-transparent hover:from-primary/[0.08] hover:to-primary/[0.02] rounded-2xl transition-all border border-primary/10 group shadow-sm shadow-primary/[0.02]"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                        <Sparkles size={18} className="animate-pulse" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">
                          App guide
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Learn how to use your dashboard.
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      size={18}
                      className="text-primary/60"
                    />
                  </button>
                      </div>
                    )}

                    {settingsCategory === "future-staff" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <button
                    onClick={() =>
                      toast.info("Staff Accounts coming soon!", {
                        description:
                          "You will be able to add staff members with limited access (e.g., cannot view revenue or delete menu items).",
                      })
                    }
                    className="w-full flex items-center justify-between p-5 bg-surface-container-low hover:bg-surface-container-high rounded-2xl transition-all border border-outline-variant/10 group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-indigo-600 group-hover:scale-110 transition-transform">
                        <Users size={20} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">
                          Staff Accounts
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Manage roles and permissions for your team.
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      size={18}
                      className="text-on-surface-variant/40"
                    />
                  </button>
                      </div>
                    )}

                    {settingsCategory === "future-riders" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <a
                    href="https://rider.localeatssa.co.za/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between p-5 bg-blue-500/5 hover:bg-blue-500/10 rounded-2xl transition-all border border-blue-500/20 group shadow-sm shadow-blue-500/5"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                        <TrendingUp size={24} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">
                          Rider Marketplace
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Access the dedicated platform for deliveries and
                          missions.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase text-blue-500/60 bg-blue-500/10 px-2 py-0.5 rounded-md">
                        External
                      </span>
                      <DollarSign size={18} className="text-blue-500" />
                    </div>
                  </a>
                      </div>
                    )}

                    {settingsCategory === "operations" && (
                      <SimpleOpeningHours
                        shop={currentShop}
                        verified={merchantShopGate.status==="ready"
                          && !!user?.id
                          && currentShop?.owner_id===user.id}
                        onEditShop={()=>setActiveTab("storefront")}
                      />
                    )}

                    {/* Legacy hours editor preserved for future API verification.
                        Its direct metadata Save Hours is not mounted in S2. */}
                    {settingsCategory === "future-operations" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <h3 className="font-headline font-bold text-lg mb-2">Operations Center</h3>
                  {/* Order Operations Section */}
                  <div className="w-full flex flex-col p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10 space-y-6">
                    <div className="flex items-center gap-2 border-b border-outline-variant/10 pb-4">
                      <Store size={18} className="text-on-surface-variant" />
                      <h3 className="text-sm font-bold text-on-surface uppercase tracking-wider">Order Operations</h3>
                    </div>

                    {/* Store Status Toggle */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="text-left">
                        <p className="font-bold text-on-surface">Store Status</p>
                        <p className="text-xs text-on-surface-variant">Are you currently accepting new orders?</p>
                      </div>
                      <div className="flex bg-surface-container-high p-1 rounded-xl border border-outline-variant/10">
                         {(["open", "busy", "closed"] as const).map((statusOption) => {
                           const labels = { open: "Open", busy: "Busy", closed: "Closed" };
                           const activeClass = 
                             statusOption === "open" ? "bg-emerald-500 text-white shadow-sm" : 
                             statusOption === "busy" ? "bg-amber-500 text-white shadow-sm" :
                             "bg-rose-500 text-white shadow-sm";

                           return (
                             <button
                               key={statusOption}
                               onClick={() => {

                                 if (currentShop) {
                                   const isActive = statusOption === "open" || statusOption === "busy";
                                   void syncShopAvailability({
                                     shopId: currentShop.id,
                                     isOpen: isActive,
                                     onSuccess: async (freshShop) => {
                                       setStoreStatus(statusOption);
                                       toast.success(`Shop is now ${statusOption === "open" ? "OPEN" : statusOption === "busy" ? "BUSY" : "CLOSED"}`);
                                       // Force a re-fetch of the current state immediately after success
                                       try {
                                         const verifiedShop = freshShop;
                                         if (verifiedShop) {
                                            setShops((prev) => prev.map((s) => s.id === currentShop.id ? { ...s, ...verifiedShop, is_active: verifiedShop.is_active } : s));
                                         }
                                         await fetchShops();
                                       } catch (e) {
                                         console.error("Failed to re-fetch after toggling:", e);
                                       }
                                     },
                                     onError: (err) => {
                                       toast.error(typeof err === "string" ? err : "Failed to update status");
                                     },
                                   });
                                 }
                               }}
                               className={cn(
                                 "px-4 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all",
                                 storeStatus === statusOption ? activeClass : "text-on-surface-variant hover:bg-surface-container-highest"
                               )}
                             >
                               {labels[statusOption]}
                             </button>
                           );
                         })}
                      </div>
                    </div>

                    {/* Default Prep Time */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="text-left">
                        <p className="font-bold text-on-surface">Default Prep Time</p>
                        <p className="text-xs text-on-surface-variant">Estimated minutes to prepare an average order.</p>
                      </div>
                      <div className="flex items-center gap-3">
                         <input 
                           type="range" 
                           min="5" 
                           max="60" 
                           step="5"
                           value={prepTime}
                           onChange={(e) => setPrepTime(Number(e.target.value))}
                           className="w-24 accent-primary h-1.5 bg-outline-variant/20 rounded-lg appearance-none cursor-pointer"
                         />
                         <span className="w-12 text-right text-xs font-black text-primary font-mono">{prepTime} min</span>
                      </div>
                    </div>
                  </div>

                  {/* Operational Hours */}
                  <div className="w-full flex flex-col p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10 space-y-6">
                    <div className="flex flex-col gap-4 border-b border-outline-variant/10 pb-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <MapPin size={18} className="text-on-surface-variant" />
                          <h3 className="text-sm font-bold text-on-surface uppercase tracking-wider">Operating Hours</h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-4">
                           {/* Auto Schedule Store Hours Toggle */}
                           <div className="flex items-center gap-2 bg-surface-container-highest/30 px-3 py-1.5 rounded-xl border border-outline-variant/10">
                             <div className="flex flex-col">
                               <span className="text-xs font-bold text-on-surface">Auto-Schedule Opening</span>
                               <span className="text-[9px] text-on-surface-variant font-medium">
                                 {"Server-managed in South African time; manual close takes priority"}
                               </span>
                             </div>
                             <button
                               disabled title="Schedule is evaluated by the LocalEats server in South African time."
                               className={cn(
                                 "w-10 h-5 rounded-full transition-all relative shrink-0 cursor-pointer ml-1",
                                 user?.user_metadata?.auto_schedule_enabled ? "bg-emerald-500" : "bg-outline-variant/40"
                               )}
                             >
                               <div className={cn("absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-all", user?.user_metadata?.auto_schedule_enabled ? "translate-x-5" : "translate-x-0")} />
                             </button>
                           </div>

                           <div className="flex items-center gap-2">
                             <span className="text-xs font-bold text-on-surface-variant">Manual Holiday Mode</span>
                             <button
                               onClick={async () => {
                                 if (!currentShop) return;
                                 const newStatus = !currentShop.is_active; // If we're toggling, newStatus is the opposite of currentShop.is_active

                                 const { success } = await syncShopAvailability({shopId:currentShop.id,isOpen:newStatus});

                                 if (success) {
                                   toast.success(
                                     newStatus 
                                       ? "Holiday Mode disabled. Your store is now accepting orders." 
                                       : "Holiday Mode enabled. Your store is now temporarily closed.",
                                     { icon: <PauseCircle className="text-primary"/> }
                                   );
                                 } else {
                                   toast.error("Failed to toggle Holiday Mode.");
                                 }
                               }}
                               className={cn(
                                 "w-10 h-5 rounded-full transition-all relative shrink-0",
                                 !currentShop?.is_active ? "bg-primary" : "bg-outline-variant/40"
                               )}
                             >
                               <div className={cn("absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-all", !currentShop?.is_active ? "translate-x-5" : "translate-x-0")} />
                             </button>
                           </div>
                        </div>
                      </div>

                      {/* Scheduled Holiday Range */}
                      <div className="flex flex-col gap-2 bg-surface-container-highest/20 p-3.5 rounded-xl border border-outline-variant/5">
                        <label className="text-[10px] font-black uppercase tracking-wider text-on-surface-variant">Scheduled Holiday Range</label>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                           <input 
                              type="date" 
                              className="bg-surface-container-low text-xs border border-outline-variant/20 rounded-lg px-3 py-2 focus:outline-none focus:border-primary/50 font-mono"
                              value={user?.user_metadata?.holiday_schedule?.start || ''} 
                              onChange={async (e) => {
                                const currentSchedule = user?.user_metadata?.holiday_schedule || {};
                                const { data: updateRes, error } = await supabase.auth.updateUser({
                                  data: { holiday_schedule: { ...currentSchedule, start: e.target.value } }
                                });
                                if (updateRes?.user) {
                                  setUser(updateRes.user);
                                  toast.success("Holiday start date saved.");
                                } else if (error) {
                                  toast.error("Failed to save start date.");
                                }
                              }} 
                           />
                           <span className="text-xs font-bold text-on-surface-variant text-center sm:text-left">to</span>
                           <input 
                              type="date" 
                              className="bg-surface-container-low text-xs border border-outline-variant/20 rounded-lg px-3 py-2 focus:outline-none focus:border-primary/50 font-mono"
                              value={user?.user_metadata?.holiday_schedule?.end || ''} 
                              onChange={async (e) => {
                                const currentSchedule = user?.user_metadata?.holiday_schedule || {};
                                const { data: updateRes, error } = await supabase.auth.updateUser({
                                  data: { holiday_schedule: { ...currentSchedule, end: e.target.value } }
                                });
                                if (updateRes?.user) {
                                  setUser(updateRes.user);
                                  toast.success("Holiday end date saved.");
                                } else if (error) {
                                  toast.error("Failed to save end date.");
                                }
                              }} 
                           />
                           {(user?.user_metadata?.holiday_schedule?.start || user?.user_metadata?.holiday_schedule?.end) && (
                             <button 
                               onClick={async () => {
                                 const { data: updateRes, error } = await supabase.auth.updateUser({
                                   data: { holiday_schedule: null }
                                 });
                                 if (error) console.error(error);
                                 if (updateRes?.user) {
                                   setUser(updateRes.user);
                                   toast.success("Holiday schedule cleared.");
                                 }
                               }} 
                               className="text-xs text-error hover:underline mt-2 sm:mt-0 font-bold tracking-wide"
                             >
                               Clear Schedule
                             </button>
                           )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex justify-end">
                        <button
                          onClick={() => {
                            const monday = operatingHours[0];
                            const newHours = operatingHours.map(d => 
                              ["Mon", "Tue", "Wed", "Thu", "Fri"].includes(d.day) 
                                ? { ...d, open: monday.open, close: monday.close, active: monday.active }
                                : d
                            );
                            setOperatingHours(newHours);

                          }}
                          className="text-xs font-black uppercase text-primary hover:bg-primary/5 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                        >
                          <Copy size={14} /> Copy Monday to Mon-Fri
                        </button>
                      </div>
                      {operatingHours.map((dayObj, index) => (
                        <div key={dayObj.day} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-surface-container-highest/20 rounded-xl border border-outline-variant/5">
                          <div className="flex items-center gap-3 w-32">
                             <input 
                               type="checkbox"
                               checked={dayObj.active}
                               onChange={(e) => {
                                 const newHours = [...operatingHours];
                                 newHours[index].active = e.target.checked;
                                 setOperatingHours(newHours);
                               }}
                               className="w-4 h-4 text-primary rounded border-outline-variant/30 focus:ring-primary focus:ring-2 bg-transparent"
                             />
                             <span className={cn("text-xs font-black uppercase tracking-wider", dayObj.active ? "text-on-surface" : "text-on-surface-variant/50")}>
                               {dayObj.day}
                             </span>
                          </div>

                          {dayObj.active ? (
                            <div className="flex items-center gap-3 flex-1">
                              <input 
                                type="time"
                                value={dayObj.open}
                                onChange={(e) => {
                                  const newHours = [...operatingHours];
                                  newHours[index].open = e.target.value;
                                  setOperatingHours(newHours);
                                }}
                                className="bg-surface-container-low text-xs border border-outline-variant/20 rounded-lg px-2 py-1.5 focus:outline-none focus:border-primary/50 font-mono"
                              />
                              <span className="text-on-surface-variant text-xs font-bold">to</span>
                              <input 
                                type="time"
                                value={dayObj.close}
                                onChange={(e) => {
                                  const newHours = [...operatingHours];
                                  newHours[index].close = e.target.value;
                                  setOperatingHours(newHours);
                                }}
                                className="bg-surface-container-low text-xs border border-outline-variant/20 rounded-lg px-2 py-1.5 focus:outline-none focus:border-primary/50 font-mono"
                              />
                            </div>
                          ) : (
                            <div className="flex-1">
                              <span className="text-[10px] font-black uppercase tracking-widest text-rose-500/70 bg-rose-500/10 px-2 py-1 rounded-md">Closed</span>
                            </div>
                          )}
                        </div>
                      ))}
                      <div className="flex justify-end pt-2">
                        <button 
                          onClick={async () => {
                            const { data: updateRes, error } = await supabase.auth.updateUser({
                              data: { weekly_operating_hours: operatingHours }
                            });
                            if (error) {
                              toast.error("Failed to save operating hours: " + error.message);
                            } else if (updateRes?.user) {
                              setUser(updateRes.user);
                              toast.success("Weekly operating hours saved successfully!");
                            }
                          }}
                          className="px-4 py-2 bg-primary text-on-primary rounded-xl text-xs font-bold shadow-sm"
                        >
                          Save Hours
                        </button>
                      </div>
                    </div>
                  </div>
                      </div>
                    )}

                    {settingsCategory === "delivery" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <h3 className="font-headline font-bold text-lg mb-2">Delivery & Logistics Settings</h3>

                        {/* Location Sync & Boundary Alignment Indicator */}
                        {currentShop && (
                          <LocationSyncIndicator
                            locationState={currentShopLocation}
                            syncAnalysis={currentShopLocationSync}
                            isLocating={isLocatingShopGPS}
                            isSaving={isSavingShopLocation}
                            onDetectGPS={detectShopGPS}
                            onAutoAlign={autoAlignShopCity}
                            onSave={() => saveShopLocationSettings()}
                            onOpenStorefrontMap={() => setActiveTab("storefront")}
                          />
                        )}

                  {/* Delivery & Dispatch Settings */}
                  <div className="w-full flex flex-col p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10 space-y-6">
                    <div className="flex items-center justify-between border-b border-outline-variant/10 pb-4">
                      <div className="flex items-center gap-2">
                        <Truck size={18} className="text-primary" />
                        <h3 className="text-sm font-bold text-on-surface uppercase tracking-wider">Delivery Logistics</h3>
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                        Live Radius Engine
                      </span>
                    </div>

                    {/* Delivery Radius Restriction Card */}
                    <div className="p-4 bg-surface-container rounded-xl border border-primary/20 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-on-surface">Enforce Maximum Delivery Radius</span>
                            {deliverySettings.radiusEnabled ? (
                              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded">Active</span>
                            ) : (
                              <span className="text-[10px] font-black uppercase tracking-wider bg-surface-container-highest text-on-surface-variant/70 px-2 py-0.5 rounded">Disabled</span>
                            )}
                          </div>
                          <p className="text-xs text-on-surface-variant leading-relaxed">
                            Restrict incoming orders to customers within a specific straight-line distance (KM) from your shop pin to preserve food freshness and delivery speeds.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeliverySettings({ ...deliverySettings, radiusEnabled: !deliverySettings.radiusEnabled })}
                          className={cn(
                            "w-12 h-6 rounded-full transition-all relative shrink-0",
                            deliverySettings.radiusEnabled ? "bg-primary" : "bg-surface-container-highest border border-outline-variant/30"
                          )}
                        >
                          <div
                            className={cn(
                              "absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm",
                              deliverySettings.radiusEnabled ? "left-7" : "left-1"
                            )}
                          />
                        </button>
                      </div>

                      {deliverySettings.radiusEnabled && (
                        <div className="pt-3 border-t border-outline-variant/10 space-y-3 animate-in fade-in duration-200">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-black uppercase tracking-wider text-on-surface-variant/80">
                              Maximum Delivery Distance (KM)
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min="1"
                                max="50"
                                value={deliverySettings.maxDistanceKm}
                                onChange={(e) => setDeliverySettings({ ...deliverySettings, maxDistanceKm: Math.max(1, Number(e.target.value)) })}
                                className="w-16 text-right text-xs font-black text-primary font-mono bg-surface-container-high border border-outline-variant/20 rounded-lg px-2 py-1 focus:outline-none focus:border-primary"
                              />
                              <span className="text-xs font-bold text-on-surface-variant">KM</span>
                            </div>
                          </div>
                          <input 
                            type="range" 
                            min="1" 
                            max="30" 
                            value={deliverySettings.maxDistanceKm}
                            onChange={(e) => setDeliverySettings({ ...deliverySettings, maxDistanceKm: Number(e.target.value) })}
                            className="w-full accent-primary h-2 bg-outline-variant/20 rounded-lg appearance-none cursor-pointer"
                          />
                          <p className="text-[11px] font-medium text-on-surface-variant/70 italic">
                            Map view in Storefront Profile will display a {deliverySettings.maxDistanceKm} KM circular boundary overlay.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <label className="text-xs font-black uppercase tracking-wider text-on-surface-variant/70">
                          Delivery Fee Model
                        </label>
                        <div className="flex bg-surface-container-high p-1 rounded-xl border border-outline-variant/5">
                          {(["fixed", "distance"] as const).map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setDeliverySettings({...deliverySettings, type})}
                              className={cn(
                                "flex-1 px-4 py-2 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all",
                                deliverySettings.type === type ? "bg-primary text-on-primary shadow-sm" : "text-on-surface-variant hover:bg-surface-container-highest"
                              )}
                            >
                              {type === "fixed" ? "Fixed Rate" : "Per KM"}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-3">
                         <label className="text-xs font-black uppercase tracking-wider text-on-surface-variant/70">
                           {deliverySettings.type === "fixed" ? "Base Delivery Fee (R)" : "Rate Per KM (R)"}
                         </label>
                         <input 
                           type="number" 
                           value={deliverySettings.baseFee}
                           onChange={(e) => setDeliverySettings({...deliverySettings, baseFee: Number(e.target.value)})}
                           className="w-full bg-surface-container-high border border-outline-variant/10 rounded-xl px-4 py-2 text-sm font-bold focus:outline-none focus:border-primary/50"
                         />
                      </div>

                      <div className="space-y-3">
                         <label className="text-xs font-black uppercase tracking-wider text-on-surface-variant/70">
                           Free Delivery Threshold (R)
                         </label>
                         <input 
                           type="number" 
                           value={deliverySettings.freeDeliveryOver}
                           onChange={(e) => setDeliverySettings({...deliverySettings, freeDeliveryOver: Number(e.target.value)})}
                           className="w-full bg-surface-container-high border border-outline-variant/10 rounded-xl px-4 py-2 text-sm font-bold focus:outline-none focus:border-primary/50"
                           placeholder="e.g. 300 (0 for no free delivery)"
                         />
                      </div>

                      <div className="space-y-3">
                         <label className="text-xs font-black uppercase tracking-wider text-on-surface-variant/70">
                           Minimum Order Amount (R)
                         </label>
                         <input 
                           type="number" 
                           value={deliverySettings.minOrderAmount}
                           onChange={(e) => setDeliverySettings({...deliverySettings, minOrderAmount: Number(e.target.value)})}
                           className="w-full bg-surface-container-high border border-outline-variant/10 rounded-xl px-4 py-2 text-sm font-bold focus:outline-none focus:border-primary/50"
                           placeholder="e.g. 50"
                         />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-outline-variant/10 flex justify-end">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!currentShop?.id) {
                            toast.error("No active shop found to save delivery settings.");
                            return;
                          }
                          const nowISO = new Date().toISOString();
                          try {
                            // Update Firestore
                            try {
                              await updateFirestoreShop(currentShop.id, {
                                delivery_radius_enabled: deliverySettings.radiusEnabled,
                                delivery_radius_km: deliverySettings.maxDistanceKm,
                                updated_at: nowISO,
                              });
                            } catch (fsErr) {
                              console.warn("Firestore delivery settings update warning:", fsErr);
                            }

                            const { error } = await supabase
                              .from("shops")
                              .update({
                                delivery_radius_enabled: deliverySettings.radiusEnabled,
                                delivery_radius_km: deliverySettings.maxDistanceKm,
                                updated_at: nowISO,
                              })
                              .eq("id", currentShop.id);

                            if (error && compatErrorCode(error) !== "42703") {
                              console.warn("Supabase delivery settings update warning:", compatErrorMessage(error));
                            }

                            setShops((prev) => {
                              const updated = prev.map((s) =>
                                s.id === currentShop.id
                                  ? {
                                      ...s,
                                      delivery_radius_enabled: deliverySettings.radiusEnabled,
                                      delivery_radius_km: deliverySettings.maxDistanceKm,
                                      updated_at: nowISO,
                                    }
                                  : s
                              );
                              try {
                                localStorage.setItem("localeats_cached_shops", JSON.stringify(updated));
                              } catch {
                                // ignore
                              }
                              return updated;
                            });

                            toast.success(`Delivery settings saved! (${deliverySettings.radiusEnabled ? `${deliverySettings.maxDistanceKm} KM radius active` : "Radius restriction disabled"})`);
                          } catch (err: unknown) {
                            const e = err as Error;
                            toast.error("Error saving delivery settings: " + e.message);
                          }
                        }}
                        className="px-6 py-2.5 bg-primary text-on-primary font-bold text-xs uppercase tracking-wider rounded-xl shadow-md active:scale-95 transition-all hover:bg-primary/90"
                      >
                        Save Delivery Settings
                      </button>
                    </div>

                  </div>
                      </div>
                    )}

                    {settingsCategory === "hardware" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <h3 className="font-headline font-bold text-lg mb-2">Hardware & POS Integrations</h3>
                  {/* Direct Terminal Integration */}
                  <div className="w-full flex flex-col p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10 space-y-6">
                    <div className="flex items-center gap-2 border-b border-outline-variant/10 pb-4">
                      <CreditCard size={18} className="text-on-surface-variant" />
                      <h3 className="text-sm font-bold text-on-surface uppercase tracking-wider">Direct Terminal Integration</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="flex flex-col space-y-2">
                         <label className="text-xs font-black uppercase tracking-wider text-on-surface-variant/70">
                            Require Card Linking
                         </label>
                         <label className="flex items-center gap-3 mt-2 cursor-pointer bg-surface-container-high p-3 rounded-xl border border-outline-variant/5">
                           <input
                             type="checkbox"
                             checked={currentShop?.require_terminal_sync || false}
                             onChange={async (e) => {
                               const newValue = e.target.checked;
                               setShops(prev => prev.map(s => s.id === currentShop?.id ? { ...s, require_terminal_sync: newValue } : s));
                               try {
                                 const { error } = await supabase.from("shops").update({ require_terminal_sync: newValue }).eq("id", currentShop?.id);
                                 if (error) throw error;
                                 toast.success(newValue ? "Terminal sync now required for card payments" : "Terminal sync requirement disabled");
                               } catch {
                                 toast.error("Failed to update terminal sync requirement");
                                 setShops(prev => prev.map(s => s.id === currentShop?.id ? { ...s, require_terminal_sync: !newValue } : s));
                               }
                             }}
                             className="w-5 h-5 rounded accent-primary border-outline-variant/30 text-primary focus:ring-primary focus:ring-offset-surface-container-high"
                           />
                           <span className="text-sm font-bold text-on-surface select-none">Require Card Number Match</span>
                         </label>
                      </div>

                      <div className="flex flex-col space-y-2">
                         <label className="text-xs font-black uppercase tracking-wider text-on-surface-variant/70">
                            Terminal Provider
                         </label>
                         <select
                           value={currentShop?.terminal_provider || ""}
                           onChange={async (e) => {
                             const newValue = e.target.value;
                             setShops(prev => prev.map(s => s.id === currentShop?.id ? { ...s, terminal_provider: newValue } : s));
                             try {
                               await supabase.from("shops").update({ terminal_provider: newValue }).eq("id", currentShop?.id);
                             } catch (error) {
                               console.error(error);
                             }
                           }}
                           className="bg-surface-container-high border border-outline-variant/10 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-primary/50"
                         >
                           <option value="" disabled>Select Provider...</option>
                           <option value="Yoco">Yoco</option>
                           <option value="Adyen">Adyen</option>
                           <option value="Peach Payments">Peach Payments</option>
                         </select>
                      </div>

                      <div className="flex flex-col space-y-2 md:col-span-2">
                         <label className="text-xs font-black uppercase tracking-wider text-on-surface-variant/70">
                            Terminal Serial Number
                         </label>
                         <input
                           type="text"
                           placeholder="e.g. SN-12345678"
                           value={currentShop?.terminal_serial || ""}
                           onChange={(e) => {
                             const newValue = e.target.value;
                             setShops(prev => prev.map(s => s.id === currentShop?.id ? { ...s, terminal_serial: newValue } : s));
                           }}
                           onBlur={async (e) => {
                             const newValue = e.target.value;
                             try {
                               await supabase.from("shops").update({ terminal_serial: newValue }).eq("id", currentShop?.id);
                             } catch (error) {
                               console.error(error);
                             }
                           }}
                           className="bg-surface-container-high border border-outline-variant/10 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-primary/50"
                         />
                      </div>
                    </div>

                    {/* Auto-Accept Orders */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 mt-6 border-t border-outline-variant/10">
                      <div className="text-left">
                         <p className="font-bold text-on-surface flex items-center gap-2">
                           Automated Auto-Accept <span className="text-[9px] px-1.5 py-0.5 bg-primary/10 text-primary rounded uppercase tracking-wider">Paused</span>
                         </p>
                         <p className="text-xs text-on-surface-variant">Paused for safety. Orders must be accepted through the verified LocalEats API; old offline orders are never auto-accepted.</p>
                      </div>
                      <button
                        onClick={() => {
                          if (!autoAcceptOrders) {
                            toast.info("Auto-Accept is paused until server-side acceptance is approved.");
                          } else {
                            setAutoAcceptOrders(false);
                            toast.success("Auto-Accept disabled.");
                          }
                        }}
                        className={cn(
                          "w-12 h-6 rounded-full transition-all relative shrink-0",
                          autoAcceptOrders ? "bg-primary" : "bg-outline-variant",
                        )}
                      >
                        <div
                          className={cn(
                            "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                            autoAcceptOrders ? "left-7" : "left-1",
                          )}
                        />
                      </button>
                    </div>

                    {/* Auto-print Receipts */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 mt-6 border-t border-outline-variant/10">
                      <div className="text-left">
                         <p className="font-bold text-on-surface flex items-center gap-2">
                           ESC/POS Receipt Auto-Print <span className="text-[9px] px-1.5 py-0.5 bg-primary/10 text-primary rounded uppercase tracking-wider">Beta</span>
                         </p>
                         <p className="text-xs text-on-surface-variant">Automatically print the receipt when order is accepted. Requires connection to local ESC/POS network printer.</p>
                      </div>
                      <button
                        onClick={() => {
                          const nextState = !autoPrint;
                          setAutoPrint(nextState);
                          if (nextState) toast.success("Auto-print enabled. Please ensure your POS printer is connected.");
                        }}
                        className={cn(
                          "w-12 h-6 rounded-full transition-all relative shrink-0",
                          autoPrint ? "bg-primary" : "bg-outline-variant",
                        )}
                      >
                        <div
                          className={cn(
                            "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                            autoPrint ? "left-7" : "left-1",
                          )}
                        />
                      </button>
                    </div>

                    {/* Receipt Layout Toggle */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 mt-2 border-t border-outline-variant/5">
                      <div className="text-left">
                        <p className="font-bold text-on-surface flex items-center gap-2">
                          Default Paper Width
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Select the width of your thermal printer paper roll (58mm or 80mm).
                        </p>
                      </div>
                      <div className="flex bg-surface-container-high p-1 rounded-xl border border-outline-variant/5 text-xs font-black uppercase">
                        <button
                          onClick={() => setPrintingFormat("80mm")}
                          className={cn(
                            "px-3 py-1.5 rounded-lg transition-colors",
                            printingFormat === "80mm" ? "bg-zinc-800 text-white" : "text-on-surface-variant hover:bg-surface-container-highest"
                          )}
                        >
                          80mm
                        </button>
                        <button
                          onClick={() => setPrintingFormat("58mm")}
                          className={cn(
                            "px-3 py-1.5 rounded-lg transition-colors",
                            printingFormat === "58mm" ? "bg-zinc-800 text-white" : "text-on-surface-variant hover:bg-surface-container-highest"
                          )}
                        >
                          58mm
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 mt-2 border-t border-outline-variant/5">
                      <div className="text-left">
                        <p className="font-bold text-on-surface flex items-center gap-2">
                          Receipt Template Format
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Toggle between large-text Kitchen dispatch dockets vs customer stylized thermal receipts.
                        </p>
                      </div>
                      <div className="flex bg-surface-container-high p-1 rounded-xl border border-outline-variant/5 text-xs font-black uppercase">
                        <button className="px-3 py-1.5 bg-zinc-800 text-white rounded-lg">Standard</button>
                        <button className="px-3 py-1.5 text-on-surface-variant hover:bg-surface-container-highest rounded-lg transition-colors">Kitchen</button>
                      </div>
                    </div>

                    {/* IP Address */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 mt-2 border-t border-outline-variant/5">
                      <div className="text-left w-full md:w-auto">
                        <p className="font-bold text-on-surface">
                          Network IP
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Local IP address of your receipt printer on the WiFi network.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 w-full md:w-auto">
                        <input
                           type="text"
                           placeholder="e.g. 192.168.1.100"
                           className="bg-surface-container-high border border-outline-variant/10 rounded-xl px-4 py-2 text-sm font-bold focus:outline-none focus:border-primary/50 w-full md:w-48"
                        />
                        <button onClick={() => toast.success("Attempting test print to network printer...")} className="bg-primary/10 text-primary px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap hover:bg-primary/20 transition-colors">Test Print</button>
                      </div>
                    </div>

                  </div>
                      </div>
                    )}

                    {settingsCategory === "future-banking" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  {/* Financial & Payout Settings */}
                  <div className="w-full flex items-center justify-between p-5 bg-surface-container-low hover:bg-surface-container-high rounded-2xl transition-all border border-outline-variant/10 group">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
                        <Wallet size={20} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">Payouts & Banking</p>
                        <p className="text-xs text-on-surface-variant">Bank payouts aren't active for the pickup-first pilot.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                       <span className="text-[10px] items-center font-bold uppercase tracking-wider text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded-full whitespace-nowrap hidden md:inline-flex">
                         Not active
                       </span>
                       <ChevronRight size={18} className="text-on-surface-variant/40" />
                    </div>
                  </div>

                  {/* Staff & Access Control */}
                  <div className="w-full flex items-center justify-between p-5 bg-surface-container-low hover:bg-surface-container-high rounded-2xl transition-all border border-outline-variant/10 group">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-orange-600 group-hover:scale-110 transition-transform">
                        <Users size={20} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">Staff & Managers</p>
                        <p className="text-xs text-on-surface-variant">Add staff accounts and configure permission roles.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                       <span className="text-[10px] items-center font-bold uppercase tracking-wider text-orange-600 bg-orange-500/10 px-2 py-0.5 rounded-full whitespace-nowrap hidden md:inline-flex">
                         1 Active
                       </span>
                       <ChevronRight size={18} className="text-on-surface-variant/40" />
                    </div>
                  </div>
                      </div>
                    )}

                    {settingsCategory === "billing" && (
                      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 w-full">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant/10 pb-4">
                          <div className="text-left">
                            <h3 className="font-headline font-bold text-lg text-on-surface">Billing & App Subscription</h3>
                            <p className="text-xs text-on-surface-variant">Your current plan and planned merchant subscription options.</p>
                          </div>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary self-start sm:self-auto">
                            <Wallet size={14} aria-hidden="true" /> Billing inactive
                          </span>
                        </div>

                        <MerchantSubscriptionPlans
                          shop={currentShop}
                          verified={merchantShopGate.status==="ready"
                            && !!user?.id
                            && currentShop?.owner_id===user.id}
                        />

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          <section className="p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10 space-y-4 text-left">
                            <h4 className="font-headline font-bold text-base text-on-surface flex items-center gap-2">
                              <Wallet size={18} className="text-primary" aria-hidden="true"/> Payment details
                            </h4>
                            <p className="text-sm text-on-surface-variant leading-relaxed">
                              No card linking or recurring subscription payments are available yet. You do not need to enter a card number, expiry date or security code.
                            </p>
                            <div role="note" className="rounded-xl bg-primary/5 border border-primary/15 p-3 text-xs leading-5 text-on-surface">
                              For your safety, the old browser-only billing form was retired. Any legacy billing draft on this device is removed when the updated app loads, if browser storage permits it.
                            </div>
                            {legacyBillingCleanupFailed&&(
                              <p role="alert" className="rounded-xl border border-error/30 bg-error/5 p-3 text-xs text-error leading-5">
                                This browser blocked automatic removal of the old billing draft. Clear this site's stored data using your browser settings; doing so may sign you out.
                              </p>
                            )}
                            <button type="button" onClick={()=>setActiveTab("payments")}
                              className="min-h-11 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                              <ReceiptText size={17} aria-hidden="true"/> View Payments
                            </button>
                          </section>

                          <section className="p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10 space-y-3 text-left">
                            <h4 className="font-headline font-bold text-base text-on-surface flex items-center gap-2">
                              <Ticket size={18} className="text-primary" aria-hidden="true"/> Invoices & receipts
                            </h4>
                            <div role="status" className="rounded-xl bg-surface-container-high/40 border border-outline-variant/10 p-4 space-y-2">
                              <p className="font-semibold text-sm text-on-surface">No verified subscription invoices available</p>
                              <p className="text-xs leading-5 text-on-surface-variant">
                                Subscription billing and invoice generation are not active. This page does not show mock invoices as paid or produce receipts without an authorized billing service.
                              </p>
                            </div>
                            <p className="text-xs text-on-surface-variant">
                              LocalEats plans and the proposed three-month introductory period can be reviewed above; the billing start date has not been assigned.
                            </p>
                          </section>
                        </div>
                      </div>
                    )}

                    {settingsCategory === "preferences" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <h3 className="font-headline font-bold text-lg text-on-surface">Notifications & Appearance</h3>
                  <div className="w-full flex flex-col p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10">
                    <div className="flex items-center justify-between gap-3 w-full">
                      <div className="flex items-center gap-3 min-w-0">
                        <div aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <Volume2 size={21} strokeWidth={2.2} aria-hidden="true"/>
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-on-surface">
                            Sound Alerts
                          </p>
                          <p className="text-xs font-medium leading-relaxed text-on-surface-variant">
                            Play a sound when new orders arrive.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-label="Sound alerts"
                        aria-checked={soundAlerts}
                        onClick={() => {
                          const nextState = !soundAlerts;
                          setSoundAlerts(nextState);
                          if (nextState) {
                            setTimeout(() => playNotificationSound(false), 100);
                          }
                        }}
                        className={cn(
                          "w-12 h-6 shrink-0 rounded-full transition-all relative",
                          soundAlerts ? "bg-primary" : "bg-outline-variant",
                        )}
                      >
                        <div
                          className={cn(
                            "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                            soundAlerts ? "left-7" : "left-1",
                          )}
                        />
                      </button>
                    </div>

                    {soundAlerts && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-4 pt-4 border-t border-outline-variant/10 space-y-4 min-w-0"
                      >
                        {/* Tone style selection */}
                        <div className="space-y-2">
                          <label className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                            Selected Alert Melody
                          </label>
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                            {[
                              { id: "calm" as const, label: "Calm Chime", desc: "Warm glass chords" },
                              { id: "friendly" as const, label: "Cozy Bubble", desc: "Cozy organic pop" },
                              { id: "sparkle" as const, label: "Success Sparkle", desc: "Shimmering glock" }
                            ].map((theme) => {
                              const isSelected = soundStyle === theme.id;
                              return (
                                <button
                                  key={theme.id}
                                  type="button"
                                  aria-pressed={isSelected}
                                  onClick={() => {
                                    setSoundStyle(theme.id);
                                    playNotificationSound(false, theme.id);
                                  }}
                                  className={cn(
                                    "p-3 rounded-xl border text-left flex flex-col justify-between transition-all duration-200 group relative overflow-hidden",
                                    isSelected
                                      ? "bg-primary/5 border-primary shadow-sm"
                                      : "bg-surface-container-high/40 border-outline-variant/25 hover:bg-surface-container-high"
                                  )}
                                >
                                  <div>
                                    <p className={cn(
                                      "text-xs font-bold transition-colors",
                                      isSelected ? "text-primary" : "text-on-surface"
                                    )}>
                                      {theme.label}
                                    </p>
                                    <p className="text-xs font-medium text-on-surface-variant mt-1">
                                      {theme.desc}
                                    </p>
                                  </div>
                                  <div className="self-end mt-2 flex items-center justify-center w-6 h-6 rounded-full bg-surface-container-highest group-hover:bg-primary/10 text-on-surface-variant group-hover:text-primary transition-all">
                                    <Volume2 size={12} className={cn(isSelected ? "text-primary" : "")} />
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Volume Slider */}
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <label className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                              Alert Volume
                            </label>
                            <span className="text-xs font-bold text-primary font-mono">{soundVolume}%</span>
                          </div>
                          <div className="flex items-center gap-3 bg-surface-container-high/20 p-3 rounded-xl border border-outline-variant/10">
                            <Volume1 size={16} className="text-on-surface-variant" />
                            <input
                              type="range"
                              aria-label="Alert volume"
                              min="0"
                              max="100"
                              value={soundVolume}
                              onChange={(e) => {
                                const v = parseInt(e.target.value);
                                setSoundVolume(v);
                              }}
                              onMouseUp={() => {
                                playNotificationSound(false);
                              }}
                              onTouchEnd={() => {
                                playNotificationSound(false);
                              }}
                              className="flex-1 min-w-0 accent-primary h-1.5 rounded-lg appearance-none bg-outline-variant/40 cursor-pointer"
                            />
                            <Volume2 size={16} className="text-on-surface-variant" />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  <div className="w-full flex items-center justify-between gap-3 p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10">
                    <div className="flex items-center gap-3 min-w-0">
                      <div aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-300">
                        <BellRing size={21} strokeWidth={2.2} aria-hidden="true"/>
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">
                          Push Notifications
                        </p>
                        <p className="text-xs font-medium leading-relaxed text-on-surface-variant">
                          {pushBusy ? "Updating verified device registration…" : pushEnabled ? "Order alerts are on for this device. Orders also refresh while open." : typeof Notification === "undefined" ? "This browser does not support push notifications. Keep Orders open to receive updates." : Notification.permission === "denied" ? "Allow notifications in your browser and device settings, then turn push on again. Orders still refresh while open." : "Turn on order alerts once for this device. You can send a test to confirm they work."}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="LocalEats merchant push notifications"
                      aria-checked={pushEnabled}
                      aria-busy={pushBusy}
                      disabled={pushBusy}
                      onClick={() => {
                        if (!pushEnabled) {
                          void requestPushPermissions(user?.id, 'merchant');
                        } else {
                          void disablePushNotifications();
                        }
                      }}
                      className={cn(
                        "w-12 h-6 shrink-0 rounded-full transition-all relative disabled:opacity-50 disabled:cursor-wait",
                        pushEnabled ? "bg-primary" : "bg-outline-variant",
                      )}
                    >
                      <div
                        className={cn(
                          "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                          pushEnabled ? "left-7" : "left-1",
                        )}
                      />
                    </button>
                  </div>

                  {pushEnabled && (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-5 -mt-2">
                      <p className="text-xs font-medium leading-relaxed text-on-surface-variant">
                        Test this device only. No customer order or payment is created.
                      </p>
                      <div className="relative z-10 flex flex-col items-end gap-2">
                        <button type="button" disabled={pushBusy || pushTestState!=="idle"}
                          onClick={scheduleMerchantPushTest}
                          className="relative z-10 pointer-events-auto min-h-11 cursor-pointer rounded-xl border border-primary/20 bg-primary/10 px-4 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-50"
                          aria-label="Send a push notification test to this merchant device">
                          {pushTestState==="countdown"?"Sending in 7 seconds…":pushTestState==="sending"?"Contacting Firebase…":"Send test notification"}
                        </button>
                        {pushTestStatus && <p role="status" aria-live="polite" className="max-w-sm text-right text-xs font-medium leading-relaxed text-on-surface-variant">{pushTestStatus}</p>}
                        <button type="button" disabled={localPushTestBusy || pushBusy}
                          onClick={()=>{void testDeviceNotificationLocally();}}
                          className="min-h-10 cursor-pointer rounded-xl border border-outline-variant/40 bg-surface-container-high px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-highest focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
                          aria-label="Test local notifications on this device without Firebase">
                          {localPushTestBusy?"Checking device alerts…":"Test device alert (browser only)"}
                        </button>
                        {localPushTestStatus && <p role="status" aria-live="polite" className="max-w-sm text-right text-xs font-medium leading-relaxed text-on-surface-variant">{localPushTestStatus}</p>}
                      </div>
                    </div>
                  )}

                  <div className="w-full flex items-center justify-between gap-3 p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10">
                    <div className="flex items-center gap-3 min-w-0">
                      <div aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-on-surface">
                        {darkMode ? <Moon size={21} strokeWidth={2.2} aria-hidden="true"/> : <Sun size={21} strokeWidth={2.2} aria-hidden="true"/>}
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-on-surface">Dark Mode</p>
                        <p className="text-xs font-medium leading-relaxed text-on-surface-variant">
                          Toggle between light and dark themes.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Dark mode"
                      aria-checked={darkMode}
                      onClick={() => setDarkMode(!darkMode)}
                      className={cn(
                        "w-12 h-6 shrink-0 rounded-full transition-all relative",
                        darkMode ? "bg-primary" : "bg-outline-variant",
                      )}
                    >
                      <div
                        className={cn(
                          "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                          darkMode ? "left-7" : "left-1",
                        )}
                      />
                    </button>
                  </div>
                      </div>
                    )}

                    {settingsCategory === "account" && (
                      <button type="button" onClick={()=>setActiveTab("payments")}
                        className="w-full min-h-11 flex items-center justify-between gap-3 p-5 bg-surface-container-low hover:bg-surface-container-high rounded-2xl border border-outline-variant/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                        <span className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Wallet size={20} aria-hidden="true"/></span>
                          <span className="text-left">
                            <span className="block font-bold text-on-surface">Payments & Plans</span>
                            <span className="block text-xs text-on-surface-variant">View your current plan and billing status</span>
                          </span>
                        </span>
                        <ChevronRight size={18} className="text-on-surface-variant/60" aria-hidden="true"/>
                      </button>
                    )}

                    {settingsCategory === "account" && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300 mt-8">
                  <div className="w-full p-5 bg-surface-container-low rounded-2xl border border-outline-variant/10"><LanguageSwitcher /></div>
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center justify-between p-5 bg-error/5 hover:bg-error/10 rounded-2xl transition-all border border-error/10 group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-error/10 flex items-center justify-center text-error group-hover:scale-110 transition-transform">
                        <LogOut size={20} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-error">Sign Out</p>
                        <p className="text-xs text-error/60">
                          Logout from your account.
                        </p>
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-error/40" />
                  </button>
                      </div>
                    )}
                  </div>
                </div>

              </div>
            )}
            {activeTab === "storefront" && (
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant/10 pb-4">
                  <button
                    onClick={() => setActiveTab("settings")}
                    className="flex items-center gap-2 text-sm font-bold text-on-surface-variant hover:text-primary transition-colors"
                  >
                    <ChevronRight className="rotate-180" size={16} />
                    Back to Settings
                  </button>

                </div>

                {currentShop && merchantShopGate.status === "ready" && (
                  <>
                    
                    <React.Suspense fallback={<DashboardSkeleton />}><ShopProfile shop={merchantShopGate.shop} /></React.Suspense>
                  </>
                )}
              </div>
            )}
          </div>
        <footer aria-label="Support and privacy" className="mt-4 flex flex-wrap items-center justify-center gap-x-4 border-t border-outline-variant/15 pt-2 text-xs font-semibold text-on-surface-variant">
          <button type="button" className="min-h-11 px-2 inline-flex items-center gap-1.5" onClick={() => setShowHelp(true)}><HelpCircle size={16}/> Help & Tips</button>
          <button type="button" className="min-h-11 px-2 inline-flex items-center gap-1.5" onClick={() => setShowLegal(true)}>Legal & Privacy (POPIA)</button>
          <button type="button" className="min-h-11 px-2 inline-flex items-center gap-1.5" onClick={() => setIsDiagnosticOpen(true)}><Activity size={16}/> Diagnostics</button>
        </footer>
      </main>

      {/* Help Modal */}
      <AnimatePresence>
        {showHelp && (
            <motion.div key="showHelp-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHelp(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-surface-container-lowest rounded-[32px] shadow-2xl overflow-hidden border border-outline-variant/10"
            >
              <div className="p-6 md:p-8 space-y-8 max-h-[80vh] overflow-y-auto scrollbar-hide">
                <header className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-primary">
                      <ArrowRight size={20} />
                      <span className="text-xs font-black uppercase tracking-widest">
                        Guide
                      </span>
                    </div>
                    <h2 className="text-3xl font-headline font-black text-on-surface tracking-tight">
                      How LocalEats Works
                    </h2>
                  </div>
                  <button
                    onClick={() => setShowHelp(false)}
                    className="p-2 hover:bg-surface-container rounded-full transition-colors"
                  >
                    <TrendingUp size={24} />
                  </button>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {[
                    {
                      title: "Dashboard",
                      desc: "Your command center. Track total sales, order volume, and follower growth at a glance.",
                      icon: LayoutDashboard,
                      color: "text-blue-500 bg-blue-50",
                    },
                    {
                      title: "Menu Management",
                      desc: "Add items, set prices, and upload mouth-watering photos. Toggle availability instantly.",
                      icon: UtensilsCrossed,
                      color: "text-orange-500 bg-orange-50",
                    },
                    {
                      title: "Real-time Orders",
                      desc: "Never miss a beat. Orders pop up instantly with sound alerts. Use Kitchen Mode for focus.",
                      icon: ReceiptText,
                      color: "text-green-500 bg-green-50",
                    },
                    {
                      title: "Marketing & Coupons",
                      desc: "Grow your reach. Create discount codes and use AI to craft perfect campaigns.",
                      icon: Megaphone,
                      color: "text-purple-500 bg-purple-50",
                    },
                    {
                      title: "Insights",
                      desc: "Understand your customers. View reviews and analyze performance trends.",
                      icon: TrendingUp,
                      color: "text-indigo-500 bg-indigo-50",
                    },
                    {
                      title: "Storefront",
                      desc: "Customize how customers see your shop. Update your bio, location, and social links.",
                      icon: Store,
                      color: "text-pink-500 bg-pink-50",
                    },
                    {
                      title: "Delivery & Logistics",
                      desc: "Set your delivery radius, monitor rider progress on the live map, and manage dispatching.",
                      icon: Truck,
                      color: "text-cyan-500 bg-cyan-50",
                    },
                    {
                      title: "Earnings & Payouts",
                      desc: "Monitor your revenue in real-time and manage your weekly payout schedule securely.",
                      icon: Wallet,
                      color: "text-emerald-500 bg-emerald-50",
                    },
                    {
                      title: "Customer Engagement",
                      desc: "Respond to reviews, track repeat customers, and build loyalty with tailored rewards.",
                      icon: Heart,
                      color: "text-rose-500 bg-rose-50",
                    },
                    {
                      title: "Rider Network",
                      desc: "Access a fleet of on-demand riders. Real-time GPS tracking ensures your food reaches customers hot and fresh.",
                      icon: Bike,
                      color: "text-blue-600 bg-blue-50",
                    },
                    {
                      title: "QR Verification",
                      desc: "The gold standard for security. QR codes ensure the right order goes to the right person every single time.",
                      icon: QrCode,
                      color: "text-amber-600 bg-amber-50",
                    },
                    {
                      title: "Growth Support",
                      desc: "Get help when you need it. Our automated tools and community forum are here to help you grow your business.",
                      icon: HelpCircle,
                      color: "text-teal-600 bg-teal-50",
                    },
                    {
                      title: "Marketplace Tips",
                      desc: "Optimize your menu for search, use high-quality photos, and respond to feedback to improve your rankings.",
                      icon: Sparkles,
                      color: "text-amber-500 bg-amber-50",
                    },
                    {
                      title: "Community Forum",
                      desc: "Connect with other vendors, share success stories, and get advice from the LocalEats community.",
                      icon: Users,
                      color: "text-indigo-600 bg-indigo-50",
                    },
                  ].map((tip, i) => (
                    <div
                      key={i}
                      className="flex gap-4 p-4 rounded-2xl border border-outline-variant/5 hover:border-primary/20 transition-colors group"
                    >
                      <div
                        className={cn(
                          "w-12 h-12 shrink-0 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                          tip.color,
                        )}
                      >
                        <tip.icon size={24} />
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-bold text-on-surface">
                          {tip.title}
                        </h3>
                        <p className="text-sm text-on-surface-variant leading-relaxed">
                          {tip.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-primary/5 rounded-2xl p-6 border border-primary/10 space-y-3">
                  <h4 className="font-bold text-primary flex items-center gap-2">
                    <Rocket size={18} />
                    Pro Tip
                  </h4>
                  <p className="text-sm text-on-surface-variant">
                    Enable <b>Sound Alerts</b> in Settings to ensure you hear
                    every new order even when the tab is in the background.
                  </p>
                </div>

                <div className="bg-emerald-500/5 rounded-2xl p-6 border border-emerald-500/10 space-y-3">
                  <h4 className="font-bold text-emerald-600 flex items-center gap-2">
                    <ShieldCheck size={18} />
                    Safety & Trust
                  </h4>
                  <p className="text-sm text-on-surface-variant">
                    All transactions are encrypted and secured. We use multi-factor verification for payouts and location data is only shared with active delivery participants.
                  </p>
                </div>

                <button
                  onClick={() => setShowHelp(false)}
                  className="w-full py-4 bg-primary text-on-primary font-black rounded-2xl shadow-lg shadow-primary/20 hover:scale-[0.99] active:scale-95 transition-all"
                >
                  Got it, let's go!
                </button>
              </div>
            </motion.div>
          </motion.div>
          )}
        </AnimatePresence>

      {/* BottomNavBar: shared compact presentation; merchant route handling remains here. */}
      {!kitchenMode&&<MerchantMobileNavigation navItems={navItems} activeTab={activeTab} setActiveTab={setActiveTab} navAttention={navAttention} isMobileMoreOpen={isMobileMoreOpen} onMore={()=>setIsMobileMoreOpen(true)}/>}

      {/* More Features Bottom Drawer on Mobile */}
      <AnimatePresence>
        {isMobileMoreOpen && (
          <div className="md:hidden fixed inset-0 z-[150] flex items-end justify-center">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setIsMobileMoreOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            {/* Drawer content */}
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              drag="y"
              dragControls={moreDragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_event, info) => {
                if (info.offset.y > 100 || info.velocity.y > 500) setIsMobileMoreOpen(false);
              }}
              className="relative w-full bg-surface-container-lowest rounded-t-[28px] border-t border-outline-variant/10 p-6 pb-12 shadow-2xl max-h-[75vh] overflow-y-auto pointer-events-auto text-on-surface"
            >
              {/* Handle bar for native feeling */}
              <div
                aria-hidden="true"
                onPointerDown={(event) => moreDragControls.start(event)}
                style={{ marginTop: -24, paddingTop: 24, touchAction: "none", cursor: "grab" }}
              >
                <div className="w-12 h-1.5 bg-on-surface-variant/20 rounded-full mx-auto mb-6" />
              </div>

              <h3 className="font-headline font-black text-xl text-on-surface mb-1.5 flex items-center gap-2">
                <span>More Features</span>
                <span className="text-[10px] font-mono py-0.5 px-2 rounded-full bg-primary/10 text-primary uppercase font-bold tracking-widest">LocalEats</span>
              </h3>
              <p className="text-xs text-on-surface-variant/80 mb-6 font-medium leading-relaxed">Access secondary storefront tools, promotional engines, and dashboard settings.</p>

              {/* Bento Grid */}
              <div className="grid grid-cols-2 gap-4">
                {navItems.filter(item => !["dashboard", "orders", "menu", "riders"].includes(item.id)).map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id);
                        setIsMobileMoreOpen(false);
                      }}
                      className={cn(
                        "p-5 rounded-3xl border text-left flex flex-col justify-between h-32 relative transition-all duration-300 active:scale-95 cursor-pointer min-h-[44px]",
                        isActive
                          ? "border-primary bg-primary/10 text-primary shadow-sm"
                          : "border-outline-variant/10 bg-surface-container-low hover:bg-surface-container text-on-surface"
                      )}
                    >
                      <div className="flex justify-between items-start w-full">
                        <div className={cn(
                          "p-3 rounded-2xl transition-colors",
                          isActive ? "bg-primary text-white" : "bg-on-surface/5 text-on-surface-variant"
                        )}>
                          <span key={`mobile-drawer-${item.id}-${navAttention[item.id as keyof typeof navAttention]??0}`}
                            className={cn("inline-flex",navAttention[item.id as keyof typeof navAttention]&&"localeats-nav-notice-wiggle")}>
                            <item.icon size={22} />
                          </span>
                        </div>
                        {item.badge && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-white font-black animate-pulse shadow-sm shadow-primary/30">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="font-black text-sm md:text-base tracking-tight mb-0.5">{item.label}</div>
                        <div className="text-[9px] text-on-surface-variant/80 font-bold uppercase tracking-widest">Configure</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-x-3 border-t border-outline-variant/15 pt-2 text-xs font-semibold">
                <button type="button" className="min-h-11 px-2" onClick={() => {setIsMobileMoreOpen(false);setShowHelp(true);}}>Help & Tips</button>
                <button type="button" className="min-h-11 px-2" onClick={() => {setIsMobileMoreOpen(false);setShowLegal(true);}}>Legal & Privacy (POPIA)</button>
                <button type="button" className="min-h-11 px-2" onClick={() => {setIsMobileMoreOpen(false);setIsDiagnosticOpen(true);}}>Diagnostics</button>
              </div>
              <button
                onClick={() => setIsMobileMoreOpen(false)}
                className="w-full mt-3 py-4 bg-surface-container-high text-on-surface font-black rounded-2xl text-xs uppercase tracking-widest hover:bg-surface-container-highest transition-colors min-h-[44px]"
              >
                Close Panel
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Update Notifier Floating Button: compact information only; never starts an update. */}
      {updateBuild&&!updateCompleted&&<MerchantUpdateNotice kitchenMode={kitchenMode}
        onOpen={()=>{setUpdateError(null);setUpdateDialogOpen(true);}} onDismiss={dismissMerchantUpdate}/>}
      {(updateDialogOpen||updateBusy||updateCompleted)&&<MerchantUpdateProgress
        phase={updatePhase} progress={updateProgress} busy={updateBusy} reason={updateReason} error={updateError} available={!!updateBuild}
        onUpdate={()=>void handleMerchantUpdate()} onClose={()=>{if(!updateBusy){setUpdateDialogOpen(false);setUpdateError(null);setUpdateCompleted(false);}}}
        installedRelease={updateCompleted?{version:merchantVersion,notes:merchantReleaseHistory.releases.find(release=>release.version===merchantVersion)?.notes??[]}:null}/>}
      
      {showLegal && <React.Suspense fallback={<p role="status">Loading legal information…</p>}><LegalDocsModal isOpen={showLegal} onClose={() => setShowLegal(false)} /></React.Suspense>}

      {isDiagnosticOpen && <React.Suspense fallback={<p role="status">Loading diagnostics…</p>}><DiagnosticUtilityModal
        isOpen={isDiagnosticOpen}
        onClose={() => setIsDiagnosticOpen(false)}
        verifyShopConnection={verifyShopConnection}
        orderReadState={orderReadStatus.state==="failed"?"failed":orderReadNeeded&&orderReadStatus.lastSuccessAt!==null&&Date.now()-orderReadStatus.lastSuccessAt<=30_000?orderReadStatus.state:"unverified"}
        serviceLoading={serviceLoading}
      /></React.Suspense>}

    </div>
  );
}

export default function AppWrapper() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
