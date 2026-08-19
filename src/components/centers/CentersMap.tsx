import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, RefreshCw, X } from 'lucide-react';
import api from '../../api/axios';

interface CenterMapData {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  isVerified: boolean;
  hasActiveCases: boolean;
  totalStudies: number;
}

const SUDAN_CITIES: Record<string, [number, number]> = {
  Khartoum: [15.5007, 32.5599],
  Omdurman: [15.6444, 32.4777],
  'Khartoum North': [15.6331, 32.5499],
  'Port Sudan': [19.6158, 37.2164],
  Kassala: [15.4566, 36.4],
  Gadarif: [14.0367, 35.3833],
  Wad_Madani: [14.3943, 33.5268],
  Atbara: [17.7003, 33.9869],
  'El Obeid': [13.1833, 30.2167],
  Nyala: [12.0333, 24.8833],
  'El Fasher': [13.6267, 25.35],
  Geneina: [13.4538, 22.445],
  Malakal: [9.5335, 31.6603],
  Juba: [4.8594, 31.5713],
  Wau: [7.7008, 27.9996],
};

const SUDAN_OUTLINE = `M 200,30 L 240,25 L 280,35 L 310,50 L 330,80 L 350,100 L 360,130
  L 370,160 L 365,190 L 355,220 L 360,250 L 370,280 L 380,310 L 370,340
  L 350,360 L 340,390 L 320,400 L 300,380 L 280,370 L 250,380 L 230,400
  L 210,390 L 190,370 L 170,350 L 150,330 L 140,300 L 130,270 L 120,240
  L 110,210 L 105,180 L 110,150 L 120,120 L 130,95 L 145,70 L 170,50 Z`;

const LAT_MIN = 3.5, LAT_MAX = 22.2, LNG_MIN = 21.8, LNG_MAX = 38.6;

const geoToSVG = (lat: number, lng: number, w: number, h: number) => {
  const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * w;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * h;
  return { x, y };
};

const CentersMap: React.FC = () => {
  const [centers, setCenters] = useState<CenterMapData[]>([]);
  const [selected, setSelected] = useState<CenterMapData | null>(null);
  const [loading, setLoading] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 480, H = 520;

  const load = () => {
    setLoading(true);
    api.get('/admin/centers/map')
      .then(r => {
        const d = r.data?.data ?? r.data ?? [];
        setCenters(Array.isArray(d) ? d : []);
      })
      .catch(() => setCenters([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const centersWithCoords = centers.map(c => {
    let lat = c.latitude;
    let lng = c.longitude;
    if (!lat || !lng) {
      const cityKey = Object.keys(SUDAN_CITIES).find(k =>
        c.city?.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(c.city?.toLowerCase() ?? '')
      );
      if (cityKey) [lat, lng] = SUDAN_CITIES[cityKey];
    }
    return { ...c, lat, lng };
  }).filter(c => c.lat && c.lng);

  return (
    <div className="bg-slate-100 rounded-2xl border border-secondary-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-secondary-100">
        <div>
          <h2 className="font-bold text-secondary-900 text-lg">Centers Availability Map</h2>
          <p className="text-xs text-secondary-500 mt-0.5">Live center status across Sudan</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500 shadow shadow-emerald-300" />
              Active Cases
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-slate-400" />
              Idle
            </span>
          </div>
          <button
            onClick={load}
            className="p-2 hover:bg-secondary-100 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw size={16} className={`text-secondary-500 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="relative flex gap-4 p-4">
        <div className="flex-1 min-h-[420px] relative flex items-center justify-center bg-slate-50 rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center gap-3 text-secondary-400">
              <RefreshCw size={28} className="animate-spin" />
              <p className="text-sm">Loading map…</p>
            </div>
          ) : (
            <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-full max-h-[480px]">
              {/* Sudan base shape */}
              <path d={SUDAN_OUTLINE} fill="var(--color-slate-200, #e2e8f0)" stroke="var(--color-slate-400, #94a3b8)" strokeWidth="2" strokeLinejoin="round" />

              {/* City labels */}
              {Object.entries(SUDAN_CITIES).map(([city, [lat, lng]]) => {
                const { x, y } = geoToSVG(lat, lng, W, H);
                return (
                  <text key={city} x={x} y={y + 14} fontSize="8" fill="var(--color-slate-400, #94a3b8)" textAnchor="middle" className="pointer-events-none select-none">
                    {city}
                  </text>
                );
              })}

              {/* Center dots */}
              {centersWithCoords.map((c) => {
                const { x, y } = geoToSVG(c.lat!, c.lng!, W, H);
                const active = c.hasActiveCases;
                return (
                  <g key={c.id} onClick={() => setSelected(c)} className="cursor-pointer">
                    {active && (
                      <circle cx={x} cy={y} r="14" fill="var(--color-emerald-500, #10b981)" opacity="0.15">
                        <animate attributeName="r" values="10;18;10" dur="2s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0.2;0;0.2" dur="2s" repeatCount="indefinite" />
                      </circle>
                    )}
                    <circle
                      cx={x} cy={y} r="7"
                      fill={active ? 'var(--color-emerald-500, #10b981)' : 'var(--color-slate-400, #94a3b8)'}
                      stroke="white"
                      strokeWidth="2"
                      className="drop-shadow-sm"
                    />
                    {selected?.id === c.id && (
                      <circle cx={x} cy={y} r="10" fill="none" stroke={active ? 'var(--color-emerald-500, #10b981)' : 'var(--color-slate-500, #64748b)'} strokeWidth="2" opacity="0.7" />
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Sidebar */}
        <div className="w-56 space-y-3 shrink-0">
          <AnimatePresence>
            {selected && (
              <motion.div
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                className="bg-slate-100 border border-secondary-200 rounded-xl p-4 shadow-md"
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold text-secondary-900 text-sm leading-tight">{selected.name}</p>
                    {selected.city && <p className="text-xs text-secondary-500 mt-0.5">{selected.city}</p>}
                  </div>
                  <button onClick={() => setSelected(null)} className="text-secondary-400 hover:text-secondary-600">
                    <X size={14} />
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${selected.hasActiveCases ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                    <span className="text-xs text-secondary-700">
                      {selected.hasActiveCases ? 'Has active cases' : 'No active cases'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-secondary-600">
                    <Activity size={12} />
                    <span>{selected.totalStudies} total studies</span>
                  </div>
                  {selected.isVerified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-600 text-xs rounded-full">
                      Verified
                    </span>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-2">
            <p className="text-xs font-medium text-secondary-600 px-1">All Centers</p>
            <div className="space-y-1 max-h-[350px] overflow-y-auto pr-1">
              {centers.map(c => (
                <button
                  key={c.id}
                  onClick={() => setSelected(c)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-colors ${
                    selected?.id === c.id ? 'bg-blue-50 border border-blue-200' : 'hover:bg-secondary-50'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${c.hasActiveCases ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  <span className="text-xs text-secondary-800 truncate">{c.name}</span>
                </button>
              ))}
              {centers.length === 0 && !loading && (
                <p className="text-xs text-secondary-400 px-2 py-4 text-center">No centers found</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CentersMap;
