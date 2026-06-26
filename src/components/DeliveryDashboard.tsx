import React, { useState, useEffect } from 'react';
import { 
  Truck, CheckCircle, Search, Filter, ShieldCheck, Mail, MapPin, 
  Phone, Briefcase, ChevronRight, Activity, Users, Box, RefreshCw 
} from 'lucide-react';
import { User, Delivery, Organization } from '../types';

interface DeliveryDashboardProps {
  currentUser: User;
}

export default function DeliveryDashboard({ currentUser }: DeliveryDashboardProps) {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Filters state
  const [selectedDate, setSelectedDate] = useState<string>("2026-05-20"); // Defaults to metadata current day!
  const [selectedOrg, setSelectedOrg] = useState<string>(""); 
  const [selectedStatus, setSelectedStatus] = useState<string>("Ordered"); // Default active work queue
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const fetchRoster = async () => {
    setLoading(true);
    try {
      // Fetch deliveries
      let delUrl = `/api/deliveries?date=${selectedDate}`;
      if (selectedOrg) delUrl += `&organizationId=${selectedOrg}`;
      if (selectedStatus && selectedStatus !== 'All') delUrl += `&status=${selectedStatus}`;

      const res = await fetch(delUrl);
      const data = await res.json();
      setDeliveries(data);

      // Fetch organizations list for options
      const orgRes = await fetch('/api/organizations');
      const orgData = await orgRes.json();
      setOrganizations(orgData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoster();
  }, [selectedDate, selectedOrg, selectedStatus]);

  // Update status of single delivery
  const handleUpdateStatus = async (deliveryId: string, status: 'Delivered' | 'Cancelled' | 'Ordered') => {
    setLoading(true);
    try {
      const res = await fetch(`/api/deliveries/${deliveryId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, operatorId: currentUser.id })
      });
      if (res.ok) {
        setStatusFeedback(`Delivery successfully marked as ${status}!`);
        setTimeout(() => setStatusFeedback(null), 3000);
        await fetchRoster();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Perform bulk delivery for whole organization
  const handleBulkDeliver = async (orgId: string, mealType: 'lunch' | 'dinner') => {
    if (!orgId) return;
    setLoading(true);
    try {
      const res = await fetch('/api/deliveries/bulk-org', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId: orgId,
          date: selectedDate,
          mealType,
          operatorId: currentUser.id
        })
      });
      if (res.ok) {
        const out = await res.json();
        setStatusFeedback(`Successfully dropped portions! Bulk delivered ${out.modifiedCount} meals for organization.`);
        setTimeout(() => setStatusFeedback(null), 4000);
        await fetchRoster();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="delivery_dashboard_root" className="space-y-6">
      {/* Rider Header */}
      <div className="bg-gradient-to-r from-indigo-900 to-slate-900 rounded-2xl p-6 md:p-8 text-white relative overflow-hidden card-shadow">
        <div className="relative z-10 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold mb-3">
            <Truck className="w-3.5 h-3.5 text-indigo-400" /> Active Courier Dashboard
          </div>
          <h2 className="text-2xl md:text-3xl font-display font-semibold text-white">
            Sam Speed Delivery 🛵
          </h2>
          <p className="text-slate-300 text-sm mt-1 leading-relaxed">
            Manage route drop-offs for your registered organizations or individual households. Update meal status instantly.
          </p>
        </div>

        {/* Dynamic small status widget inside header overlay */}
        <div className="absolute right-8 bottom-8 hidden md:block text-right">
          <span className="text-[10px] text-slate-450 uppercase tracking-widest font-mono">My Dispatch Code</span>
          <div className="text-xl font-mono text-indigo-400 font-bold tracking-wider">ROUTER-DELTA</div>
        </div>
      </div>

      {/* Roster query options */}
      <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-4">
          <h3 className="text-sm font-semibold text-slate-850 flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" /> Dispensing Sheets
          </h3>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchRoster}
              className="p-1 px-3 text-xs bg-slate-150/40 font-bold rounded-lg text-slate-705 hover:bg-slate-205 cursor-pointer flex items-center gap-1 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reload
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1 font-mono">Roster Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-550 text-slate-750 bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1 font-mono">Filter by Organization</label>
            <select
              value={selectedOrg}
              onChange={(e) => setSelectedOrg(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-550 text-slate-750 bg-white"
            >
              <option value="">All Organizations / Individuals</option>
              {organizations.map(org => (
                <option key={org.id} value={org.id}>{org.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1 font-mono">Job Status</label>
            <div className="grid grid-cols-4 gap-1">
              {['All', 'Ordered', 'Delivered', 'Cancelled'].map((stat) => (
                <button
                  key={stat}
                  onClick={() => setSelectedStatus(stat)}
                  className={`py-2 text-[10px] font-bold rounded-lg cursor-pointer text-center transition ${
                    selectedStatus === stat 
                      ? 'bg-slate-850 text-white' 
                      : 'border border-slate-150 text-slate-500 hover:bg-slate-100/50'
                  }`}
                >
                  {stat === 'Ordered' ? 'Pending' : stat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end justify-end">
            <div className="text-right text-xs">
              <span className="text-slate-400 block font-mono">Count in sheet:</span>
              <span className="font-bold text-slate-805 text-sm font-display">{deliveries.length} portions listed</span>
            </div>
          </div>
        </div>
      </div>

      {/* Roster Alerts and feedback messages */}
      {statusFeedback && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-xs font-semibold text-indigo-805 ease-in-out">
          ✅ {statusFeedback}
        </div>
      )}

      {/* Organization Bulk drop panel */}
      {selectedOrg && (
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 shadow-inner">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5 font-display">
                <Users className="w-4 h-4 text-indigo-500" />
                Bulk Organization Dispatch: {organizations.find(o => o.id === selectedOrg)?.name}
              </h4>
              <p className="text-xs text-gray-500 mt-1 max-w-lg">
                Mark all "Ordered" status tiffins for this organization as DELIVERED at once. Cancelled slots remain unaffected.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => handleBulkDeliver(selectedOrg, 'lunch')}
                className="bg-indigo-600 text-white hover:bg-indigo-700 font-bold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer"
              >
                Deliver LUNCH Bulk
              </button>
              <button
                onClick={() => handleBulkDeliver(selectedOrg, 'dinner')}
                className="bg-purple-600 text-white hover:bg-purple-700 font-bold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer"
              >
                Deliver DINNER Bulk
              </button>
            </div>
          </div>
        </div>
      )}

      {/* deliveries task list */}
      <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden card-shadow">
        <div className="p-5 border-b border-slate-50 bg-slate-50/55">
          <h3 className="text-sm font-semibold text-slate-805">Dispatch Tasks</h3>
        </div>

        <div className="divide-y divide-gray-100">
          {deliveries.length > 0 ? (
            deliveries.map((del) => {
              const isPending = del.status === "Ordered";
              const isDelivered = del.status === "Delivered";
              const isCancelled = del.status === "Cancelled";

              let statusColor = "bg-gray-105 text-gray-600";
              if (isDelivered) statusColor = "bg-emerald-50 text-emerald-700 border-emerald-100";
              if (isCancelled) statusColor = "bg-rose-50 text-rose-600 border-rose-100";
              if (isPending) statusColor = "bg-sky-50 text-sky-700 border-sky-100 animate-pulse";

              return (
                <div key={del.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50/45 transition">
                  {/* Left Column info */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-gray-800">{del.userName}</span>
                      {del.organizationId && (
                        <span className="text-[10px] bg-slate-100 text-slate-700 rounded px-1.5 py-0.5 font-medium">
                          🏢 {orgName(del.organizationId)}
                        </span>
                      )}
                      <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded uppercase ${statusColor}`}>
                        {del.status === 'Ordered' ? 'PENDING' : del.status}
                      </span>
                      <span className="text-[10px] font-mono bg-amber-50 text-amber-700 px-1.5 rounded uppercase font-bold">
                        {del.mealType}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-gray-500">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-gray-400" />
                        <span>{del.userAddress}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        <span>{del.userPhone}</span>
                      </div>
                    </div>
                  </div>

                  {/* Operational Column */}
                  <div className="flex items-center gap-2 self-end md:self-auto">
                    {isPending ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleUpdateStatus(del.id, 'Delivered')}
                          className="bg-emerald-600 text-white hover:bg-emerald-500 font-bold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer shadow-sm flex items-center gap-1"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          Mark Delivered
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(del.id, 'Cancelled')}
                          className="border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-xs px-3 py-2 rounded-xl transition cursor-pointer"
                        >
                          Cancel Slot
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleUpdateStatus(del.id, 'Ordered')}
                        className="text-xs text-gray-400 hover:text-gray-650 cursor-pointer text-slate-500 hover:underline"
                        title="Revert back to Pending Ordered status"
                      >
                        Reset Status
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-16 text-gray-450 italic text-xs">
              No matching deliveries in routing list. Check the Date or Status filter options above.
            </div>
          )}
        </div>
      </div>
    </div>
  );

  function orgName(id: string) {
    return organizations.find(o => o.id === id)?.name || "Corporate Org";
  }
}
