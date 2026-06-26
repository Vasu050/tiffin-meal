import React, { useState } from 'react';
import { ShieldCheck, Calendar, Inbox, CheckCircle, HelpCircle, Utensils, Award } from 'lucide-react';
import { Subscription, Delivery, User } from '../types';

interface AccountSummaryledgerProps {
  subscription: Subscription | null;
  deliveries: Delivery[];
  currentUser: User;
}

export default function AccountSummaryledger({
  subscription,
  deliveries,
  currentUser
}: AccountSummaryledgerProps) {
  const [timeframe, setTimeframe] = useState<string>("all");

  // Compile credit deduction history dynamically from the user's actual deliveries!
  const ledgerItems: any[] = [];

  // Sort deliveries by date descending
  const sortedDeliveries = [...deliveries].sort((a, b) => b.date.localeCompare(a.date));

  sortedDeliveries.forEach(del => {
    if (del.status === 'Delivered') {
      ledgerItems.push({
        id: `del_led_${del.id}`,
        date: del.date,
        type: 'deduction',
        title: `Meal Hand-delivered (-1 Credit)`,
        detail: `Type: ${del.mealType.toUpperCase()} Portion`,
        amountText: '-1 Credit',
        colorClass: "text-rose-600 bg-rose-50 border-rose-100"
      });
    } else if (del.status === 'Ordered') {
      ledgerItems.push({
        id: `ord_led_${del.id}`,
        date: del.date,
        type: 'earmark',
        title: `Upcoming Meal (Earmarked)`,
        detail: `Awaiting delivery: ${del.mealType.toUpperCase()} Portion`,
        amountText: '1 Credit Pending',
        colorClass: "text-sky-600 bg-sky-50 border-sky-100"
      });
    } else if (del.status === 'Cancelled') {
      ledgerItems.push({
        id: `can_led_${del.id}`,
        date: del.date,
        type: 'restored',
        title: `Meal Cancelled (Credit Saved)`,
        detail: `Carry Forward: ${del.mealType.toUpperCase()} Portion reverted`,
        amountText: '±0 Credits Saved',
        colorClass: "text-emerald-600 bg-emerald-50 border-emerald-100"
      });
    }
  });

  // Filter timeframe if needed
  const filteredLedger = timeframe === "all" ? ledgerItems : ledgerItems.slice(0, 5);

  return (
    <div id="account_summary_ledger_card" className="bg-white rounded-2xl border border-slate-150 p-6 shadow-sm space-y-6">
      
      {/* HEADER SECTION - PURELY MEAL CREDITS, NO RECHARGE */}
      <div className="bg-gradient-to-br from-indigo-900 to-slate-950 p-5 rounded-xl text-white space-y-2">
        <span className="text-[10px] text-indigo-300 uppercase tracking-widest font-mono block">Roster Balance Account</span>
        <div className="flex items-baseline gap-2">
          <h4 className="text-3xl font-display font-black text-emerald-400 leading-none">
            {currentUser.tiffinCredits ?? 0}
          </h4>
          <span className="text-xs text-slate-350 font-semibold">Tiffin Credits Available</span>
        </div>
        <p className="text-[11px] text-indigo-200/80 leading-relaxed pt-1.5 border-t border-white/10">
          Meal credits can be availed for tiffin (e.g. 1 credit per one-time order). Upon successful delivery, balance is decremented by 1. 
        </p>
        <span className="inline-block text-[9px] bg-indigo-950/60 border border-indigo-500/25 px-2.5 py-1 rounded text-indigo-300 font-semibold">
          🛡️ Admin Managed Balance
        </span>
      </div>

      {/* FILTER CHEVRONS & OPTIONS */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <span className="text-xs font-bold text-slate-800 uppercase font-mono tracking-wider">Credit Allocation History</span>
        <div className="flex items-center gap-2">
          <select 
            value={timeframe} 
            onChange={(e) => setTimeframe(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 outline-none text-slate-700 cursor-pointer"
          >
            <option value="all">All Entries</option>
            <option value="recent">Recent 5 Entries</option>
          </select>
        </div>
      </div>

      {/* CHRONOLOGICAL TRANSACTION LEDGER ITEMS */}
      <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
        {filteredLedger.length > 0 ? (
          filteredLedger.map((tx) => (
            <div 
              key={tx.id}
              className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between gap-4 text-xs hover:border-slate-205 transition"
            >
              <div className="flex items-center gap-3">
                <div className="bg-slate-100 p-2 rounded-lg text-slate-500">
                  <Calendar className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h5 className="font-semibold text-slate-800 leading-snug">{tx.title}</h5>
                  <span className="text-[10px] text-slate-400 block mt-0.5">{tx.detail}</span>
                </div>
              </div>

              <div className="text-right">
                <span className={`px-2.5 py-1 rounded-lg font-mono font-bold border text-[11px] ${tx.colorClass}`}>
                  {tx.amountText}
                </span>
                <span className="text-[9px] text-slate-400 block mt-1.5 font-mono">
                  {tx.date}
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-12 text-slate-400 italic text-xs">
            No logged credit consumption reports. Set up a meal program to generate ledger history.
          </div>
        )}
      </div>

      <div className="text-[10px] text-slate-400 text-center pt-3 border-t border-slate-100 font-mono">
        Admin manages allocations directly. Credit offsets of cancelled meals are auto-credited in real time.
      </div>
    </div>
  );
}
