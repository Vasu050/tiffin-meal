import React, { useState } from 'react';
import { Clock, Check, Ban, Lock, Utensils, ToggleLeft, ToggleRight, Minus, Plus, ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { Subscription, Delivery, NonServiceDay } from '../types';

interface DailyRosterPlannerProps {
  subscription: Subscription | null;
  deliveries: Delivery[];
  onToggleCancel: (deliveryId: string, currentStatus: string) => void;
  blockedDays: NonServiceDay[];
}

export default function DailyRosterPlanner({
  subscription,
  deliveries,
  onToggleCancel,
  blockedDays
}: DailyRosterPlannerProps) {
  // Focus date defaults to 2026-05-20 (aligned with metadata & mockups)
  const [selectedDateStr, setSelectedDateStr] = useState<string>("2026-05-20");

  // Starting date offset relative to pivot "2026-05-20"
  // Default is -2 (starts from Monday May 18, 2026) to match original layout
  const [startDateOffset, setStartDateOffset] = useState<number>(-2);

  // Dynamic number of days in the sliding horizontal viewport (e.g. 10 days for a broad, scrollable vision)
  const visibleDaysCount = 10;

  // Generate timeline days dynamically based on offset
  const weekDays = [];
  const basePivot = new Date("2026-05-20");
  for (let i = 0; i < visibleDaysCount; i++) {
    const d = new Date(basePivot);
    d.setDate(basePivot.getDate() + startDateOffset + i);
    
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    weekDays.push({
      name: dayNames[d.getDay()],
      dateNum: d.getDate(),
      dateStr,
      fullDate: d
    });
  }

  // Helper to read state of any date
  const getDateStatusHelper = (dateStr: string) => {
    const isSun = new Date(dateStr).getDay() === 0;
    const adminBlock = blockedDays.find(b => b.date === dateStr);
    const dayDeliveries = deliveries.filter(d => d.date === dateStr);
    const isSubscribed = subscription && dateStr >= subscription.startDate && dateStr <= subscription.endDate;

    const allCancelled = dayDeliveries.length > 0 && dayDeliveries.every(d => d.status === 'Cancelled');
    const anyDelivered = dayDeliveries.some(d => d.status === 'Delivered');

    return {
      isSun,
      adminBlock,
      dayDeliveries,
      isSubscribed,
      allCancelled,
      anyDelivered
    };
  };

  const focusData = getDateStatusHelper(selectedDateStr);

  // Handle mass pause/resume of a day
  const handleToggleAllForDate = () => {
    focusData.dayDeliveries.forEach(del => {
      onToggleCancel(del.id, del.status);
    });
  };

  return (
    <div id="roster_planner_root" className="bg-white rounded-2xl border border-slate-100 p-6 card-shadow space-y-6">
      
      {/* CUTOFF NOTIFICATION BANNER */}
      <div id="cutoff_warning_banner" className="bg-amber-50 border border-amber-200/60 rounded-xl p-3.5 flex items-center gap-3">
        <Clock className="w-4 h-4 text-amber-600 animate-pulse shrink-0" />
        <span className="text-xs font-semibold text-amber-900 leading-none">
          Manage order by <strong className="font-bold underline">10:00 PM today</strong> to reflect changes in tomorrow's hot meal delivery sequence.
        </span>
      </div>

      {/* HORIZONTAL WEEKLY SCROLLBAR */}
      <div id="horizontal_week_list" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-indigo-605 text-indigo-600" />
            <h4 className="text-xs font-bold text-slate-500 uppercase font-mono tracking-wider">
              Scrollable Delivery Timeline Planner
            </h4>
          </div>
          
          {/* Navigation Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStartDateOffset(prev => prev - 7)}
              className="p-1 rounded bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer transition focus:outline-none"
              title="Previous 7 Days"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            
            <button
              type="button"
              onClick={() => setStartDateOffset(-2)}
              className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-indigo-50 border border-indigo-200 text-indigo-750 hover:bg-indigo-100 cursor-pointer transition focus:outline-none"
              title="Reset to Active Week (Today)"
            >
              Today
            </button>
            
            <button
              type="button"
              onClick={() => setStartDateOffset(prev => prev + 7)}
              className="p-1 rounded bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer transition focus:outline-none"
              title="Next 7 Days"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Date cards in horizontally-scrolling track for superb mobile/desktop scrolling experience */}
        <div className="relative">
          <div className="flex overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent gap-2 select-none -mx-1 px-1">
            {weekDays.map((day) => {
              const isSelected = selectedDateStr === day.dateStr;
              const status = getDateStatusHelper(day.dateStr);

              // Determine display visual badge for calendar day
              let iconElement = <Check className="w-3.5 h-3.5 text-indigo-600" />;
              if (status.isSun) {
                iconElement = <Ban className="w-3.5 h-3.5 text-slate-400" />;
              } else if (status.adminBlock) {
                iconElement = <Lock className="w-3.5 h-3.5 text-amber-500" />;
              } else if (status.allCancelled) {
                iconElement = <Minus className="w-3.5 h-3.5 text-rose-500" />;
              } else if (status.dayDeliveries.length === 0) {
                iconElement = <Clock className="w-3.5 h-3.5 text-slate-300" />;
              } else if (status.anyDelivered) {
                iconElement = <Check className="w-3.5 h-3.5 text-emerald-600 font-extrabold" />;
              }

              return (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={() => setSelectedDateStr(day.dateStr)}
                  className={`py-3 px-3.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition cursor-pointer select-none shrink-0 min-w-[78px] ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold shadow-sm'
                      : 'border-slate-100 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="text-[9px] uppercase font-mono tracking-tight text-slate-400">
                    {day.name}
                  </span>
                  <span className="text-base font-display font-black leading-none">
                    {day.dateNum}
                  </span>
                  <span className="text-[8px] text-slate-400 font-bold mt-0.5 uppercase tracking-wide">
                    {day.fullDate.toLocaleDateString([], { month: 'short' })}
                  </span>
                  <div className={`p-0.5 mt-1 rounded-full ${isSelected ? 'bg-white' : 'bg-slate-50'}`}>
                    {iconElement}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* SELECTION SATELLITE ACTION PANEL */}
      <div id="planner_satellite_panel" className="border-t border-slate-100 pt-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-display font-bold text-slate-805">
              Sequence Details: {new Date(selectedDateStr).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
            </h4>
            <p className="text-[11px] text-slate-450 mt-0.5">
              Configure active orders, portions or pause individual meals for this specific date.
            </p>
          </div>

          {focusData.isSubscribed && focusData.dayDeliveries.length > 0 && !focusData.isSun && !focusData.adminBlock && (
            <button
              onClick={handleToggleAllForDate}
              className={`text-[10px] uppercase tracking-wider font-extrabold px-3.5 py-2 rounded-xl transition cursor-pointer ${
                focusData.allCancelled
                  ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100/85'
                  : 'bg-rose-50/80 text-rose-700 hover:bg-rose-100/80'
              }`}
            >
              {focusData.allCancelled ? "Resume All Meals" : "Pause All Meals on Date"}
            </button>
          )}
        </div>

        {/* Deliverable portion items */}
        <div className="space-y-3">
          {focusData.isSubscribed ? (
            focusData.isSun ? (
              <div className="bg-slate-50/50 border border-slate-200/40 rounded-xl p-5 text-center text-xs text-slate-500 italic">
                Sundays are non-deliverable rest days. No meal tokens are deducted from your active balance!
              </div>
            ) : focusData.adminBlock ? (
              <div className="bg-amber-50/50 border border-amber-200/40 rounded-xl p-5 text-center text-xs text-amber-900 font-semibold flex items-center justify-center gap-2">
                <Lock className="w-4 h-4 text-amber-600" />
                This is a designated company-wide holiday ({focusData.adminBlock.description}). Deliveries are suspended and your plan is fully extended!
              </div>
            ) : focusData.dayDeliveries.length > 0 ? (
              focusData.dayDeliveries.map((del) => {
                const isActive = del.status !== 'Cancelled';
                
                return (
                  <div
                    key={del.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isActive 
                        ? 'bg-slate-50/70 border-slate-100' 
                        : 'bg-rose-50/10 border-rose-100/30 opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${isActive ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-450'}`}>
                        <Utensils className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-800 capitalize flex items-center gap-1.5">
                          <span>Hot Tiffin {del.mealType} Portion</span>
                          {del.status === 'Delivered' && (
                            <span className="bg-emerald-100 text-emerald-800 font-mono text-[9px] px-1 rounded">Delivered</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Fresh premium handcooked foods. Carry-forward compensation eligible.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 justify-between sm:justify-end">
                      {/* Portion quantity controller (Mock slider style) */}
                      <div className="flex items-center gap-2.5 border border-slate-200/60 p-1.5 rounded-lg bg-white shadow-sm">
                        <button
                          disabled={!isActive || del.status === 'Delivered'}
                          onClick={() => onToggleCancel(del.id, del.status)}
                          className="w-5 h-5 rounded hover:bg-slate-100 text-xs text-slate-500 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-mono font-bold px-1 text-slate-800">
                          {isActive ? "1 portion" : "0 paused"}
                        </span>
                        <button
                          disabled={isActive || del.status === 'Delivered'}
                          onClick={() => onToggleCancel(del.id, del.status)}
                          className="w-5 h-5 rounded hover:bg-slate-100 text-xs text-slate-500 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Active switch */}
                      <button
                        onClick={() => {
                          if (del.status !== 'Delivered') {
                            onToggleCancel(del.id, del.status);
                          }
                        }}
                        className="cursor-pointer transition hover:scale-105"
                        disabled={del.status === 'Delivered'}
                        title={del.status === 'Delivered' ? "Completed deliveries cannot be modified" : "Toggle Pause status"}
                      >
                        {isActive ? (
                          <ToggleRight className="w-8 h-8 text-indigo-600" />
                        ) : (
                          <ToggleLeft className="w-8 h-8 text-slate-350" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="bg-slate-50/50 border border-slate-200/40 rounded-xl p-5 text-center text-xs text-slate-500 italic">
                Preparing schedule rosters...
              </div>
            )
          ) : (
            <div className="bg-[#FAF9F6] border border-orange-100/50 rounded-xl p-6 text-center">
              <p className="text-xs text-amber-800 font-medium">
                This date falls outside your registered subscription range 📅
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                To order or adjust deliveries for this day, configure and buy an Active Meal Program starting on the left sidebar.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
