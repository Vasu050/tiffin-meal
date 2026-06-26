import React, { useState } from 'react';
import { BookOpen, AlertCircle, Play, CheckCircle, RefreshCcw, Layers } from 'lucide-react';

interface Endpoint {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  summary: string;
  description: string;
  payloadExample?: string;
  responseExample: string;
}

export default function ApiDocsExplorer() {
  const [selectedEndpoint, setSelectedEndpoint] = useState<number>(0);
  const [responseOutput, setResponseOutput] = useState<string>("// Test results will appear here");
  const [loading, setLoading] = useState<boolean>(false);
  const [customParams, setCustomParams] = useState<string>("");

  const endpoints: Endpoint[] = [
    {
      method: 'GET',
      path: '/api/users',
      summary: 'Get all user accounts',
      description: 'Fetch all users registered in the system along with their roles (Admin, Delivery, User), phone numbers, physical addresses, and organization link properties.',
      responseExample: `[
  {
    "id": "usr_john",
    "name": "John Doe",
    "email": "animeloveranimelover72@gmail.com",
    "phone": "+1 (555) 012-3456",
    "address": "Apt 4B, 742 Evergreen Terrace",
    "role": "User",
    "organizationId": "org_techcorp"
  }
]`
    },
    {
      method: 'GET',
      path: '/api/subscriptions/user/usr_john',
      summary: "Get a user's active meal subscription",
      description: 'Calculates the subscription start/end dates. Sundays and Admin blocks are factored in to calculate target remaining meals and extensions.',
      responseExample: `{
  "id": "sub_m101",
  "userId": "usr_john",
  "type": "subscription",
  "startDate": "2026-05-01",
  "endDate": "2026-06-01",
  "baseEndDate": "2026-05-31",
  "extendedDays": 1,
  "totalMeals": 52,
  "remainingMeals": 48,
  "mealConfig": "both"
}`
    },
    {
      method: 'POST',
      path: '/api/subscriptions',
      summary: 'Create or update subscription',
      description: 'Assigns a new monthly or one-time plan. Auto-generates meals and triggers initial delivery calendars for all applicable dates.',
      payloadExample: `{
  "userId": "usr_john",
  "type": "subscription",
  "startDate": "2026-05-01",
  "mealConfig": "both"
}`,
      responseExample: `{
  "id": "sub_xyz789",
  "userId": "usr_john",
  "startDate": "2026-05-01",
  "endDate": "2026-06-01",
  "totalMeals": 52,
  "mealConfig": "both"
}`
    },
    {
      method: 'GET',
      path: '/api/non-service-days',
      summary: 'Retrieve Admin Non-Serviceable blocked dates',
      description: 'Returns all dates marked unavailable by administrative managers. Each date triggers a manual subscription extension for users.',
      responseExample: `[
  {
    "id": "nsd_1",
    "date": "2026-05-25",
    "description": "Memorial Day Holiday"
  }
]`
    },
    {
      method: 'POST',
      path: '/api/non-service-days',
      summary: 'Add a Non-Serviceable Blocked day',
      description: 'Creates a new blocked date. Automatically recalculates all active subscriptions in the database, pushes their endDates forward by 1 day, and triggers carry forward extension alerts.',
      payloadExample: `{
  "date": "2026-05-28",
  "description": "Kitchen Maintenance Work"
}`,
      responseExample: `{
  "id": "nsd_99",
  "date": "2026-05-28",
  "description": "Kitchen Maintenance Work"
}`
    },
    {
      method: 'GET',
      path: '/api/deliveries',
      summary: 'Query delivery slots with filters',
      description: 'Allows filtering delivery records by date, userId, organizationId, or current status to construct roster sheets.',
      responseExample: `[
  {
    "id": "del_x",
    "userId": "usr_john",
    "userName": "John Doe",
    "date": "2026-05-20",
    "mealType": "lunch",
    "status": "Ordered"
  }
]`
    },
    {
      method: 'POST',
      path: '/api/deliveries/bulk-org',
      summary: 'Bulk complete deliveries for an organization',
      description: 'Updates all "Ordered" status meals on a specific date for an organization to "Delivered". Skip users with pre-existing cancellations.',
      payloadExample: `{
  "organizationId": "org_techcorp",
  "date": "2026-05-20",
  "mealType": "lunch"
}`,
      responseExample: `{
  "success": true,
  "modifiedCount": 12,
  "message": "Delivered 12 portions to the organization."
}`
    }
  ];

  const handleTestCall = async (ep: Endpoint) => {
    setLoading(true);
    setResponseOutput("// Sending HTTP Request...");
    try {
      let url = ep.path;
      const options: RequestInit = {
        method: ep.method,
        headers: {
          'Content-Type': 'application/json'
        }
      };

      if (ep.method === 'POST' && ep.payloadExample) {
        options.body = ep.payloadExample;
      }

      const res = await fetch(url, options);
      const json = await res.json();
      setResponseOutput(JSON.stringify(json, null, 2));
    } catch (e: any) {
      setResponseOutput(`// Technical delivery failure: \n${e.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  const currentEP = endpoints[selectedEndpoint];

  return (
    <div id="swagger_visualizer" className="bg-gray-900 text-gray-100 rounded-2xl p-6 shadow-xl border border-gray-800">
      <div className="flex items-center justify-between border-b border-gray-800 pb-4 mb-6">
        <div>
          <h3 className="text-xl font-display font-bold text-emerald-400 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-400" />
            Tiffin Swagger API Playground
          </h3>
          <p className="text-xs text-gray-400 mt-1">
            Real REST endpoints executing against your sandboxed backend. Fully production-compliant.
          </p>
        </div>
        <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full font-mono">
          OAS 3.0 / Swagger
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left endpoint selector */}
        <div className="lg:col-span-5 flex flex-col gap-2 max-h-[480px] overflow-y-auto">
          {endpoints.map((ep, idx) => {
            const isSelected = selectedEndpoint === idx;
            const methodColors = {
              GET: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
              POST: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
              PUT: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
              DELETE: 'bg-rose-500/10 text-rose-400 border-rose-500/20'
            };

            return (
              <button
                key={idx}
                onClick={() => setSelectedEndpoint(idx)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex gap-3 items-start ${
                  isSelected 
                    ? 'bg-gray-800 border-emerald-500/50 shadow-md' 
                    : 'bg-gray-950 hover:bg-gray-800/40 border-gray-800'
                }`}
              >
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${methodColors[ep.method]}`}>
                  {ep.method}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold font-mono text-gray-200 truncate">{ep.path}</div>
                  <div className="text-[11px] text-gray-400 mt-0.5 line-clamp-1">{ep.summary}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Detail Pane */}
        <div className="lg:col-span-7 bg-gray-950 rounded-xl p-5 border border-gray-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-400">Endpoint Definition</span>
              <button
                onClick={() => handleTestCall(currentEP)}
                disabled={loading}
                className="bg-emerald-500 text-gray-950 font-bold text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 hover:bg-emerald-400 cursor-pointer disabled:opacity-50 transition"
              >
                {loading ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                Send Live Request
              </button>
            </div>

            <div className="mt-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-black bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded">
                  {currentEP.method}
                </span>
                <span className="text-sm font-mono font-medium text-gray-100">{currentEP.path}</span>
              </div>
              <h4 className="text-sm text-gray-200 font-semibold mt-3 font-display">{currentEP.summary}</h4>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">{currentEP.description}</p>
            </div>

            {currentEP.payloadExample && (
              <div className="mt-4">
                <div className="text-[11px] text-gray-400 font-mono mb-1.5 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" /> POST JSON Request Body payload
                </div>
                <pre className="text-[11px] bg-gray-900 border border-gray-800 p-3 rounded-lg text-amber-300 font-mono overflow-x-auto max-h-[110px]">
                  {currentEP.payloadExample}
                </pre>
              </div>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-gray-800">
            <span className="text-[11px] text-gray-400 font-mono block mb-1.5">Live JSON System Response Output</span>
            <pre className="text-[11px] bg-gray-900/60 p-4 rounded-lg text-emerald-300 font-mono overflow-auto max-h-[220px] border border-gray-800 whitespace-pre-wrap">
              {responseOutput}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
