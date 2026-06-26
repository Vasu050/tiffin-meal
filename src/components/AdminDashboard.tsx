import React, { useState, useEffect } from 'react';
import { 
  Users, Calendar, Clock, Lock, Sparkles, 
  Building, AlertTriangle, MapPin, Phone, UserPlus, ShieldAlert, 
  Utensils, Check, Trash2, Sliders, Play, RefreshCw, Send, HelpCircle, TrendingUp, Bell
} from 'lucide-react';
import { User, Organization, Subscription, NonServiceDay, Delivery } from '../types';
import AdminAnalytics from './AdminAnalytics';

export default function AdminDashboard() {
  const [users, setUsers] = useState<User[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [nonServiceDays, setNonServiceDays] = useState<NonServiceDay[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [stats, setStats] = useState<any>({
    totalUsers: 0,
    activeSubscriptions: 0,
    todaysDeliveries: { lunch: { ordered: 0 }, dinner: { ordered: 0 } },
    upcomingExpiryCount: 0,
    lowBalanceCount: 0
  });

  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'subscriptions' | 'blocked' | 'orgs' | 'analytics'>('users');
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Creation Form States
  // 1. User
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserAddress, setNewUserAddress] = useState('');
  const [newUserRole, setNewUserRole] = useState<'User' | 'Delivery' | 'Admin'>('User');
  const [newUserOrg, setNewUserOrg] = useState('');

  // 2. Assign Subscription
  const [subUserId, setSubUserId] = useState('');
  const [subStartDate, setSubStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [subMealConfig, setSubMealConfig] = useState<'lunch' | 'dinner' | 'both'>('both');

  // 3. Block Date
  const [blockDate, setBlockDate] = useState('');
  const [blockDesc, setBlockDesc] = useState('');

  // 4. Create Org
  const [orgNameText, setOrgNameText] = useState('');
  const [orgAddressText, setOrgAddressText] = useState('');

  // Editing User state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserAddress, setEditingUserAddress] = useState('');
  const [editingUserPhone, setEditingUserPhone] = useState('');
  const [editingUserOrg, setEditingUserOrg] = useState('');
  const [editingUserCredits, setEditingUserCredits] = useState<number>(0);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const uRes = await fetch('/api/users');
      const uData = await uRes.json();
      setUsers(uData);

      const oRes = await fetch('/api/organizations');
      const oData = await oRes.json();
      setOrganizations(oData);

      const nRes = await fetch('/api/non-service-days');
      const nData = await nRes.json();
      setNonServiceDays(nData);

      const sRes = await fetch('/api/subscriptions');
      const sData = await sRes.json();
      setSubscriptions(sData);

      const statsRes = await fetch('/api/admin/stats');
      const statsData = await statsRes.json();
      setStats(statsData);

      // Raw deliveries fetch to construct Recharts analytical dashboards
      const dRes = await fetch('/api/deliveries');
      const dData = await dRes.json();
      setDeliveries(dData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();

    // Connect to SSE notification stream to receive real-time dispatch and status triggers
    const sse = new EventSource('/api/live-notifications');
    sse.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (
          data.type === 'admin_delivery_completed' || 
          data.type === 'delivery_change' || 
          data.type === 'bulk_delivery'
        ) {
          fetchAdminData();
        }
      } catch (err) {
        console.error("SSE parsing error (Admin Workspace)", err);
      }
    };

    return () => {
      sse.close();
    };
  }, []);

  const showMsg = (text: string, type: 'success' | 'error' = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  // Create user submit
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newUserName,
          email: newUserEmail,
          phone: newUserPhone,
          address: newUserAddress,
          role: newUserRole,
          organizationId: newUserOrg || undefined
        })
      });
      if (res.ok) {
        showMsg("User account successfully created!");
        setNewUserName('');
        setNewUserEmail('');
        setNewUserPhone('');
        setNewUserAddress('');
        setNewUserOrg('');
        await fetchAdminData();
      } else {
        const err = await res.json();
        showMsg(err.error || "Failed to create user.", "error");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Assign plan submit
  const handleAssignSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subUserId) {
      showMsg("Please select a valid user profile.", "error");
      return;
    }
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: subUserId,
          type: 'subscription',
          startDate: subStartDate,
          mealConfig: subMealConfig
        })
      });
      if (res.ok) {
        showMsg("Meal subscription assigned and delivery schedule auto-generated!");
        setSubUserId('');
        await fetchAdminData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Block a date submit
  const handleBlockDate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/non-service-days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: blockDate, description: blockDesc })
      });
      if (res.ok) {
        showMsg("Admin blocked day added! All active subscriptions extended by 1 day.");
        setBlockDate('');
        setBlockDesc('');
        await fetchAdminData();
      } else {
        const err = await res.json();
        showMsg(err.error || "Failed to block date.", "error");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Delete blocked day
  const handleDeleteBlock = async (id: string) => {
    try {
      const res = await fetch(`/api/non-service-days/${id}`, { method: 'DELETE' });
      if (res.ok) {
        showMsg("Date unblocked. Subscriptions recalculated.");
        await fetchAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Create Organization
  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: orgNameText, address: orgAddressText })
      });
      if (res.ok) {
        showMsg("Organization node created successfully!");
        setOrgNameText('');
        setOrgAddressText('');
        await fetchAdminData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Start Editing User inline
  const startEditUser = (user: User) => {
    setEditingUserId(user.id);
    setEditingUserAddress(user.address || '');
    setEditingUserPhone(user.phone || '');
    setEditingUserOrg(user.organizationId || '');
    setEditingUserCredits(user.tiffinCredits || 0);
  };

  const saveEditUser = async (user: User) => {
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: editingUserAddress,
          phone: editingUserPhone,
          organizationId: editingUserOrg || "",
          tiffinCredits: editingUserCredits
        })
      });
      if (res.ok) {
        showMsg("User details and Tiffin credit balance updated successfully!");
        setEditingUserId(null);
        await fetchAdminData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div id="admin_dashboard_root" className="space-y-6">
      {/* Admin Title banner */}
      <div className="bg-gradient-to-r from-indigo-900 to-violet-900 rounded-2xl p-6 md:p-8 text-white relative overflow-hidden card-shadow">
        <div className="relative z-10 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold mb-3">
            <Sliders className="w-3.5 h-3.5 text-yellow-300" /> Platform Operational Control
          </div>
          <h2 className="text-2xl md:text-3xl font-display font-semibold text-white">
            System Administration ⚙️
          </h2>
          <p className="text-indigo-100 text-sm mt-1 leading-relaxed text-balance">
            Manage customers, schedule monthly subscription programs, override delivery rosters, and configure non-serviceable blackout days instantly.
          </p>

          <div className="mt-6">
            <button
              onClick={fetchAdminData}
              className="bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-2 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Synchronize All Nodes
            </button>
          </div>
        </div>
      </div>

      {/* Grid of system-wide indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">Platform Members</span>
          <h4 className="text-2xl font-display font-bold text-slate-800 mt-1">{stats.totalUsers} <span className="text-xs font-normal text-slate-400">users</span></h4>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">Active Plans</span>
          <h4 className="text-2xl font-display font-bold text-indigo-600 mt-1">{stats.activeSubscriptions} <span className="text-xs font-normal text-slate-400">assigned</span></h4>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-indigo-500" /> Nearing Expiration
          </span>
          <h4 className={`text-2xl font-display font-bold mt-1 ${stats.upcomingExpiryCount > 0 ? 'text-indigo-600' : 'text-slate-800'}`}>
            {stats.upcomingExpiryCount} <span className="text-xs font-normal text-slate-400">within 5 days</span>
          </h4>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-5 card-shadow">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" /> Low Stock Level
          </span>
          <h4 className={`text-2xl font-display font-bold mt-1 ${stats.lowBalanceCount > 0 ? 'text-rose-650' : 'text-slate-850'}`}>
            {stats.lowBalanceCount} <span className="text-xs font-normal text-slate-450">under 6 meals</span>
          </h4>
        </div>
      </div>

      {/* Feedback Messages */}
      {message && (
        <div className={`p-4 rounded-xl text-xs font-semibold ${
          message.type === 'success' ? 'bg-indigo-50 text-indigo-805 border border-indigo-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
        }`}>
          {message.text}
        </div>
      )}

      {/* Admin Central Operational Panel Sections */}
      <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden card-shadow">
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-100 bg-slate-50/50 overflow-x-auto">
          {[
            { id: 'users', label: 'User Directory & Enrollment', count: users.length },
            { id: 'subscriptions', label: 'Assign Plan & Programs', count: subscriptions.length },
            { id: 'blocked', label: 'Non-Serviceable Dates 🔒', count: nonServiceDays.length },
            { id: 'orgs', label: 'Organizations Builder', count: organizations.length },
            { id: 'analytics', label: 'Operational Analytics & KPIs 📊', count: deliveries.length ? 4 : 0 }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-4 px-6 text-xs font-semibold border-b-2 hover:bg-slate-150/40 cursor-pointer transition whitespace-nowrap flex items-center gap-2 ${
                activeTab === tab.id 
                  ? 'border-indigo-600 text-indigo-700 bg-white' 
                  : 'border-transparent text-slate-500'
              }`}
            >
              {tab.label}
              <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[9px] text-slate-500">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="p-6">
          {/* USER TAB PANEL */}
          {activeTab === 'users' && (
            <div className="space-y-8">
              {/* Form to insert user */}
              <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-5">
                <h4 className="text-xs font-bold text-slate-800 uppercase font-mono flex items-center gap-1.5 mb-3">
                  <UserPlus className="w-4 h-4 text-indigo-600" /> Create System Profile
                </h4>

                <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Jane Doe"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Email (Registered ID)</label>
                    <input
                      type="type"
                      required
                      placeholder="jane@tiffin.com"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Contact Phone</label>
                    <input
                      type="text"
                      placeholder="+1 (555) 012-3200"
                      value={newUserPhone}
                      onChange={(e) => setNewUserPhone(e.target.value)}
                      className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-505"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Role Type</label>
                    <select
                      value={newUserRole}
                      onChange={(e: any) => setNewUserRole(e.target.value)}
                      className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 text-slate-700 bg-white"
                    >
                      <option value="User">User / Client</option>
                      <option value="Delivery">Delivery Personnel</option>
                      <option value="Admin">Administrator</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Associated Org</label>
                    <select
                      value={newUserOrg}
                      onChange={(e) => setNewUserOrg(e.target.value)}
                      className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 text-slate-700 bg-white"
                    >
                      <option value="">No Organization (Individual)</option>
                      {organizations.map(org => (
                        <option key={org.id} value={org.id}>{org.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-1">
                    {/* Placeholder spacer */}
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-[10px] uppercase font-semibold text-slate-400 mb-1">Registered Physical Address</label>
                    <div className="flex gap-3">
                      <input
                        type="text"
                        placeholder="123 Oak Street, Suite A"
                        value={newUserAddress}
                        onChange={(e) => setNewUserAddress(e.target.value)}
                        className="flex-1 text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                      />
                      <button
                        type="submit"
                        className="bg-indigo-650 text-white font-bold text-xs px-5 py-2 rounded-xl hover:bg-indigo-500 cursor-pointer transition card-shadow font-display whitespace-nowrap"
                      >
                        Enroll User
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              {/* Users Directory */}
              <div>
                <h4 className="text-xs font-bold text-gray-500 uppercase font-mono tracking-wider mb-3">Directory List</h4>
                <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100">
                  {users.map(user => {
                    const isEditing = editingUserId === user.id;

                    return (
                      <div key={user.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50/50 transition">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-gray-800">{user.name}</span>
                            <span className="text-[10px] text-gray-400">({user.email})</span>
                            <span className={`text-[9px] font-mono font-bold px-1.5 rounded uppercase ${
                              user.role === 'Admin' ? 'bg-indigo-50 text-indigo-700' :
                              user.role === 'Delivery' ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'
                            }`}>
                              {user.role}
                            </span>
                          </div>

                          {isEditing ? (
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                              <input
                                placeholder="Edit Address"
                                value={editingUserAddress}
                                onChange={(e) => setEditingUserAddress(e.target.value)}
                                className="text-xs border rounded p-1 outline-none"
                              />
                              <input
                                placeholder="Edit Phone"
                                value={editingUserPhone}
                                onChange={(e) => setEditingUserPhone(e.target.value)}
                                className="text-xs border rounded p-1 outline-none"
                              />
                              <select
                                value={editingUserOrg}
                                onChange={(e) => setEditingUserOrg(e.target.value)}
                                className="text-xs border rounded p-1 outline-none bg-white font-medium text-slate-700"
                              >
                                <option value="">No Org</option>
                                {organizations.map(o => (
                                  <option key={o.id} value={o.id}>{o.name}</option>
                                ))}
                              </select>
                              {user.role === 'User' && (
                                <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded p-1.5 px-3">
                                  <span className="text-[10px] text-slate-500 font-mono font-bold whitespace-nowrap">Credits:</span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={editingUserCredits}
                                    onChange={(e) => setEditingUserCredits(Number(e.target.value))}
                                    className="w-full text-xs font-mono font-bold text-indigo-600 bg-transparent outline-none"
                                  />
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-x-6 gap-y-1 text-xs text-gray-500">
                              <span className="truncate">📍 {user.address || 'Address unassigned'}</span>
                              <span>📞 {user.phone || 'Phone unassigned'}</span>
                              <span className="truncate text-gray-400">
                                🏢 {user.organizationId ? organizations.find(o => o.id === user.organizationId)?.name : 'Individual User'}
                              </span>
                              {user.role === 'User' && (
                                <span className="font-bold text-emerald-600 font-mono flex items-center gap-1">
                                  🍲 Credits: {user.tiffinCredits ?? 0}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 self-end md:self-auto">
                          {isEditing ? (
                            <>
                              <button
                                onClick={() => saveEditUser(user)}
                                className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingUserId(null)}
                                className="text-[11px] font-bold text-gray-400 hover:underline cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => startEditUser(user)}
                              className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                            >
                              Edit Details
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* SUBSCRIPTION TAB PANEL */}
          {activeTab === 'subscriptions' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Form to assign plan */}
              <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-5 h-fit">
                <h4 className="text-xs font-bold text-slate-800 uppercase font-mono flex items-center gap-1.5 mb-3">
                  <Sliders className="w-4 h-4 text-indigo-600" /> Allocate Delivery Contract
                </h4>

                <form onSubmit={handleAssignSub} className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Target Account</label>
                    <select
                      required
                      value={subUserId}
                      onChange={(e) => setSubUserId(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-205 outline-none focus:border-indigo-500 bg-white text-slate-800"
                    >
                      <option value="">-- Choose client account --</option>
                      {users.filter(u => u.role === 'User').map(client => (
                        <option key={client.id} value={client.id}>{client.name} ({client.email})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Commencing Date</label>
                    <input
                      type="date"
                      required
                      value={subStartDate}
                      onChange={(e) => setSubStartDate(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-205 outline-none focus:border-indigo-500 text-slate-800 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Meal Configuration</label>
                    <select
                      value={subMealConfig}
                      onChange={(e: any) => setSubMealConfig(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-205 outline-none focus:border-indigo-500 text-slate-800 bg-white"
                    >
                      <option value="both">Both Lunch & Dinner (2 meals/day)</option>
                      <option value="lunch">Lunch Portion Only (1 meal/day)</option>
                      <option value="dinner">Dinner Portion Only (1 meal/day)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-indigo-600 text-white font-bold text-xs py-3 rounded-xl hover:bg-indigo-500 cursor-pointer transition card-shadow font-display text-center"
                  >
                    Generate Delivery Sheets
                  </button>
                </form>
              </div>

              {/* Subscriptions roster list */}
              <div className="lg:col-span-2 space-y-3">
                <h4 className="text-xs font-bold text-gray-500 uppercase font-mono tracking-wider">Assigned Roster Program</h4>
                <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100 bg-white">
                  {subscriptions.length > 0 ? (
                    subscriptions.map(sub => {
                      const userObj = users.find(u => u.id === sub.userId);

                      return (
                        <div key={sub.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                          <div>
                            <div className="font-semibold text-gray-800">{userObj ? userObj.name : 'Unknown Client'}</div>
                            <div className="text-gray-450 text-[11px] mt-0.5 font-mono">
                              Sub range: {sub.startDate} ~ <span className="text-emerald-600 font-bold">{sub.endDate}</span>
                            </div>
                            <div className="text-[11px] text-gray-400 mt-1">
                              Duration extended by <span className="text-indigo-600 font-semibold">{sub.extendedDays} days</span>
                            </div>
                          </div>

                          <div className="flex gap-4 text-right">
                            <div className="flex flex-col">
                              <span className="text-[10px] text-gray-400 uppercase font-mono">My Configuration</span>
                              <span className="font-medium text-gray-700 capitalize">{sub.mealConfig}</span>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] text-gray-400 uppercase font-mono">Portions Served</span>
                              <span className="font-medium text-gray-800 font-mono">{sub.consumedMeals} / {sub.totalMeals}</span>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] text-gray-400 uppercase font-mono">Status</span>
                              <span className="text-emerald-600 font-bold">Active</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-16 text-gray-400 italic">
                      No active monthly programs assigned yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* NON SERVICE DAYS TAB PANEL */}
          {activeTab === 'blocked' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Form to block date */}
              <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-5 h-fit">
                <h4 className="text-xs font-bold text-slate-800 uppercase font-mono flex items-center gap-1.5 mb-3">
                  <Lock className="w-4 h-4 text-indigo-600" /> Terminate Delivery Date
                </h4>

                <form onSubmit={handleBlockDate} className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1 font-mono">Commencing Block Date</label>
                    <input
                      type="date"
                      required
                      value={blockDate}
                      onChange={(e) => setBlockDate(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-505 text-slate-800 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1 font-mono">Block Reason / Announcement</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Memorial Day Holiday"
                      value={blockDesc}
                      onChange={(e) => setBlockDesc(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 text-slate-800 bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-indigo-600 text-white font-bold text-xs py-3 rounded-xl hover:bg-indigo-500 cursor-pointer transition card-shadow font-display text-center"
                  >
                    Lock Date & Recalculate Plans
                  </button>
                </form>
              </div>

              {/* Blocked days list */}
              <div className="lg:col-span-2 space-y-3">
                <h4 className="text-xs font-bold text-slate-500 uppercase font-mono tracking-wider">Active Blackout Dates</h4>
                <p className="text-xs text-slate-450 leading-relaxed">
                  Marking any date as non-serviceable automatically extends all active subscriptions by 1 day. Meal tokens are preserved!
                </p>

                <div className="border border-slate-100 rounded-xl overflow-hidden divide-y divide-slate-100 bg-white">
                  {nonServiceDays.length > 0 ? (
                    nonServiceDays.map(ns => (
                       <div key={ns.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <span className="font-mono font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200/50 mr-2">
                            {ns.date}
                          </span>
                          <span className="font-medium text-slate-705">{ns.description}</span>
                        </div>

                        <button
                          onClick={() => handleDeleteBlock(ns.id)}
                          className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded cursor-pointer transition"
                          title="Remove Block and contracts shift back"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-gray-400 italic">
                      No administrative non-service blockages found.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ORGANIZATIONS BUILDER PANEL */}
          {activeTab === 'orgs' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Form to create organization */}
              <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-5 h-fit">
                <h4 className="text-xs font-bold text-slate-800 uppercase font-mono flex items-center gap-1.5 mb-3">
                  <Building className="w-4 h-4 text-indigo-600" /> Create Corporate Node
                </h4>

                <form onSubmit={handleCreateOrg} className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 font-mono font-bold">Business Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. General Motors Corp"
                      value={orgNameText}
                      onChange={(e) => setOrgNameText(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 text-slate-800 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 font-mono font-bold">HQ Street Delivery Address</label>
                    <input
                      type="text"
                      placeholder="e.g. 100 Technology Dr, Detroit"
                      value={orgAddressText}
                      onChange={(e) => setOrgAddressText(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 text-slate-800 bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-indigo-600 text-white font-bold text-xs py-3 rounded-xl hover:bg-indigo-505 cursor-pointer transition card-shadow font-display text-center"
                  >
                    Build Node Office
                  </button>
                </form>
              </div>

              {/* Organizations list */}
              <div className="lg:col-span-2 space-y-3">
                <h4 className="text-xs font-bold text-gray-500 uppercase font-mono tracking-wider">Registered Corporate Nodes</h4>
                <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100 bg-white">
                  {organizations.map(org => {
                    const orgUserCount = users.filter(u => u.organizationId === org.id).length;

                    return (
                      <div key={org.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <div className="font-semibold text-gray-800">{org.name}</div>
                          <div className="text-[11px] text-gray-500 mt-0.5">📍 {org.address}</div>
                        </div>

                        <div>
                          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono font-bold">
                            {orgUserCount} users bound
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* OPERATIONAL ANALYTICS PANEL */}
          {activeTab === 'analytics' && (
            <AdminAnalytics
              users={users}
              subscriptions={subscriptions}
              deliveries={deliveries}
            />
          )}
        </div>
      </div>
    </div>
  );
}
