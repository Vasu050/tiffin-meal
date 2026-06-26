import React, { useState, useEffect } from 'react';
import { 
  User as UserIcon, Calendar, Compass, ShoppingBag, 
  Settings, Power, Info, Bell, ShieldCheck, Mail, MapPin, Phone, RefreshCw, Sparkles, Check
} from 'lucide-react';
import { User, Subscription, Delivery, NonServiceDay, Notification } from '../types';
import DailyRosterPlanner from './DailyRosterPlanner';
import AccountSummaryledger from './AccountSummaryledger';

interface UserDashboardProps {
  currentUser: User;
  onRefreshUser: () => void;
}

export default function UserDashboard({ currentUser, onRefreshUser }: UserDashboardProps) {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [blockedDays, setBlockedDays] = useState<NonServiceDay[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [editingProfile, setEditingProfile] = useState<boolean>(false);
  
  // Profile Form States
  const [profileName, setProfileName] = useState(currentUser.name);
  const [profilePhone, setProfilePhone] = useState(currentUser.phone);
  const [profileAddress, setProfileAddress] = useState(currentUser.address);

  // New Subscription/One-Time Form States
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [mealConfig, setMealConfig] = useState<'lunch' | 'dinner' | 'both'>('both');
  const [deliveryType, setDeliveryType] = useState<'subscription' | 'one-time'>('subscription');
  const [creatingSub, setCreatingSub] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Clear form errors whenever selections change
  const handleTypeChange = (type: 'subscription' | 'one-time') => {
    setDeliveryType(type);
    setFormError(null);
  };

  const handleConfigChange = (config: 'lunch' | 'dinner' | 'both') => {
    setMealConfig(config);
    setFormError(null);
  };

  const handleDateChange = (date: string) => {
    setStartDate(date);
    setFormError(null);
  };

  // Fetch client data
  const fetchData = async () => {
    setLoading(true);
    try {
      onRefreshUser(); // Trigger parent persona refresh to capture updated credit balance tokens in real-time
      
      // 1. Subscription
      const subRes = await fetch(`/api/subscriptions/user/${currentUser.id}`);
      const subData = await subRes.json();
      setSubscription(subData);

      // 2. Deliveries for user
      const delRes = await fetch(`/api/deliveries?userId=${currentUser.id}`);
      const delData = await delRes.json();
      setDeliveries(delData);

      // 3. Admin Non-Service days
      const nsdRes = await fetch('/api/non-service-days');
      const nsdData = await nsdRes.json();
      setBlockedDays(nsdData);

      // 4. Notifications
      const notRes = await fetch(`/api/notifications?userId=${currentUser.id}`);
      const notData = await notRes.json();
      setNotifications(notData);
    } catch (e) {
      console.error("User data fetch error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Establish SSE Connection for real-time notifications!
    const sse = new EventSource('/api/live-notifications');
    sse.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'notification' && data.payload.userId === currentUser.id) {
          // Instantly prepend notification
          setNotifications(prev => [data.payload, ...prev]);
        }
        if (data.type === 'delivery_change' || data.type === 'block_added' || data.type === 'block_removed') {
          // Re-fetch calculations and deliveries immediately for accuracy
          fetchData();
        }
      } catch (err) {
        console.error("SSE parse error", err);
      }
    };

    return () => {
      sse.close();
    };
  }, [currentUser.id]);

  // Handle saving modified profile details
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/users/${currentUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          address: profileAddress
        })
      });
      if (res.ok) {
        setEditingProfile(false);
        onRefreshUser();
        // Give soft visual alert
        addLocalAlert("Profile Saved", "Your delivery context was successfully updated in our rosters.");
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Helper helper to generate alerts locally for snappy feedback
  const addLocalAlert = (title: string, message: string) => {
    const localNot: Notification = {
      id: Math.random().toString(),
      userId: currentUser.id,
      title,
      message,
      type: 'info',
      timestamp: new Date().toISOString(),
      read: false
    };
    setNotifications(prev => [localNot, ...prev]);
  };

  // Toggle delivery cancel option on the calendar
  const handleCancelClick = async (deliveryId: string, currentStatus: string) => {
    const freshStatus = currentStatus === 'Cancelled' ? 'Ordered' : 'Cancelled';
    try {
      const res = await fetch(`/api/deliveries/${deliveryId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: freshStatus })
      });
      if (res.ok) {
        fetchData(); // immediately recalculate subscription and fetch deliveries
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Toggle next-day delivery flag
  const handleToggleNextDay = async () => {
    if (!subscription) return;
    try {
      const res = await fetch(`/api/subscriptions/${subscription.id}/toggle`, {
        method: 'PUT'
      });
      if (res.ok) {
        const updated = await res.json();
        setSubscription(updated);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Assign user subscription details
  const handleSubscribeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingSub(true);
    setFormError(null);
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          type: deliveryType,
          startDate,
          mealConfig
        })
      });
      if (res.ok) {
        setFormError(null);
        await fetchData();
      } else {
        const errorBody = await res.json();
        setFormError(errorBody.error || "Failed to establish delivery arrangement. Please try again.");
      }
    } catch (e) {
      console.error(e);
      setFormError("Connection problem occurred. Please try again later.");
    } finally {
      setCreatingSub(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      const res = await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div id="user_dashboard_container" className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-6 md:p-8 text-white relative overflow-hidden card-shadow flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="relative z-10 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" /> Active Subscriber Workspace
          </div>
          <h2 className="text-2xl md:text-3xl font-display font-semibold tracking-tight text-white">
            Hello, {currentUser.name}! 🍲
          </h2>
          <p className="text-indigo-100/90 text-sm mt-2 leading-relaxed">
            Manage your daily hot meals, review schedule extensions, and customize your delivery preferences easily with real-time carry forward credits.
          </p>

          <div className="flex gap-3 mt-6">
            <button
              onClick={() => setEditingProfile(!editingProfile)}
              className="bg-white text-indigo-950 font-bold text-xs px-4.5 py-2.5 rounded-xl hover:bg-slate-50 cursor-pointer transition shadow-sm animate-button"
            >
              Configure Delivery Address
            </button>
            <button
              onClick={fetchData}
              disabled={loading}
              className="border border-white/20 bg-white/5 hover:bg-white/10 text-white font-bold text-xs px-3 py-2.5 rounded-xl flex items-center gap-2 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refurbish State
            </button>
          </div>
        </div>

        {/* Right side - Gorgeous Tiffin Credits Balance box */}
        <div className="relative z-10 bg-white/10 backdrop-blur-md border border-white/15 p-5 rounded-2xl text-center self-start md:self-center w-full md:w-60 flex flex-col items-center shrink-0">
          <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-200 font-mono block">🍲 Tiffin Balance</span>
          <h3 className="text-4xl font-display font-bold text-emerald-300 mt-1.5 leading-none">
            {currentUser.tiffinCredits ?? 0}
          </h3>
          <span className="text-xs text-white/80 font-medium mt-1">Available Credits</span>
          <div className="text-[10px] bg-indigo-950/40 border border-white/10 px-3 py-1.5 rounded-lg text-indigo-250 mt-4 leading-normal font-mono w-full">
            🔒 Admin Managed Balance
          </div>
        </div>

        {/* Decorative elements */}
        <div className="absolute top-1/2 -right-20 -translate-y-1/2 w-64 h-64 bg-indigo-500 rounded-full blur-3xl opacity-20 pointer-events-none" />
      </div>

      {/* Profile Modification Form Modal Drawer */}
      {editingProfile && (
        <div className="bg-white border border-indigo-100 rounded-2xl p-6 fade-in-enter card-shadow">
          <h3 className="text-md font-display font-bold text-gray-800 flex items-center gap-2">
            <Settings className="w-4 h-4 text-indigo-600" />
            Roster Details Setup
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Setting your authentic address guarantees accurate drop-offs.
          </p>

          <form onSubmit={handleUpdateProfile} className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1">Customer Full Name</label>
              <input
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-205 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1">Roster Phone Number</label>
              <input
                type="text"
                required
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-205 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1">Drop-off Street Address</label>
              <input
                type="text"
                required
                value={profileAddress}
                onChange={(e) => setProfileAddress(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-205 outline-none focus:border-indigo-500"
              />
            </div>
            <div className="md:col-span-3 flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="px-4 py-2 text-xs font-bold text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-indigo-600 text-white font-bold text-xs px-5 py-2.5 rounded-xl hover:bg-indigo-500 cursor-pointer transition"
              >
                Save Details
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subscriptions detail card + setup form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active plan stats */}
        <div className="lg:col-span-2 space-y-6">
          {subscription ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {/* Card 1: allocated meals */}
              <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">Plan Duration</span>
                <h4 className="text-lg font-display font-semibold text-slate-800 mt-1 leading-snug">
                  {subscription.startDate} ~ <span className="text-indigo-600">{subscription.endDate}</span>
                </h4>
                <div className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Includes {subscription.extendedDays} extension days</span>
                </div>
              </div>

              {/* Card 2: balanced meals */}
              <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">Remaining Balance</span>
                <h4 className="text-2xl font-display font-bold text-indigo-600 mt-1">
                  {subscription.remainingMeals} <span className="text-xs font-normal text-slate-400">/ {subscription.totalMeals} meals</span>
                </h4>
                {/* Visual balance progress */}
                <div className="w-full bg-slate-100 rounded-full h-1.5 mt-3 overflow-hidden">
                  <div 
                    className="bg-indigo-600 h-1.5 rounded-full" 
                    style={{ 
                      width: `${subscription.totalMeals > 0 ? (subscription.remainingMeals / subscription.totalMeals) * 100 : 0}%` 
                    }} 
                  />
                </div>
              </div>

              {/* Card 3: consumed count */}
              <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">My Meal Setup</span>
                <h4 className="text-lg font-display font-semibold text-gray-800 mt-1 capitalize">
                  {subscription.mealConfig === 'both' ? 'Lunch + Dinner 🍱' : `${subscription.mealConfig} Meal`}
                </h4>
                <div className="text-xs text-slate-400 mt-2">
                  <span>Consumed: {subscription.consumedMeals} portions</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-indigo-50/20 border border-indigo-100/70 rounded-2xl p-6 text-center">
              <Compass className="w-8 h-8 text-indigo-500 mx-auto" />
              <h4 className="text-sm font-semibold text-indigo-950 mt-2">No active meals identified</h4>
              <p className="text-xs text-indigo-700/80 mt-1 max-w-md mx-auto">
                Sundays do not deduct meals. Compensations are applied on admin non-serviceable days! Set up your meal plan on the right to start deliveries.
              </p>
            </div>
          )}

          {/* Master Toggle controls next-day drop updates */}
          {subscription && (
            <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className={`p-2.5 rounded-xl ${subscription.nextDayDelivery ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-500'}`}>
                  <Power className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-gray-800">
                    Next-Day Delivery: {subscription.nextDayDelivery ? 'ENABLED ✅' : 'DISABLED ❌'}
                  </h4>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Toggle this off to pause upcoming meals temporarily without shortening your credits.
                  </p>
                </div>
              </div>

              <button
                onClick={handleToggleNextDay}
                className={`text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition ${
                  subscription.nextDayDelivery 
                    ? 'bg-rose-50 text-rose-600 hover:bg-rose-100/80' 
                    : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100/80'
                }`}
              >
                {subscription.nextDayDelivery ? 'Pause Deliveries' : 'Resume Deliveries'}
              </button>
            </div>
          )}
        </div>

        {/* Subscribe form sidebar */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
          <h3 className="text-sm font-semibold text-gray-800 font-display">Assign Meal Program</h3>
          <p className="text-xs text-slate-400 mt-1">
            Choose calendar-based subscription or one-time orders.
          </p>

          <form onSubmit={handleSubscribeSubmit} className="space-y-4 mt-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Arrangement Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleTypeChange('subscription')}
                  className={`py-2 text-xs font-bold rounded-lg cursor-pointer transition ${
                    deliveryType === 'subscription' 
                      ? 'bg-indigo-50 text-indigo-700 border-2 border-indigo-500/20' 
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  Subscription Month
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('one-time')}
                  className={`py-2 text-xs font-bold rounded-lg cursor-pointer transition ${
                    deliveryType === 'one-time' 
                      ? 'bg-indigo-50 text-indigo-700 border-2 border-indigo-500/20' 
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  One-time Plate
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Commencing Calendar Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Meal Configuration</label>
              <select
                value={mealConfig}
                onChange={(e: any) => handleConfigChange(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 text-slate-700 bg-white"
              >
                <option value="both">Both Lunch & Dinner (2 meals / day)</option>
                <option value="lunch">Lunch Only (1 meal / day)</option>
                <option value="dinner">Dinner Only (1 meal / day)</option>
              </select>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium leading-relaxed">
                ⚠️ {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={creatingSub}
              className="w-full bg-indigo-600 text-white font-bold text-xs py-3 rounded-xl hover:bg-indigo-500 cursor-pointer disabled:opacity-50 transition card-shadow"
            >
              {creatingSub ? 'Configuring System...' : 'Initiate Delivery Program'}
            </button>
          </form>
        </div>
      </div>

      {/* Main Core Section: Scrollable Dynamic Timeline Planner and Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Scrollable Timeline visual (Take 3 cols) */}
        <div className="lg:col-span-3">
          <DailyRosterPlanner
            subscription={subscription}
            deliveries={deliveries}
            onToggleCancel={handleCancelClick}
            blockedDays={blockedDays}
          />
        </div>

        {/* Real-time Alerts notifications channel (Take 1 col) */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow flex flex-col justify-between max-h-[580px]">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <span className="text-xs font-bold text-slate-800 uppercase font-mono flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-indigo-500 animate-pulse" /> Live Bulletins
              </span>
              {notifications.some(n => !n.read) && (
                <button 
                  onClick={handleMarkNotificationsRead}
                  className="text-[10px] text-indigo-600 font-bold hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="space-y-3 overflow-y-auto max-h-[440px] pr-1">
              {notifications.length > 0 ? (
                notifications.map((notif) => {
                  let badge = "bg-indigo-50/50 text-indigo-700 border-indigo-100/50";
                  if (notif.type === 'success') badge = "bg-indigo-50 text-indigo-900 border-indigo-200";
                  if (notif.type === 'alert' || notif.type === 'expiry') badge = "bg-rose-50 text-rose-700 border-rose-100";

                  return (
                    <div 
                      key={notif.id} 
                      className={`p-3 rounded-xl border text-left text-xs transition relative ${badge} ${!notif.read ? 'border-l-4 font-medium' : 'opacity-85'}`}
                    >
                      <div className="font-semibold flex items-center justify-between gap-1">
                        <span>{notif.title}</span>
                        {!notif.read && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block" />}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                        {notif.message}
                      </p>
                      <span className="text-[9px] text-slate-400 mt-1.5 block">
                        {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-slate-400 italic text-xs">
                  No instant bulletins reported yet.
                </div>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-gray-50 text-[10px] text-gray-400 text-center">
            Secured live-feed channel
          </div>
        </div>
      </div>

      {/* ACCOUNT SUMMARY TRANSACTIONAL LEDGER STATUS (Inspired by User Mockups) */}
      <div className="w-full">
        <AccountSummaryledger
          subscription={subscription}
          deliveries={deliveries}
          currentUser={currentUser}
        />
      </div>
    </div>
  );
}
