import {makePickupCreateRecoveryRouter} from "./routes/pickupCreateRecovery.js";
import {makePickupRecoveryTriggerRouter} from "./routes/pickupRecoveryTrigger.js";
import {drainScheduledPickupPush} from "./orders/pickupPush.js";
import {makePickupMealReviewsRouter} from "./routes/pickupMealReviews.js";
import {authenticateFirebase} from "./middleware/authenticateFirebase.js";
import {supabaseAdmin} from "./lib/supabaseAdmin.js";
import {legacyOrderGuard} from "./legacyOrderGuard.js";
import {pickupNotificationRoutes} from "./routes/pickupNotifications.js";
import {pickupWriteGate} from "./middleware/pickupWriteGate.js";
import {launchCapabilityGate} from "./middleware/launchCapabilityGate.js";
import { previewReadOnlyGate } from "./middleware/previewReadOnlyGate.js";
import express, { Request, Response, type RequestHandler } from "express";
import {createApiAdmission,safeApiError} from "./middleware/apiAdmission.js";
import cors from "cors";
import dotenv from "dotenv";

import healthRoutes from "./routes/health.js";
import merchantRoutes from "./routes/merchant.js";
import adminRoutes from "./routes/admin.js";
import catalogRoutes from "./routes/catalog.js";
import { customerOrderRoutes, merchantOrderRoutes } from "./routes/orders.js";
import riderOrderRoutes from "./routes/riderOrders.js";
import { riderRouter, merchantRiderRouter } from "./routes/riderAccess.js";
import { isAllowedOrigin } from "./corsOrigins.js";
import { customerProfilesRouter } from "./routes/customerProfiles.js";
import { configureApiCacheSafety } from "./middleware/apiCacheSafety.js";

dotenv.config();

export function createApiApp(admission?:RequestHandler){
const app = express();

configureApiCacheSafety(app);

app.use((req,res,next)=>{
  if(!isAllowedOrigin(req.headers.origin)) {
    res.status(403).json({success:false,code:"CORS_ORIGIN_DENIED",error:"Origin is not allowed."});return;
  }
  next();
});
app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  // The authenticated FCM browser installation endpoint requires PUT.
  // CORS only permits the preflight; Firebase auth and shop ownership still
  // authorize the actual write on the API.
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Retry-After']
}));

if(admission) app.use(admission);
else app.use(createApiAdmission());
app.use(previewReadOnlyGate);
app.use(legacyOrderGuard);
app.use(pickupWriteGate);
app.use(launchCapabilityGate);
app.use(express.json({limit:"100kb",inflate:false}));

// Routes
app.use("/health", healthRoutes);
app.use("/api/v1/merchant", merchantRoutes);
app.use("/api/v1/orders", customerOrderRoutes);
app.use("/api/v1/pickup-create-recovery",makePickupCreateRecoveryRouter({rpc:(name,args)=>supabaseAdmin.rpc(name,args),authenticate:authenticateFirebase}));
app.use("/api/v1/merchant/orders", merchantOrderRoutes);
app.use("/api/v1/rider/orders", riderOrderRoutes);
app.use("/api/v1/rider", riderRouter);
app.use("/api/v1/merchant/riders", merchantRiderRouter);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/catalog", catalogRoutes);
app.use("/api/v1/profiles", customerProfilesRouter);
app.use("/api/v1", pickupNotificationRoutes);
app.use("/api/v1/internal/pickup-recovery",makePickupRecoveryTriggerRouter({run:()=>drainScheduledPickupPush(supabaseAdmin)}));
app.use("/api/v1/pickup-reviews",makePickupMealReviewsRouter({rpc:(name,args)=>supabaseAdmin.rpc(name,args),authenticate:authenticateFirebase}));

// 404 Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ success: false, error: "Not Found" });
});

// Generic Error Handler
app.use(safeApiError);

return app;
}

const app=createApiApp();
export default app;
