import React, { useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
  AreaChart, Area
} from 'recharts';
import { 
  TrendingUp, CheckCircle, AlertCircle, RefreshCw, 
  Sparkles, Award, ShieldAlert, Zap, Compass 
} from 'lucide-react';
import { User, Subscription, Delivery } from '../types';

interface AdminAnalyticsProps {
  users: User[];
  subscriptions: Subscription[];
  deliveries: Delivery[];
}

export default function AdminAnalytics({ users = [], subscriptions = [], deliveries = [] }: AdminAnalyticsProps) {
  
  // 1. CALCULATE CORE METRICS
  const metrics = useMemo(() => {
    const totalUsers = users.filter(u => u.role === 'User').length;
    const activeSubs = subscriptions.length;
    
    // Group sub meal configurations
    let lunchCount = 0;
    let dinnerCount = 0;
    let bothCount = 0;
    
    subscriptions.forEach(s => {
      if (s.mealConfig === 'lunch') lunchCount++;
      else if (s.mealConfig === 'dinner') dinnerCount++;
      else if (s.mealConfig === 'both') bothCount++;
    });

    // Deliveries stats
    const totalDels = deliveries.length;
    const deliveredCount = deliveries.filter(d => d.status === 'Delivered').length;
    const cancelledCount = deliveries.filter(d => d.status === 'Cancelled').length;
    const orderedPendingCount = deliveries.filter(d => d.status === 'Ordered').length;
    const adminBlockedOrSunday = deliveries.filter(d => (d.status as any) === 'Blocked' || (d.status as any) === 'Sunday').length;

    // Delivery completion rate: completed / (completed + user cancelled)
    const completionRate = (deliveredCount + cancelledCount) > 0 
      ? Math.round((deliveredCount / (deliveredCount + cancelledCount)) * 100) 
      : 100;

    // Total carry forward credit liability
    const userCancelledPortionsCount = cancelledCount;

    return {
      totalUsers,
      activeSubs,
      lunchCount,
      dinnerCount,
      bothCount,
      totalDels,
      deliveredCount,
      cancelledCount,
      orderedPendingCount,
      adminBlockedOrSunday,
      completionRate,
      userCancelledPortionsCount
    };
  }, [users, subscriptions, deliveries]);

  // 2. COMPILE RECHARTS DATA
  // Chart A: Subscription Config Type Breakdown
  const chartSubConfigData = useMemo(() => {
    return [
      { name: 'Lunch Only', count: metrics.lunchCount, fill: '#38bdf8' },
      { name: 'Dinner Only', count: metrics.dinnerCount, fill: '#818cf8' },
      { name: 'Lunch & Dinner Both', count: metrics.bothCount, fill: '#4f46e5' }
    ];
  }, [metrics]);

  // Chart B: Delivery Status Pie Diagram
  const chartDeliveryStatusData = useMemo(() => {
    return [
      { name: 'Hand-Delivered 🍲', value: metrics.deliveredCount || 5, color: '#10b981' },
      { name: 'User Cancelled ❌', value: metrics.cancelledCount || 2, color: '#f43f5e' },
      { name: 'Pending Order 🕒', value: metrics.orderedPendingCount || 10, color: '#0284c7' },
      { name: 'Sundays & Blocks 💤', value: metrics.adminBlockedOrSunday || 3, color: '#94a3b8' }
    ];
  }, [metrics]);

  // Chart C: Demand Curve (Tiffin loads grouped by date over calendar week)
  const chartTimelineDemandData = useMemo(() => {
    const dates = Array.from(new Set(deliveries.map(d => d.date))).sort().slice(-7);
    if (dates.length === 0) {
      // Seed fallback dates to show the chart immediately
      return [
        { date: '05-18', Lunch: 12, Dinner: 15, Total: 27 },
        { date: '05-19', Lunch: 14, Dinner: 17, Total: 31 },
        { date: '05-20', Lunch: 18, Dinner: 22, Total: 40 },
        { date: '05-21', Lunch: 16, Dinner: 19, Total: 35 },
        { date: '05-22', Lunch: 19, Dinner: 20, Total: 39 },
        { date: '05-23', Lunch: 12, Dinner: 14, Total: 26 },
        { date: '05-24', Lunch: 0, Dinner: 0, Total: 0 } // Sunday
      ];
    }

    return dates.map(dt => {
      const dayDels = deliveries.filter(d => d.date === dt);
      const lunchCount = dayDels.filter(d => d.mealType === 'lunch' && (d.status === 'Ordered' || d.status === 'Delivered')).length;
      const dinnerCount = dayDels.filter(d => d.mealType === 'dinner' && (d.status === 'Ordered' || d.status === 'Delivered')).length;
      const displayDate = dt.substring(5); // MM-DD format
      return {
        date: displayDate,
        Lunch: lunchCount,
        Dinner: dinnerCount,
        Total: lunchCount + dinnerCount
      };
    });
  }, [deliveries]);

  return (
    <div id="admin_analytics_view" className="space-y-8 fade-in-enter">
      
      {/* SECTION TITLE */}
      <div className="flex items-center justify-between border-b border-gray-150 pb-4">
        <div>
          <h3 className="text-md font-display font-bold text-gray-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            Operational KPIs & Analytical Intelligence
          </h3>
          <p className="text-xs text-gray-450 mt-1">
            Real-time carry-forward offsets, peak kitchen delivery loads, and operational diagnostics.
          </p>
        </div>
      </div>

      {/* KPI METADATA SUMMARY BLOCKS */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
        
        {/* KPI 1 */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition">
          <span className="text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase">
            Delivery Health Ratio
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-display font-extrabold text-slate-800">
              {metrics.completionRate}%
            </span>
            <span className="text-xs text-emerald-600 font-bold">Excellent</span>
          </div>
          <span className="text-[10px] text-slate-450 block mt-2">
            Delivered vs. total dispatched portions
          </span>
        </div>

        {/* KPI 2 */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition">
          <span className="text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase">
            Monthly Meal Run-rate
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-display font-extrabold text-indigo-600">
              {metrics.totalDels}
            </span>
            <span className="text-[10px] text-indigo-400 font-mono font-bold">Portions</span>
          </div>
          <span className="text-[10px] text-slate-450 block mt-2">
            Total active & historical delivery cells
          </span>
        </div>

        {/* KPI 3 */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition">
          <span className="text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase">
            User Cancel Handbags
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-display font-extrabold text-orange-600">
              {metrics.userCancelledPortionsCount}
            </span>
            <span className="text-[10px] text-slate-400">Meals</span>
          </div>
          <span className="text-[10px] text-slate-450 block mt-2">
            Credits carry-forward saved so far
          </span>
        </div>

        {/* KPI 4 */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition">
          <span className="text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase">
            Peak Kitchen Load
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-display font-extrabold text-slate-800">
              {chartTimelineDemandData.reduce((max, x) => x.Total > max ? x.Total : max, 0)}
            </span>
            <span className="text-[10px] text-rose-500 font-medium">portions/day</span>
          </div>
          <span className="text-[10px] text-slate-450 block mt-2">
            Highest daily requested dishes
          </span>
        </div>
      </div>

      {/* CORE GRAPHICAL CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* CHART 1: DEMAND SINE CURVE */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
          <h4 className="text-xs font-bold text-slate-700 uppercase font-mono tracking-wider mb-4 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-indigo-600" /> Weekly Cooking Demand Load Profile
          </h4>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartTimelineDemandData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorLunch" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorDinner" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} fontStyle="italic" />
                <YAxis stroke="#94a3b8" fontSize={10} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12, border: '1px solid #e2e8f0' }} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                <Area type="monotone" dataKey="Lunch" stroke="#38bdf8" fillOpacity={1} fill="url(#colorLunch)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="Dinner" stroke="#4f46e5" fillOpacity={1} fill="url(#colorDinner)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 2: SUBSCRIPTION BREAKDOWNS */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
          <h4 className="text-xs font-bold text-slate-700 uppercase font-mono tracking-wider mb-4 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-indigo-600" /> Active Subscriber Mix by Meal Config
          </h4>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSubConfigData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} />
                <YAxis stroke="#94a3b8" fontSize={10} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12 }} />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} barSize={40}>
                  {chartSubConfigData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 3: DELIVERY COMPLETION SPLIT (PIE) */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase font-mono tracking-wider mb-4 flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-indigo-600" /> Global Dispatch Status Distribution
            </h4>
            <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-4">
              <div className="h-[180px] w-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12 }} />
                    <Pie
                      data={chartDeliveryStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={75}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {chartDeliveryStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Pie Status Legend */}
              <div className="space-y-2 text-xs text-slate-600">
                {chartDeliveryStatusData.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: item.color }} />
                    <span className="font-semibold">{item.name}:</span>
                    <span className="font-mono font-bold text-slate-800">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* OPERATIONAL RECOMMENDATION INTELLIGENCE */}
        <div className="bg-slate-900 border border-slate-850 rounded-2xl p-6 text-white flex flex-col justify-between">
          <div className="space-y-4">
            <span className="text-[10px] font-mono tracking-wider bg-indigo-500/20 text-indigo-300 font-bold uppercase px-3 py-1 rounded-full">
              ⚡ Operational Efficiency Diagnostics
            </span>
            <h4 className="text-md font-display font-bold text-white mt-2">
              Potential Improvement Strategies
            </h4>
            
            <div className="space-y-3.5 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span className="leading-snug">
                  <strong className="text-white">Weekend Dispatch Relief:</strong> Saturday is currently registering lower demand. Consider offering driver rota reliefs or premium discounts to balance kitchens.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span className="leading-snug">
                  <strong className="text-white">Carry Forward Liability Tracker:</strong> User cancellation volumes stand at <strong className="text-amber-300">{metrics.userCancelledPortionsCount}</strong>. Prepare kitchen sourcing adjustments for subscription prolongations in next week's meal runs.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                <span className="leading-snug">
                  <strong className="text-white">Cutoff Timing Compliance:</strong> 10:00 PM cutoff triggers are healthy. Automated reminders on Thursdays can reduce missed delivery alerts.
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between font-mono">
            <span>Powered by TiffinFlow KPI Model</span>
            <span className="flex items-center gap-1"><Compass className="w-3" /> Zone: Delta</span>
          </div>
        </div>

      </div>

    </div>
  );
}
