import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DB_FILE = path.join(process.cwd(), "database_store.json");

// Define basic interface for DB
interface DatabaseSchema {
  users: any[];
  organizations: any[];
  subscriptions: any[];
  deliveries: any[];
  nonServiceDays: any[];
  notifications: any[];
}

// Seed Initial Data
const INITIAL_DB: DatabaseSchema = {
  users: [
    {
      id: "usr_admin",
      name: "Alice Administrator",
      email: "admin@tiffin.com",
      phone: "+1 (555) 019-2834",
      address: "Admin Suite 100, Central Plaza",
      role: "Admin",
      createdAt: new Date("2026-01-01T10:00:00Z").toISOString()
    },
    {
      id: "usr_delivery",
      name: "Sam Speed Delivery",
      email: "delivery@tiffin.com",
      phone: "+1 (555) 014-9988",
      address: "Delivery Hub Delta",
      role: "Delivery",
      createdAt: new Date("2026-01-02T10:00:00Z").toISOString()
    },
    {
      id: "usr_john",
      name: "John Doe (Developer)",
      email: "animeloveranimelover72@gmail.com",
      phone: "+1 (555) 012-3456",
      address: "Apt 4B, 742 Evergreen Terrace, Springfield",
      role: "User",
      organizationId: "org_techcorp",
      tiffinCredits: 1,
      createdAt: new Date("2026-05-15T08:30:00Z").toISOString()
    },
    {
      id: "usr_mary",
      name: "Mary Smith",
      email: "mary@tiffin.com",
      phone: "+1 (555) 018-7654",
      address: "101 Maple Avenue, Oakridge",
      role: "User",
      tiffinCredits: 15,
      createdAt: new Date("2026-05-16T09:15:00Z").toISOString()
    }
  ],
  organizations: [
    {
      id: "org_techcorp",
      name: "TechCorp Headquarters",
      address: "99 Technology Drive, Silicon Valley",
      createdAt: new Date("2026-01-01T08:00:00Z").toISOString()
    },
    {
      id: "org_biolabs",
      name: "BioLabs Research Inc",
      address: "246 Science Parkway, Biotech Circle",
      createdAt: new Date("2026-01-10T08:00:00Z").toISOString()
    }
  ],
  subscriptions: [],
  deliveries: [],
  nonServiceDays: [
    {
      id: "nsd_1",
      date: "2026-05-25", // Seed a holiday in late May
      description: "Memorial Day Holiday",
      createdAt: new Date().toISOString()
    }
  ],
  notifications: [
    {
      id: "not_1",
      userId: "usr_john",
      title: "Welcome to Tiffin System!",
      message: "Your subscription setup can be fully managed here. Notice that Sundays are non-deliverable, but admin holidays automatically extend your plan!",
      type: "success",
      timestamp: new Date().toISOString(),
      read: false
    }
  ]
};

// Database utility class with lazy-loaded storage
class SafeJSONDb {
  private data: DatabaseSchema | null = null;

  public load(): DatabaseSchema {
    if (this.data) return this.data;
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, "utf-8");
        this.data = JSON.parse(raw);
        console.log(`Database loaded successfully from ${DB_FILE}`);
      } else {
        this.data = JSON.parse(JSON.stringify(INITIAL_DB));
        this.save();
        console.log(`Initialized and saved default seed database to ${DB_FILE}`);
      }
    } catch (e) {
      console.error("Failed to load / parse database. Falling back to memory config.", e);
      this.data = JSON.parse(JSON.stringify(INITIAL_DB));
    }
    return this.data!;
  }

  public save() {
    if (!this.data) return;
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), "utf-8");
    } catch (e) {
      console.error("Failed to persist database to file", e);
    }
  }
}

const dbInstance = new SafeJSONDb();

// -------------------------------------------------------------
// BUSINESS LOGIC HELPERS
// -------------------------------------------------------------

function formatDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function isSunday(dateStr: string): boolean {
  // Parsing dateStr manually to avoid local timezone displacement
  const parts = dateStr.split("-");
  const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  return d.getDay() === 0;
}

function getDatesInRange(startDateStr: string, endDateStr: string): string[] {
  const dates: string[] = [];
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);

  const current = new Date(start);
  while (current <= end) {
    dates.push(formatDate(current));
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

// Subordinate details getters for safety
function getUserName(db: DatabaseSchema, id: string): string {
  return db.users.find(u => u.id === id)?.name || "Unknown User";
}
function getUserAddress(db: DatabaseSchema, id: string): string {
  return db.users.find(u => u.id === id)?.address || "No Address Provided";
}
function getUserPhone(db: DatabaseSchema, id: string): string {
  return db.users.find(u => u.id === id)?.phone || "No Phone Contact";
}
function getUserOrgId(db: DatabaseSchema, id: string): string | undefined {
  return db.users.find(u => u.id === id)?.organizationId;
}

function calculateEndDateAndServiceableDays(
  startDateStr: string,
  mealConfig: 'lunch' | 'dinner' | 'both',
  adminBlockedDates: string[],
  cancelledDates: string[]
) {
  const start = new Date(startDateStr);
  
  // Base duration is 1 calendar month
  const baseEnd = new Date(start);
  baseEnd.setMonth(baseEnd.getMonth() + 1);
  baseEnd.setDate(baseEnd.getDate() - 1);
  const baseEndDateStr = formatDate(baseEnd);

  let currentEndDate = new Date(baseEnd);
  let previousEndDateStr = "";
  let extendedDaysCount = 0;

  // Convergence Loop for Extensions
  // Pushing currentEndDate forward may include more Sundays or Admin blocked days, requiring more iterations
  let loops = 0;
  while (formatDate(currentEndDate) !== previousEndDateStr && loops < 100) {
    loops++;
    previousEndDateStr = formatDate(currentEndDate);
    const datesInRange = getDatesInRange(startDateStr, previousEndDateStr);

    let blockedCount = 0;
    for (const date of datesInRange) {
      if (adminBlockedDates.includes(date) && !isSunday(date)) {
        blockedCount++;
      }
    }

    let cancelledCount = 0;
    for (const date of datesInRange) {
      if (cancelledDates.includes(date) && !isSunday(date) && !adminBlockedDates.includes(date)) {
        cancelledCount++;
      }
    }

    const totalExtensions = blockedCount + cancelledCount;
    extendedDaysCount = totalExtensions;

    const updatedEnd = new Date(baseEnd);
    updatedEnd.setDate(updatedEnd.getDate() + totalExtensions);
    currentEndDate = updatedEnd;
  }

  const finalEndDateStr = formatDate(currentEndDate);
  const finalDates = getDatesInRange(startDateStr, finalEndDateStr);

  let sundaysCount = 0;
  let blockedInside = 0;

  for (const date of finalDates) {
    if (isSunday(date)) {
      sundaysCount++;
    } else if (adminBlockedDates.includes(date)) {
      blockedInside++;
    }
  }

  const totalDays = finalDates.length;
  // Serviceable days = days with food, which EXCLUDES sundays and admin blocks.
  const serviceableDays = totalDays - sundaysCount - blockedInside;
  const mealsPerDay = mealConfig === 'both' ? 2 : 1;
  const totalMeals = serviceableDays * mealsPerDay;

  return {
    baseEndDate: baseEndDateStr,
    endDate: finalEndDateStr,
    extendedDays: extendedDaysCount,
    totalMeals: totalMeals,
    serviceableDays: serviceableDays
  };
}

// Master state synchronizer for subscriptions
function syncSubscriptionDeliveries(db: DatabaseSchema, subId: string) {
  const sub = db.subscriptions.find(s => s.id === subId);
  if (!sub) return;

  const adminBlockedDates = db.nonServiceDays.map(nsd => nsd.date);
  
  // Find current deliveries for this sub
  const subDeliveries = db.deliveries.filter(d => d.subscriptionId === sub.id);
  
  // A date is fully cancelled if all scheduled meals on that date are cancelled by the user
  const uniqueDates = Array.from(new Set(subDeliveries.map(d => d.date)));
  const userCancelledDates = uniqueDates.filter(date => {
    const dayDels = subDeliveries.filter(d => d.date === date);
    if (dayDels.length === 0) return false;
    
    // Check if ALL expected meals on this day are Cancelled
    const scheduledMealTypes = sub.mealConfig === 'both' ? ['lunch', 'dinner'] : [sub.mealConfig];
    return scheduledMealTypes.every(mt => {
      const d = dayDels.find(x => x.mealType === mt);
      return d && d.status === 'Cancelled';
    });
  });

  let calc;
  if (sub.type === 'one-time') {
    // One time doesn't support monthly calculations, but we calculate based on 1 day
    const isSun = isSunday(sub.startDate);
    const isBlk = adminBlockedDates.includes(sub.startDate);
    const meals = sub.mealConfig === 'both' ? 2 : 1;
    calc = {
      baseEndDate: sub.startDate,
      endDate: sub.startDate,
      extendedDays: 0,
      totalMeals: isSun || isBlk ? 0 : meals,
      serviceableDays: isSun || isBlk ? 0 : 1
    };
  } else {
    calc = calculateEndDateAndServiceableDays(
      sub.startDate, 
      sub.mealConfig, 
      adminBlockedDates, 
      userCancelledDates
    );
  }

  // Update subscription record fields
  sub.baseEndDate = calc.baseEndDate;
  sub.endDate = calc.endDate;
  sub.extendedDays = calc.extendedDays;
  sub.totalMeals = calc.totalMeals;

  // Filter out any deliveries we need to keep ('Delivered' or 'Cancelled') that fall within the valid range
  const keepers = subDeliveries.filter(d => {
    const isWithinRange = d.date >= sub.startDate && d.date <= sub.endDate;
    const isPermanent = d.status === 'Delivered' || d.status === 'Cancelled';
    return isWithinRange && isPermanent;
  });

  const rangeDates = getDatesInRange(sub.startDate, sub.endDate);
  const updatedDeliveries: any[] = [];

  for (const date of rangeDates) {
    const isSun = isSunday(date);
    const isAdminBlocked = adminBlockedDates.includes(date);
    const mealTypes: ('lunch' | 'dinner')[] = sub.mealConfig === 'both' ? ['lunch', 'dinner'] : [sub.mealConfig];

    for (const mt of mealTypes) {
      const match = keepers.find(k => k.date === date && k.mealType === mt);
      if (match) {
        updatedDeliveries.push(match);
      } else {
        let status: any = "Ordered";
        if (isSun) status = "Sunday";
        else if (isAdminBlocked) status = "Blocked";

        updatedDeliveries.push({
          id: `del_${Math.random().toString(36).substring(2, 11)}`,
          subscriptionId: sub.id,
          userId: sub.userId,
          userName: getUserName(db, sub.userId),
          userAddress: getUserAddress(db, sub.userId),
          userPhone: getUserPhone(db, sub.userId),
          organizationId: getUserOrgId(db, sub.userId),
          date: date,
          mealType: mt,
          status: status,
          updatedAt: new Date().toISOString()
        });
      }
    }
  }

  // Rewrite global deliveries for this sub
  db.deliveries = db.deliveries.filter(d => d.subscriptionId !== sub.id);
  db.deliveries.push(...updatedDeliveries);

  // Recalculate consumed and remaining meals
  const consumed = updatedDeliveries.filter(d => d.status === 'Delivered').length;
  sub.consumedMeals = consumed;
  sub.remainingMeals = Math.max(0, sub.totalMeals - consumed);
}

// -------------------------------------------------------------
// MAIN SERVER DEFINITION
// -------------------------------------------------------------

async function runServer() {
  const app = express();
  app.use(express.json());

  // Prevent browser caching for the SPA entrypoint (forces fresh bundle script paths always)
  app.use((req, res, next) => {
    if (req.path === "/" || req.path === "/index.html") {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
    }
    next();
  });

  // SSE client manager
  let activeClients: any[] = [];

  // API endpoint for SSE real-time notifications
  app.get("/api/live-notifications", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const client = { id: Date.now(), res };
    activeClients.push(client);
    console.log(`Real-time notification listener connected. Total clients: ${activeClients.length}`);

    req.on("close", () => {
      activeClients = activeClients.filter(c => c.id !== client.id);
      console.log(`Real-time client disconnected. Total clients: ${activeClients.length}`);
    });
  });

  // Helper helper to dispatch alerts
  function triggerRealtimeUpdate(type: string, payload: any) {
    activeClients.forEach(c => {
      try {
        c.res.write(`data: ${JSON.stringify({ type, payload })}\n\n`);
      } catch (e) {
        console.error("SSE push delivery failure", e);
      }
    });
  }

  function addNotification(db: DatabaseSchema, userId: string, title: string, message: string, type: 'info' | 'success' | 'alert' | 'expiry' = 'info') {
    const freshNotif = {
      id: `not_${Math.random().toString(36).substring(2, 11)}`,
      userId,
      title,
      message,
      type,
      timestamp: new Date().toISOString(),
      read: false
    };
    db.notifications.unshift(freshNotif);
    // Cut old notifications to avoid bloat (max 50)
    if (db.notifications.length > 300) {
      db.notifications = db.notifications.slice(0, 300);
    }
    triggerRealtimeUpdate("notification", freshNotif);
  }

  // -------------------------------------------------------------
  // API EXPORTS (REST ROUTES)
  // -------------------------------------------------------------

  // Helper database reference
  const database = dbInstance.load();

  // Swagger/API Documentation JSON Endpoint
  app.get("/api-docs", (req, res) => {
    res.json({
      swagger: "2.0",
      info: {
        title: "Tiffin Meal Management System API Docs",
        version: "1.0.0",
        description: "REST APIs for Subscription Calculations, Carrying Forward, Multi-Role Status Reporting (User, Delivery, Admin)."
      },
      host: "localhost:3000",
      basePath: "/api",
      schemes: ["http"],
      paths: {
        "/users": {
          get: { summary: "Gets all users in system", responses: { 200: { description: "Successful list" } } },
          post: { summary: "Creates or adds a new user role profile", responses: { 201: { description: "User added" } } }
        },
        "/subscriptions/:userId": {
          get: { summary: "Gets current user's active plan detail" }
        },
        "/non-service-days": {
          get: { summary: "Gets dates blocked by admin" },
          post: { summary: "Blocks a date and extends active subscriptions" }
        }
      }
    });
  });

  // 1. SYSTEM CHUNKS
  app.get("/api/db/reset", (req, res) => {
    const memoryDefault = JSON.parse(JSON.stringify(INITIAL_DB));
    database.users = memoryDefault.users;
    database.organizations = memoryDefault.organizations;
    database.subscriptions = memoryDefault.subscriptions;
    database.deliveries = memoryDefault.deliveries;
    database.nonServiceDays = memoryDefault.nonServiceDays;
    database.notifications = memoryDefault.notifications;
    dbInstance.save();
    res.json({ success: true, message: "Database re-seeded successfully." });
  });

  // 2. USERS
  app.get("/api/users", (req, res) => {
    res.json(database.users);
  });

  app.post("/api/users", (req, res) => {
    const { name, email, phone, address, role, organizationId, tiffinCredits } = req.body;
    if (!name || !email || !role) {
      return res.status(400).json({ error: "Name, email and role are crucial fields" });
    }
    const preExisting = database.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (preExisting) {
      return res.status(400).json({ error: "User with this registered email already exists!" });
    }

    const newUser = {
      id: `usr_${Math.random().toString(36).substring(2, 11)}`,
      name,
      email,
      phone: phone || "+1 (555) 000-0000",
      address: address || "Default Street",
      role,
      organizationId: organizationId || undefined,
      tiffinCredits: tiffinCredits !== undefined ? Number(tiffinCredits) : 0,
      createdAt: new Date().toISOString()
    };
    database.users.push(newUser);
    dbInstance.save();
    res.status(201).json(newUser);
  });

  app.put("/api/users/:id", (req, res) => {
    const { name, phone, address, organizationId, role, tiffinCredits } = req.body;
    const user = database.users.find(u => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: "User profile requested was not found" });

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (address) user.address = address;
    if (role) user.role = role;
    if (tiffinCredits !== undefined) user.tiffinCredits = Number(tiffinCredits);
    user.organizationId = organizationId === "" ? undefined : organizationId;

    // Side effect: update address inside Deliveries for active ordered ones
    database.deliveries.forEach(d => {
      if (d.userId === user.id && d.status === "Ordered") {
        d.userName = user.name;
        d.userAddress = user.address;
        d.userPhone = user.phone;
        d.organizationId = user.organizationId;
      }
    });

    dbInstance.save();
    res.json(user);
  });

  // 3. ORGANIZATIONS
  app.get("/api/organizations", (req, res) => {
    res.json(database.organizations);
  });

  app.post("/api/organizations", (req, res) => {
    const { name, address } = req.body;
    if (!name) return res.status(400).json({ error: "Organization name is missing" });

    const newOrg = {
      id: `org_${Math.random().toString(36).substring(2, 11)}`,
      name,
      address: address || "No address provided",
      createdAt: new Date().toISOString()
    };
    database.organizations.push(newOrg);
    dbInstance.save();
    res.status(201).json(newOrg);
  });

  // 4. SUBSCRIPTIONS
  app.get("/api/subscriptions/user/:userId", (req, res) => {
    const sub = database.subscriptions.find(s => s.userId === req.params.userId);
    if (sub) {
      // Proactive check of expiration and remaining meal levels
      let notifAdded = false;
      const endT = new Date(sub.endDate).getTime();
      const nowT = new Date().getTime();
      const diffDays = (endT - nowT) / (1000 * 60 * 60 * 24);

      const hasExpiryNotif = database.notifications.some(n => 
        n.userId === sub.userId && 
        n.title === "Subscription Expiry Nearing ⏳" && 
        (new Date().getTime() - new Date(n.timestamp).getTime()) < 86400000
      );

      if (diffDays >= 0 && diffDays <= 5 && !hasExpiryNotif) {
        addNotification(
          database,
          sub.userId,
          "Subscription Expiry Nearing ⏳",
          `Heads up! Your meal plan is ending on ${sub.endDate} (${Math.ceil(diffDays)} days left). Secure a renewal to keep receiving fresh tiffins!`,
          "expiry"
        );
        notifAdded = true;
      }

      const hasLowMealNotif = database.notifications.some(n => 
        n.userId === sub.userId && 
        n.title === "Low Meal Token Balance 🍱" && 
        (new Date().getTime() - new Date(n.timestamp).getTime()) < 86400000
      );

      if (sub.remainingMeals <= 6 && sub.type !== "one-time" && !hasLowMealNotif && sub.remainingMeals > 0) {
        addNotification(
          database,
          sub.userId,
          "Low Meal Token Balance 🍱",
          `Warning: Only ${sub.remainingMeals} meal credits are left in your contract. Coordinate with Admin to top up your credits.`,
          "expiry"
        );
        notifAdded = true;
      }

      if (notifAdded) {
        dbInstance.save();
      }
    }
    res.json(sub || null);
  });

  app.get("/api/subscriptions", (req, res) => {
    res.json(database.subscriptions);
  });

  app.post("/api/subscriptions", (req, res) => {
    const { userId, type, startDate, mealConfig, nextDayDelivery } = req.body;
    if (!userId || !startDate || !mealConfig) {
      return res.status(400).json({ error: "userId, startDate and mealConfig are critical fields" });
    }

    const user = database.users.find(u => u.id === userId);
    if (!user) {
      return res.status(404).json({ error: "User profile requested was not found" });
    }

    const availableCredits = user.tiffinCredits !== undefined ? user.tiffinCredits : 0;
    const mealsPerDay = mealConfig === 'both' ? 2 : 1;
    const neededCredits = type === 'one-time' ? mealsPerDay : 1;

    if (user.role === 'User' && availableCredits < neededCredits) {
      return res.status(400).json({
        error: `Insufficient Tiffin Credits! You have only ${availableCredits} tiffin credit(s), but this arrangement requires at least ${neededCredits} credit(s). Please contact the Admin to top up your balance.`
      });
    }

    // Standardize: delete details of already active sub for user to prevent conflict
    database.subscriptions = database.subscriptions.filter(s => s.userId !== userId);
    // Also prune their future pending deliveries to keep calendar clear
    database.deliveries = database.deliveries.filter(d => d.userId === userId && d.status !== 'Ordered');

    const subId = `sub_${Math.random().toString(36).substring(2, 11)}`;
    const newSub = {
      id: subId,
      userId,
      type: type || 'subscription',
      startDate,
      endDate: startDate, // temporary, will be calculate dynamically immediately after:
      baseEndDate: startDate,
      extendedDays: 0,
      totalMeals: 0,
      consumedMeals: 0,
      remainingMeals: 0,
      mealConfig,
      nextDayDelivery: nextDayDelivery === undefined ? true : nextDayDelivery,
      createdAt: new Date().toISOString()
    };

    database.subscriptions.push(newSub);
    
    // Sync calculations and populate Deliveries
    syncSubscriptionDeliveries(database, subId);
    dbInstance.save();
    
    addNotification(
      database,
      userId,
      "Subscription Assigned",
      `Your premium ${mealConfig} meals subscription starting from ${startDate} was set up by Admin!`,
      "success"
    );

    res.status(201).json(newSub);
  });

  app.put("/api/subscriptions/:id/toggle", (req, res) => {
    const sub = database.subscriptions.find(s => s.id === req.params.id);
    if (!sub) return res.status(404).json({ error: "Subscription plan not found" });

    sub.nextDayDelivery = !sub.nextDayDelivery;
    dbInstance.save();

    addNotification(
      database,
      sub.userId,
      "Delivery Toggled",
      `Your next-day delivery status was manually toggled ${sub.nextDayDelivery ? 'ON ✅' : 'OFF ❌'}.`
    );

    res.json(sub);
  });

  // 5. DELIVERIES & STATUS WORKFLOWS
  app.get("/api/deliveries", (req, res) => {
    const { date, userId, organizationId, status } = req.query;
    let list = database.deliveries;

    if (date) list = list.filter(d => d.date === date);
    if (userId) list = list.filter(d => d.userId === userId);
    if (organizationId) list = list.filter(d => d.organizationId === organizationId);
    if (status) list = list.filter(d => d.status === status);

    // Sort by Date, then meal type
    list = [...list].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.mealType.localeCompare(b.mealType);
    });

    res.json(list);
  });

  app.put("/api/deliveries/:id/status", (req, res) => {
    const { status, operatorId } = req.body; // status can be Ordered, Delivered, Cancelled
    if (!status) return res.status(400).json({ error: "A target delivery status must be supplied" });

    const delivery = database.deliveries.find(d => d.id === req.params.id);
    if (!delivery) return res.status(404).json({ error: "Delivery slot record not found" });

    const previousStatus = delivery.status;
    delivery.status = status;
    delivery.updatedAt = new Date().toISOString();
    if (operatorId) delivery.updatedBy = operatorId;

    // Adjust user Tiffin Credits balance based on status transition
    if (previousStatus !== "Delivered" && status === "Delivered") {
      const u = database.users.find(x => x.id === delivery.userId);
      if (u) {
        if (u.tiffinCredits === undefined) u.tiffinCredits = 0;
        u.tiffinCredits = Math.max(0, u.tiffinCredits - 1);
      }
    } else if (previousStatus === "Delivered" && status !== "Delivered") {
      const u = database.users.find(x => x.id === delivery.userId);
      if (u) {
        if (u.tiffinCredits === undefined) u.tiffinCredits = 0;
        u.tiffinCredits += 1;
      }
    }

    // If it belongs to a subscription, we trigger synchronization!
    if (delivery.subscriptionId) {
      syncSubscriptionDeliveries(database, delivery.subscriptionId);
    }
    dbInstance.save();

    // Notify instantly
    if (status === "Delivered") {
      addNotification(
        database,
        delivery.userId,
        "Meal Delivered 🍲",
        `Your ${delivery.mealType} meal on ${delivery.date} was successfully hand-delivered. Bon Appétit!`,
        "success"
      );

      // Instantly notify ADMINS
      const adminUsers = database.users.filter(u => u.role === 'Admin');
      for (const admin of adminUsers) {
        addNotification(
          database,
          admin.id,
          "Delivery Completed ✅",
          `Rider marked the ${delivery.mealType} meal for ${delivery.userName} (${delivery.date}) as Delivered.`,
          "success"
        );
      }

      // Trigger standard visual reloads and push admin socket notifications
      triggerRealtimeUpdate("delivery_change", { deliveryId: delivery.id, status });
      triggerRealtimeUpdate("admin_delivery_completed", { 
        deliveryId: delivery.id, 
        userName: delivery.userName, 
        mealType: delivery.mealType, 
        date: delivery.date 
      });
    } else if (status === "Cancelled") {
      addNotification(
        database,
        delivery.userId,
        "Order Cancelled ❌",
        `Your ${delivery.mealType} meal on ${delivery.date} was marked Cancelled. An extension of 1 day is applied.`,
        "alert"
      );
      triggerRealtimeUpdate("delivery_change", { deliveryId: delivery.id, status });
    }

    res.json(delivery);
  });

  // Bulk company-wide organizational delivery processing
  app.post("/api/deliveries/bulk-org", (req, res) => {
    const { organizationId, date, mealType, operatorId } = req.body;
    if (!organizationId || !date || !mealType) {
      return res.status(400).json({ error: "organizationId, date and mealType are needed" });
    }

    const matchedDeliveries = database.deliveries.filter(d => {
      const isOrg = d.organizationId === organizationId;
      const isDt = d.date === date;
      const isMl = d.mealType === mealType;
      // EXCEPT those who cancelled (Cancelled and Sundays / Blocked remain unchanged)
      const isOrdered = d.status === "Ordered";
      return isOrg && isDt && isMl && isOrdered;
    });

    matchedDeliveries.forEach(d => {
      d.status = "Delivered";
      d.updatedAt = new Date().toISOString();
      if (operatorId) d.updatedBy = operatorId;

      if (d.subscriptionId) {
        syncSubscriptionDeliveries(database, d.subscriptionId);
      }

      addNotification(
        database,
        d.userId,
        "Meal Delivered 🍲",
        `Your organizational ${d.mealType} meal on ${d.date} was delivered in bulk!`,
        "success"
      );
    });

    dbInstance.save();
    
    // Instantly notify ADMINS
    const adminUsers = database.users.filter(u => u.role === 'Admin');
    for (const admin of adminUsers) {
      addNotification(
        database,
        admin.id,
        "Bulk Delivery Completed ✅",
        `Rider processed bulk delivery of ${mealType}s for organization on ${date} (${matchedDeliveries.length} portions).`,
        "success"
      );
    }
    
    triggerRealtimeUpdate("bulk_delivery", { organizationId, date, count: matchedDeliveries.length });
    triggerRealtimeUpdate("admin_delivery_completed", { 
      userName: `Bulk Org (${matchedDeliveries.length} ports)`, 
      mealType, 
      date 
    });

    res.json({
      success: true,
      modifiedCount: matchedDeliveries.length,
      message: `Delivered ${matchedDeliveries.length} portions to the organization.`
    });
  });

  // 6. ADMIN NON-SERVICEABLE BLOCKED DAYS
  app.get("/api/non-service-days", (req, res) => {
    res.json(database.nonServiceDays);
  });

  app.post("/api/non-service-days", (req, res) => {
    const { date, description } = req.body;
    if (!date || !description) {
      return res.status(400).json({ error: "Both a date and a description represent why this day is blocked" });
    }

    // Avoid duplicating a blocked date
    if (database.nonServiceDays.find(d => d.date === date)) {
      return res.status(400).json({ error: "This date is already marked as blocked" });
    }

    const blockItem = {
      id: `nsd_${Math.random().toString(36).substring(2, 11)}`,
      date,
      description,
      createdAt: new Date().toISOString()
    };
    database.nonServiceDays.push(blockItem);

    // CRITICAL: Force recalculation / synchronizations on ALL subscriptions to extend ranges automatically!
    database.subscriptions.forEach(sub => {
      syncSubscriptionDeliveries(database, sub.id);
    });

    // Send notifications to ALL system users
    database.users.forEach(u => {
      if (u.role === "User") {
        addNotification(
          database,
          u.id,
          "Admin Announcement 🔒",
          `Admin announced ${date} as a non-deliverable day due to: "${description}". Your plan is extended!`,
          "alert"
        );
      }
    });

    dbInstance.save();
    triggerRealtimeUpdate("block_added", blockItem);

    res.status(201).json(blockItem);
  });

  app.delete("/api/non-service-days/:id", (req, res) => {
    const matchIndex = database.nonServiceDays.findIndex(d => d.id === req.params.id);
    if (matchIndex === -1) {
      return res.status(404).json({ error: "Blocked day item not located" });
    }

    const removedDate = database.nonServiceDays[matchIndex].date;
    database.nonServiceDays.splice(matchIndex, 1);

    // Recalculate subscriptions (they might shorten if they got extended due to this deleted block)
    database.subscriptions.forEach(sub => {
      syncSubscriptionDeliveries(database, sub.id);
    });

    // Notify ALL system users
    database.users.forEach(u => {
      if (u.role === "User") {
        addNotification(
          database,
          u.id,
          "Admin Schedule Update 🔓",
          `Admin unblocked the date ${removedDate}. Subscriptions recalculated accordingly.`,
          "info"
        );
      }
    });

    dbInstance.save();
    triggerRealtimeUpdate("block_removed", { date: removedDate });

    res.json({ success: true, message: "Blocked day removed and systems recalculated." });
  });

  // 7. NOTIFICATIONS
  app.get("/api/notifications", (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: "userId query parameter must be supplied" });

    const filtered = database.notifications.filter(n => n.userId === userId);
    res.json(filtered);
  });

  app.post("/api/notifications/read", (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: "userId is required to mark notifications read" });

    database.notifications.forEach(n => {
      if (n.userId === userId) n.read = true;
    });
    dbInstance.save();
    res.json({ success: true });
  });

  // 8. METRICS / MONITOR STATS FOR ADMIN
  app.get("/api/admin/stats", (req, res) => {
    const todayStr = formatDate(new Date());

    const totalUsers = database.users.filter(u => u.role === "User").length;
    const activeSubscriptions = database.subscriptions.length;

    // Todays breakdown counts
    const todayDeliveries = database.deliveries.filter(d => d.date === todayStr);
    
    const lunchStats = { ordered: 0, delivered: 0, cancelled: 0 };
    const dinnerStats = { ordered: 0, delivered: 0, cancelled: 0 };

    todayDeliveries.forEach(d => {
      const statsObj = d.mealType === 'lunch' ? lunchStats : dinnerStats;
      if (d.status === 'Ordered') statsObj.ordered++;
      else if (d.status === 'Delivered') statsObj.delivered++;
      else if (d.status === 'Cancelled') statsObj.cancelled++;
    });

    // Expiry approachers: subscriptions ending in the next 5 days
    const upcomingExp = database.subscriptions.filter(s => {
      const endT = new Date(s.endDate).getTime();
      const nowT = new Date().getTime();
      const diffDays = (endT - nowT) / (1000 * 60 * 60 * 24);
      return diffDays >= 0 && diffDays <= 5;
    }).length;

    // Remaining meals warning (less than 6 meals remaining)
    const lowBalCount = database.subscriptions.filter(s => s.remainingMeals <= 6 && s.type !== "one-time").length;

    res.json({
      totalUsers,
      activeSubscriptions,
      todaysDeliveries: {
        lunch: lunchStats,
        dinner: dinnerStats
      },
      upcomingExpiryCount: upcomingExp,
      lowBalanceCount: lowBalCount
    });
  });

  // -------------------------------------------------------------
  // VITE DEV MIDDLEWARE / STATIC ASSETS
  // -------------------------------------------------------------

  const distPath = path.join(process.cwd(), "dist");
  const isProduction = process.env.NODE_ENV === "production" || __filename.includes("dist") || __filename.endsWith("server.cjs");

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);

    // Development SPA file fallback route.
    // Handles requests by serving the index.html file transformed by Vite.
    app.get("*", async (req, res, next) => {
      const ext = path.extname(req.path).toLowerCase();
      if (ext && ext !== ".html" && ext !== ".htm") {
        return res.status(404).send("Asset not found");
      }
      if (req.path.startsWith("/assets/") || req.path.startsWith("/node_modules/")) {
        return res.status(404).send("Resource not found");
      }

      try {
        const url = req.originalUrl;
        let template = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf-8");
        template = await vite.transformIndexHtml(url, template);

        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      // Avoid falling back to index.html for missing static files, assets or developer source files.
      // This prevents "Uncaught SyntaxError: Unexpected token '<'" in client console.
      const ext = path.extname(req.path).toLowerCase();
      if (ext && ext !== ".html" && ext !== ".htm") {
        return res.status(404).send("Asset not found");
      }
      if (req.path.startsWith("/src/") || req.path.startsWith("/assets/") || req.path.startsWith("/node_modules/")) {
        return res.status(404).send("Resource not found");
      }

      // Instruct the browser not to cache index.html to ensure users always receive the latest bundle script version
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`===============================================`);
    console.log(`  TIFFIN ORDER MANAGEMENT SERVER RUNNING ON PORT ${PORT}`);
    console.log(`  Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(`  Local URL: http://localhost:${PORT}`);
    console.log(`===============================================`);
  });
}

runServer().catch(err => {
  console.error("Critical failure during Express server start:", err);
});
