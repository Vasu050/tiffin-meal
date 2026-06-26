import React, { useState, useEffect } from 'react';
import { 
  Shield, Truck, UserCheck, BookOpen, Compass, Settings, Sparkles, Server, Check 
} from 'lucide-react';
import { User } from './types';
import UserDashboard from './components/UserDashboard';
import DeliveryDashboard from './components/DeliveryDashboard';
import AdminDashboard from './components/AdminDashboard';
import ApiDocsExplorer from './components/ApiDocsExplorer';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [activePersonaEmail, setActivePersonaEmail] = useState<string>("animeloveranimelover72@gmail.com"); // defaults to reviewer's email
  const [activeSystemTab, setActiveSystemTab] = useState<'app' | 'api-docs'>('app');
  const [dbResetting, setDbResetting] = useState<boolean>(false);

  // Sync users list from server
  const syncUsers = async () => {
    try {
      const res = await fetch('/api/users');
      if (res.ok) {
        const data = await res.json();
        setAllUsers(data);
        
        // Find persona corresponding to selected email
        const matched = data.find((u: User) => u.email.toLowerCase() === activePersonaEmail.toLowerCase());
        if (matched) {
          setCurrentUser(matched);
        } else if (data.length > 0) {
          // Fallback to first user
          setCurrentUser(data[0]);
          setActivePersonaEmail(data[0].email);
        }
      }
    } catch (e) {
      console.error("Failed to load user roster on main shell.", e);
    }
  };

  useEffect(() => {
    syncUsers();
  }, [activePersonaEmail]);

  // Command database reset to default seed status
  const handleResetDatabase = async () => {
    if (!confirm("Are you sure you want to reset the database store to clean seed stats? This will restore our demo holidays & profiles.")) return;
    setDbResetting(true);
    try {
      const res = await fetch('/api/db/reset');
      if (res.ok) {
        alert("Database re-seeded successfully!");
        setActivePersonaEmail("animeloveranimelover72@gmail.com");
        await syncUsers();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDbResetting(false);
    }
  };

  return (
    <div id="application_root" className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between font-sans">
      
      {/* PROFESSIONAL MULTI-ROLE ACCESSIBLE HEADER */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-50 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Brand Logo design */}
          <div className="flex items-center gap-2.5">
            <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-sm shadow-indigo-600/30">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-display font-bold text-gray-900 tracking-tight flex items-center gap-1.5 leading-none">
                TiffinFlow
              </h1>
              <span className="text-[10px] font-mono font-medium text-slate-400 mt-0.5 block tracking-wider">
                CALENDAR-DRIVEN ENGINE
              </span>
            </div>
          </div>

          {/* Persona quick switch buttons (Awesome visual RBAC developer tool) */}
          <div className="flex items-center gap-4">
            <div className="bg-gray-100 border border-gray-200/50 p-1 rounded-xl hidden xl:flex items-center gap-1">
              <span className="text-[9px] font-mono uppercase font-bold text-gray-400 px-2 select-none">
                Active Client Persona:
              </span>
              
              {allUsers.map((u) => {
                const isActive = currentUser?.email.toLowerCase() === u.email.toLowerCase();
                let icon = <UserCheck className="w-3.5 h-3.5" />;
                if (u.role === 'Admin') icon = <Shield className="w-3.5 h-3.5 text-amber-500" />;
                if (u.role === 'Delivery') icon = <Truck className="w-3.5 h-3.5 text-slate-500" />;

                return (
                  <button
                    key={u.id}
                    onClick={() => setActivePersonaEmail(u.email)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                      isActive 
                        ? 'bg-white text-gray-950 font-bold shadow-sm border border-gray-205'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    {icon}
                    <span>{u.name.split(' ')[0]}</span>
                    <span className="text-[9px] bg-gray-200 font-mono text-gray-400 px-1 rounded-md capitalize">{u.role.substring(0,3)}</span>
                  </button>
                );
              })}
            </div>

            {/* Mobile Fallback: Small selector for persona dropdown */}
            <div className="xl:hidden flex items-center">
              <select
                value={activePersonaEmail}
                onChange={(e) => setActivePersonaEmail(e.target.value)}
                className="text-xs bg-gray-55 border rounded-xl p-1.5 px-3 font-semibold text-gray-700 cursor-pointer outline-none"
              >
                {allUsers.map(u => (
                  <option key={u.id} value={u.email}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>

            {/* Quick API Swagger switch */}
            <div className="flex items-center gap-2 border-l border-gray-150 pl-4">
              <button
                onClick={() => setActiveSystemTab(activeSystemTab === 'app' ? 'api-docs' : 'app')}
                className={`p-2 rounded-xl border cursor-pointer transition ${
                  activeSystemTab === 'api-docs'
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
                title="Toggle Swagger REST API Docs Playground"
              >
                <BookOpen className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>
      </header>

      {/* DETAILED ACTIVE ROLE ANNOUNCER */}
      {currentUser && activeSystemTab === 'app' && (
        <div className="bg-indigo-500/5 border-b border-indigo-500/10 text-xs py-2 px-4 shadow-sm [animation-delay:0.1s]">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1">
            <span className="text-indigo-800 font-medium text-center sm:text-left">
              🔒 Logged in as: <strong className="font-semibold text-indigo-950">{currentUser.name}</strong> ({currentUser.email}) with role <strong className="font-semibold text-indigo-950 uppercase">{currentUser.role}</strong>
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400">Testing different roles? Use the Persona tabs in the top header.</span>
              <button
                onClick={handleResetDatabase}
                disabled={dbResetting}
                className="text-[10px] border border-slate-205 bg-white hover:bg-slate-50 font-bold px-2 py-0.5 rounded text-slate-600 cursor-pointer disabled:opacity-50 transition"
              >
                Reset Database Store
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN VIEWPORT BODY CONTAINER */}
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
        {currentUser ? (
          activeSystemTab === 'api-docs' ? (
            <div className="fade-in-enter">
              <ApiDocsExplorer />
            </div>
          ) : (
            <div className="fade-in-enter">
              {currentUser.role === 'User' && (
                <UserDashboard currentUser={currentUser} onRefreshUser={syncUsers} />
              )}
              {currentUser.role === 'Delivery' && (
                <DeliveryDashboard currentUser={currentUser} />
              )}
              {currentUser.role === 'Admin' && (
                <AdminDashboard />
              )}
            </div>
          )
        ) : (
          <div className="text-center py-24">
            <Server className="w-10 h-10 text-gray-300 animate-bounce mx-auto" />
            <h3 className="text-md font-semibold text-gray-700 mt-4">Connecting to full-stack tiffin services...</h3>
            <p className="text-xs text-gray-450 mt-1">If this persists, click 'Reset Database Store' or verify your dev server is active.</p>
          </div>
        )}
      </main>

      {/* PLATFORM LEGAL FOOTER */}
      <footer className="bg-white border-t border-gray-100 py-6 text-xs text-gray-400 mt-12 shadow-[0_-1px_2px_rgba(0,0,0,0.01)]ed">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-700">Tiffin Flow Inc</span>
            <span className="text-gray-300">|</span>
            <span>Premium Meals Logistics & Carry Forward calculations</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-mono text-[10px]">Server Node: Live Port 3000</span>
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block animate-pulse" />
              <span className="text-[10px] text-indigo-650 font-bold tracking-wider uppercase">Online Container</span>
            </div>
          </div>
        </div>
      </footer>

    </div>
  );
}
