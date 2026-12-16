import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Scale, Clock, Loader2, AlertCircle } from "lucide-react";
import { searchPlaces } from "../api/client";
import type { GeocodeResult } from "../types/routing";

interface ControlPanelProps {
  onAnalyze: (params: {
    origin: GeocodeResult;
    destination: GeocodeResult;
    departureDate: string;
    departureTime: string;
    loadWeightLbs: number;
    intervalMiles: 10 | 25 | 50;
  }) => void;
  loading: boolean;
  error: string | null;
  resetSignal: number;
}

function getDefaultDeparture() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  return { date: `${year}-${month}-${day}`, time: `${hours}:${mins}` };
}

function getDefaultDate() {
  return getDefaultDeparture().date;
}

function getDefaultTime() {
  return getDefaultDeparture().time;
}

export function ControlPanel({ onAnalyze, loading, error, resetSignal }: ControlPanelProps) {
  const [originQuery, setOriginQuery] = useState("");
  const [originSelected, setOriginSelected] = useState<GeocodeResult | null>(null);
  const [originSuggestions, setOriginSuggestions] = useState<GeocodeResult[]>([]);
  const [originOpen, setOriginOpen] = useState(false);

  const [destQuery, setDestQuery] = useState("");
  const [destSelected, setDestSelected] = useState<GeocodeResult | null>(null);
  const [destSuggestions, setDestSuggestions] = useState<GeocodeResult[]>([]);
  const [destOpen, setDestOpen] = useState(false);

  const [departureDate, setDepartureDate] = useState(getDefaultDate);
  const [departureTime, setDepartureTime] = useState(getDefaultTime);
  const [loadWeight, setLoadWeight] = useState("35000");
  const [intervalMiles, setIntervalMiles] = useState<10 | 25 | 50>(25);
  const [validationError, setValidationError] = useState<string | null>(null);

  const originAbortRef = useRef<AbortController | null>(null);
  const destAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (resetSignal > 0) {
      setOriginQuery("");
      setOriginSelected(null);
      setDestQuery("");
      setDestSelected(null);
      setDepartureDate(getDefaultDate());
      setDepartureTime(getDefaultTime());
      setLoadWeight("35000");
      setIntervalMiles(25);
      setValidationError(null);
    }
  }, [resetSignal]);

  useEffect(() => {
    if (originSelected && originQuery === originSelected.label) return;
    if (originQuery.trim().length < 2) {
      setOriginSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      originAbortRef.current?.abort();
      const ctrl = new AbortController();
      originAbortRef.current = ctrl;
      try {
        const res = await searchPlaces(originQuery, ctrl.signal);
        setOriginSuggestions(res);
        setOriginOpen(true);
      } catch {
        // ignore abort
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [originQuery, originSelected]);

  useEffect(() => {
    if (destSelected && destQuery === destSelected.label) return;
    if (destQuery.trim().length < 2) {
      setDestSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      destAbortRef.current?.abort();
      const ctrl = new AbortController();
      destAbortRef.current = ctrl;
      try {
        const res = await searchPlaces(destQuery, ctrl.signal);
        setDestSuggestions(res);
        setDestOpen(true);
      } catch {
        // ignore abort
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [destQuery, destSelected]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!originSelected) {
      setValidationError("Please select a valid origin from the autocomplete suggestions.");
      return;
    }
    if (!destSelected) {
      setValidationError("Please select a valid destination from the autocomplete suggestions.");
      return;
    }
    const weight = Number(loadWeight);
    if (!Number.isFinite(weight) || weight < 0 || weight > 200000) {
      setValidationError("Load weight must be between 0 and 200,000 lbs.");
      return;
    }
    if (!departureDate || !departureTime) {
      setValidationError("Please enter a valid departure date and time.");
      return;
    }

    onAnalyze({
      origin: originSelected,
      destination: destSelected,
      departureDate,
      departureTime,
      loadWeightLbs: weight,
      intervalMiles,
    });
  };

  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <aside className="w-full lg:w-[340px] bg-[#0D1B2D] border border-[#263D57] rounded-xl p-4 flex flex-col gap-4 overflow-y-auto shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-[#00A8F3]/15 flex items-center justify-center text-[#00A8F3]">
          <Navigation className="w-4 h-4" />
        </div>
        <h2 className="text-lg font-bold text-[#F1F5F9]">Trip Planning</h2>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Origin */}
        <div className="relative">
          <label className="block text-sm font-medium text-slate-200 mb-1.5">Origin</label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-emerald-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={originQuery}
              onChange={(e) => {
                setOriginQuery(e.target.value);
                setOriginSelected(null);
              }}
              onFocus={() => originSuggestions.length > 0 && setOriginOpen(true)}
              placeholder="e.g., Chicago, IL"
              className="w-full bg-slate-900 border border-slate-700 rounded-md pl-8 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          {originOpen && originSuggestions.length > 0 && (
            <ul className="absolute z-30 mt-1 w-full bg-slate-900 border border-slate-700 rounded-md shadow-xl max-h-48 overflow-y-auto">
              {originSuggestions.map((item, idx) => (
                <li key={`${item.lat}-${item.lon}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setOriginSelected(item);
                      setOriginQuery(item.label);
                      setOriginOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 border-b border-slate-800/60 last:border-0 cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Destination */}
        <div className="relative">
          <label className="block text-sm font-medium text-slate-200 mb-1.5">Destination</label>
          <div className="relative">
            <Navigation className="w-4 h-4 text-sky-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={destQuery}
              onChange={(e) => {
                setDestQuery(e.target.value);
                setDestSelected(null);
              }}
              onFocus={() => destSuggestions.length > 0 && setDestOpen(true)}
              placeholder="e.g., Denver, CO"
              className="w-full bg-slate-900 border border-slate-700 rounded-md pl-8 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          {destOpen && destSuggestions.length > 0 && (
            <ul className="absolute z-30 mt-1 w-full bg-slate-900 border border-slate-700 rounded-md shadow-xl max-h-48 overflow-y-auto">
              {destSuggestions.map((item, idx) => (
                <li key={`${item.lat}-${item.lon}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setDestSelected(item);
                      setDestQuery(item.label);
                      setDestOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 border-b border-slate-800/60 last:border-0 cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Departure Date & Time */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-sm font-medium text-slate-200">Departure</span>
            <span className="text-xs text-sky-400 font-medium">{localTz}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="Departure Date"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500"
            />
            <div className="relative">
              <Clock className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="time"
                aria-label="Departure Time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-md pl-8 pr-2 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>
        </div>

        {/* Load Weight */}
        <div>
          <label className="block text-sm font-medium text-slate-200 mb-1.5">
            Load Weight (lb — pounds)
          </label>
          <div className="relative">
            <Scale className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="number"
              min={0}
              max={200000}
              step={500}
              value={loadWeight}
              onChange={(e) => setLoadWeight(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-md pl-8 pr-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="mt-1.5 text-xs text-slate-400 bg-slate-900/70 border border-slate-800 rounded px-2.5 py-1.5 leading-relaxed">
            <strong className="text-slate-300">Load Rules:</strong> &gt;30,000 lb escalates
            45+ mph wind to <span className="text-purple-300">No Travel</span>; &gt;40,000 lb
            escalates 35+ mph wind to <span className="text-red-400">Severe</span>.
          </div>
        </div>

        {/* Sampling Interval */}
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Checkpoint Interval
          </label>
          <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-md border border-slate-800">
            {([10, 25, 50] as const).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setIntervalMiles(val)}
                className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                  intervalMiles === val
                    ? "bg-sky-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {val} mi
              </button>
            ))}
          </div>
        </div>

        {(validationError || error) && (
          <div className="flex items-start gap-2 p-2.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{validationError || error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-sky-600 hover:bg-sky-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-medium text-sm py-2.5 px-4 rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Analyzing Routes...
            </>
          ) : (
            "Analyze Routes"
          )}
        </button>
      </form>
    </aside>
  );
}
