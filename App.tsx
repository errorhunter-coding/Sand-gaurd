
import React, { useState, useRef, useEffect } from 'react';
import { SensorData, IntendedUse, SandZone, SoilType, BuildingType, HistoryItem } from './types';
import { analyzeSandQuality, analyzeSoilQuality } from './services/geminiService';
import { generateSandReport, generateSoilReport } from './services/pdfService';
import { Gauge } from './components/Gauge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

type ActiveProject = 'sand' | 'soil' | null;
type ActiveTab = 'scan' | 'history';

const RANGES = {
  PH: { min: 0, max: 14, safeMin: 6.5, safeMax: 8.5, warningMin: 4.0, warningMax: 11.0 },
  MOISTURE: { min: 0, max: 30, warningMax: 5, errorMax: 20 },
  NPK: { min: 0, max: 1000, warningMax: 200 }
};

const App: React.FC = () => {
  const [activeProject, setActiveProject] = useState<ActiveProject>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');
  const [view, setView] = useState<'input' | 'scanning' | 'results'>('input');
  const [loading, setLoading] = useState(false);
  const [sensors, setSensors] = useState<SensorData>({
    n: 14, p: 6, k: 9, ph: 7.2, moisture: 4.2, ec: 1.2, temperature: 28.5
  });
  const [isSensorConnected, setIsSensorConnected] = useState(false);
  const [gpsLocation, setGpsLocation] = useState<GeolocationCoordinates | undefined>(undefined);
  
  // History State
  const [history, setHistory] = useState<HistoryItem[]>([]);

  // Sand Specifics
  const [selectedUse, setSelectedUse] = useState<IntendedUse>(IntendedUse.RCC_SLAB);
  
  // Soil Specifics
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingType>(BuildingType.RESIDENTIAL);
  
  const [imageData, setImageData] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Fetch GPS on mount
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setGpsLocation(pos.coords),
        (err) => console.log("GPS denied")
      );
    }
  }, []);

  const connectSensors = () => {
    setLoading(true);
    setTimeout(() => {
      setIsSensorConnected(true);
      setLoading(false);
      const interval = setInterval(() => {
        setSensors(prev => ({
          ...prev,
          ec: +(Math.max(0.5, prev.ec + (Math.random() - 0.5) * 0.1).toFixed(2)),
          temperature: +(Math.max(20, prev.temperature + (Math.random() - 0.5) * 0.2).toFixed(1)),
          ph: +(Math.min(14, Math.max(0, prev.ph + (Math.random() - 0.5) * 0.05)).toFixed(1)),
          moisture: +(Math.max(0, prev.moisture + (Math.random() - 0.5) * 0.1).toFixed(1))
        }));
      }, 2000);
      return () => clearInterval(interval);
    }, 1500);
  };

  const startCamera = async () => {
    if (sensors.ph < 1 || sensors.ph > 13 || sensors.moisture > 28) {
      alert("Cannot proceed with current sensor readings.");
      return;
    }
    setView('scanning');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      alert("Camera access denied.");
      setView('input');
    }
  };

  const captureAndAnalyze = async () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        const width = videoRef.current.videoWidth || videoRef.current.clientWidth;
        const height = videoRef.current.videoHeight || videoRef.current.clientHeight;
        canvasRef.current.width = width;
        canvasRef.current.height = height;
        context.drawImage(videoRef.current, 0, 0, width, height);
        const data = canvasRef.current.toDataURL('image/jpeg', 0.8);
        setImageData(data);
        
        const stream = videoRef.current.srcObject as MediaStream;
        if (stream) stream.getTracks().forEach(track => track.stop());

        setLoading(true);
        try {
          let res;
          if (activeProject === 'sand') {
            res = await analyzeSandQuality(data, sensors, selectedUse);
          } else {
            res = await analyzeSoilQuality(data, sensors, selectedBuilding);
          }
          setResult(res);
          
          // Add to History
          const newItem: HistoryItem = {
            id: Date.now().toString(),
            date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString(),
            timestamp: Date.now(),
            projectType: activeProject!,
            sensors: { ...sensors },
            result: res,
            imageData: data,
            location: gpsLocation ? { latitude: gpsLocation.latitude, longitude: gpsLocation.longitude } : undefined
          };
          setHistory(prev => [newItem, ...prev]);
          
          setView('results');
        } catch (error) {
          alert("Analysis failed. Please try again.");
          setView('input');
        } finally {
          setLoading(false);
        }
      }
    }
  };

  const handleDownloadReport = () => {
    if (activeProject === 'sand') {
      generateSandReport(result, sensors, selectedUse, imageData);
    } else {
      generateSoilReport(result, sensors, selectedBuilding, imageData, gpsLocation);
    }
  };

  const loadHistoryItem = (item: HistoryItem) => {
    if (activeProject !== item.projectType) return;
    setSensors(item.sensors);
    setResult(item.result);
    setImageData(item.imageData);
    setView('results');
    setActiveTab('scan');
  };

  const resetProject = () => {
    setActiveProject(null);
    setView('input');
    setResult(null);
    setImageData(null);
    setIsSensorConnected(false);
    setActiveTab('scan');
  };

  const getSuitabilityColor = (status: string) => {
    const s = status?.toLowerCase() || '';
    if (s.includes('likely suitable') || s.includes('suitable')) return 'bg-emerald-500 text-white';
    if (s.includes('needs') || s.includes('testing')) return 'bg-amber-500 text-white';
    return 'bg-rose-500 text-white';
  };

  // --- RENDERING HELPERS ---

  const renderLanding = () => (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-slate-900">
      <div className="max-w-4xl w-full text-center mb-12">
        <div className="bg-slate-900 text-amber-500 w-20 h-20 rounded-3xl flex items-center justify-center shadow-2xl mb-8 mx-auto">
          <i className="fa-solid fa-compass-drafting text-4xl"></i>
        </div>
        <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-4">Construction & Geotech <span className="text-amber-500">Suite</span></h1>
        <p className="text-slate-500 text-lg md:text-xl font-medium">Select a specialized engine to begin structural analysis.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-5xl">
        <button onClick={() => setActiveProject('sand')} className="group bg-white p-8 md:p-10 rounded-[2.5rem] shadow-xl hover:shadow-2xl transition-all border border-slate-100 text-left relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-50 rounded-full -mr-16 -mt-16 group-hover:bg-amber-100 transition-colors"></div>
          <div className="w-16 h-16 bg-amber-500 text-slate-950 rounded-2xl flex items-center justify-center text-3xl mb-8 shadow-lg relative"><i className="fa-solid fa-microscope"></i></div>
          <h2 className="text-2xl md:text-3xl font-black mb-4">SandGuard Pro</h2>
          <p className="text-slate-500 font-bold mb-8 leading-relaxed">Analyze construction sand quality, grading, and cement compatibility compliant with IS 383.</p>
          <div className="flex items-center gap-2 text-amber-600 font-black uppercase text-xs tracking-widest">Launch Sand Engine <i className="fa-solid fa-arrow-right"></i></div>
        </button>

        <button onClick={() => setActiveProject('soil')} className="group bg-white p-8 md:p-10 rounded-[2.5rem] shadow-xl hover:shadow-2xl transition-all border border-slate-100 text-left relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-sky-50 rounded-full -mr-16 -mt-16 group-hover:bg-sky-100 transition-colors"></div>
          <div className="w-16 h-16 bg-sky-500 text-white rounded-2xl flex items-center justify-center text-3xl mb-8 shadow-lg relative"><i className="fa-solid fa-mountain-sun"></i></div>
          <h2 className="text-2xl md:text-3xl font-black mb-4">SoilScan Pro</h2>
          <p className="text-slate-500 font-bold mb-8 leading-relaxed">Geotechnical screening for foundation suitability, risk detection, and soil classification (IS 1498).</p>
          <div className="flex items-center gap-2 text-sky-600 font-black uppercase text-xs tracking-widest">Launch Soil Engine <i className="fa-solid fa-arrow-right"></i></div>
        </button>
      </div>
    </div>
  );

  const renderHistory = () => {
    const filteredHistory = history.filter(h => h.projectType === activeProject);
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-3">
          <i className="fa-solid fa-clock-rotate-left text-slate-400"></i> Past Inspections
        </h2>
        {filteredHistory.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-[2rem] border border-dashed border-slate-200">
            <p className="text-slate-400 font-bold">No history available for this project type.</p>
          </div>
        ) : (
          filteredHistory.map(item => (
            <div key={item.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-6 items-center hover:shadow-md transition-shadow">
               {item.imageData && <img src={item.imageData} alt="Scan" className="w-20 h-20 rounded-xl object-cover bg-slate-100" />}
               <div className="flex-1 text-center md:text-left">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{item.date}</div>
                  <h3 className="text-lg font-black text-slate-900">
                    {item.projectType === 'sand' ? item.result.zone : item.result.soilType}
                  </h3>
                  <div className="flex flex-wrap gap-2 justify-center md:justify-start mt-2">
                     <span className="text-xs font-bold bg-slate-100 text-slate-600 px-2 py-1 rounded-lg">pH {item.sensors.ph.toFixed(1)}</span>
                     {item.result.geotechnical?.sbc_estimate && (
                       <span className="text-xs font-bold bg-sky-50 text-sky-600 px-2 py-1 rounded-lg">SBC: {item.result.geotechnical.sbc_estimate} kPa</span>
                     )}
                     {item.result.qualityScore && (
                       <span className="text-xs font-bold bg-amber-50 text-amber-600 px-2 py-1 rounded-lg">Score: {item.result.qualityScore}</span>
                     )}
                  </div>
               </div>
               <button onClick={() => loadHistoryItem(item)} className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold text-sm whitespace-nowrap">
                 Review Report
               </button>
            </div>
          ))
        )}
      </div>
    );
  };

  // --- MAIN LAYOUT RENDER ---

  if (!activeProject) return renderLanding();

  const themeColor = activeProject === 'sand' ? 'amber' : 'sky';
  const themeBg = activeProject === 'sand' ? 'bg-amber-500' : 'bg-sky-500';
  const themeText = activeProject === 'sand' ? 'text-amber-500' : 'text-sky-500';
  const themeBorder = activeProject === 'sand' ? 'border-amber-500' : 'border-sky-500';

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden text-slate-900 font-sans">
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      
      {/* --- DESKTOP SIDEBAR --- */}
      <aside className="hidden md:flex w-72 flex-col bg-white border-r border-slate-200 z-20">
        <div className="p-8 border-b border-slate-100">
           <div className={`w-12 h-12 ${themeBg} text-white rounded-xl flex items-center justify-center shadow-lg mb-4 text-2xl`}>
             <i className={`fa-solid ${activeProject === 'sand' ? 'fa-microscope' : 'fa-mountain-sun'}`}></i>
           </div>
           <h1 className="font-black text-xl tracking-tight leading-none">
              {activeProject === 'sand' ? 'SANDGUARD' : 'SOILSCAN'}<span className={`${themeText} font-normal`}>.PRO</span>
           </h1>
           <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2">
              {activeProject === 'sand' ? 'IS 383 Compliant' : 'IS 1498 Geotech'}
           </p>
        </div>

        <nav className="flex-1 p-6 space-y-2">
           <button 
             onClick={() => setActiveTab('scan')}
             className={`w-full flex items-center gap-4 px-4 py-4 rounded-xl font-bold transition-all ${activeTab === 'scan' ? `${themeBg} text-white shadow-lg` : 'text-slate-500 hover:bg-slate-50'}`}
           >
             <i className="fa-solid fa-qrcode text-lg w-6"></i> New Scan
           </button>
           <button 
             onClick={() => setActiveTab('history')}
             className={`w-full flex items-center gap-4 px-4 py-4 rounded-xl font-bold transition-all ${activeTab === 'history' ? `${themeBg} text-white shadow-lg` : 'text-slate-500 hover:bg-slate-50'}`}
           >
             <i className="fa-solid fa-clock-rotate-left text-lg w-6"></i> History
           </button>
        </nav>

        <div className="p-6 border-t border-slate-100">
           <button onClick={resetProject} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors text-sm">
             <i className="fa-solid fa-arrow-right-from-bracket"></i> Switch Project
           </button>
        </div>
      </aside>

      {/* --- MAIN CONTENT WRAPPER --- */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        
        {/* Mobile Header */}
        <header className="md:hidden bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-20">
           <div className="flex items-center gap-3">
             <div className={`w-8 h-8 ${themeBg} text-white rounded-lg flex items-center justify-center`}>
                <i className={`fa-solid ${activeProject === 'sand' ? 'fa-microscope' : 'fa-mountain-sun'} text-xs`}></i>
             </div>
             <span className="font-black text-lg tracking-tight">{activeProject === 'sand' ? 'SANDGUARD' : 'SOILSCAN'}</span>
           </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 pb-32 md:pb-8">
           {loading && (
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center text-white p-6 text-center">
              <div className={`w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mb-6`}></div>
              <h2 className="text-2xl font-black mb-2 tracking-tight uppercase">Analyzing Sample</h2>
              <p className="text-slate-400 font-mono text-sm max-w-sm">Processing sensor fusion & visual metrics...</p>
            </div>
           )}

           {activeTab === 'history' ? renderHistory() : (
             // SCAN VIEW LOGIC
             <>
               {view === 'input' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fade-in">
                    <div className="lg:col-span-4 space-y-6">
                      {/* SENSOR PANEL */}
                      <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                        <div className="flex justify-between items-center mb-6">
                          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Live Sensors</h2>
                          {activeProject === 'soil' && (
                            <button onClick={connectSensors} className={`text-[10px] font-bold px-3 py-1 rounded-full transition-colors ${isSensorConnected ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                              {isSensorConnected ? 'CONNECTED' : 'CONNECT BLE'}
                            </button>
                          )}
                        </div>
                        
                        <div className="space-y-6">
                           {/* pH SLIDER */}
                           <div>
                              <div className="flex justify-between mb-2">
                                <label className="text-sm font-bold text-slate-700">pH Level</label>
                                <span className={`text-sm font-black ${sensors.ph < 6 || sensors.ph > 8.5 ? 'text-rose-500' : 'text-emerald-500'}`}>{sensors.ph.toFixed(1)}</span>
                              </div>
                              <input type="range" min="0" max="14" step="0.1" className="w-full accent-slate-900 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer" value={sensors.ph} onChange={(e) => setSensors({...sensors, ph: parseFloat(e.target.value)})} />
                           </div>
                           
                           {/* MOISTURE SLIDER */}
                           <div>
                              <div className="flex justify-between mb-2">
                                <label className="text-sm font-bold text-slate-700">Moisture (%)</label>
                                <span className="text-sm font-black text-blue-500">{sensors.moisture.toFixed(1)}%</span>
                              </div>
                              <input type="range" min="0" max="30" step="0.1" className="w-full accent-blue-500 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer" value={sensors.moisture} onChange={(e) => setSensors({...sensors, moisture: parseFloat(e.target.value)})} />
                           </div>

                           {/* EXTRA SENSORS */}
                           <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100">
                              {activeProject === 'soil' ? (
                                <>
                                  <div className="bg-slate-50 p-3 rounded-2xl text-center">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">EC (dS/m)</p>
                                    <p className="text-lg font-black text-slate-900">{sensors.ec.toFixed(2)}</p>
                                  </div>
                                  <div className="bg-slate-50 p-3 rounded-2xl text-center">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Temp (°C)</p>
                                    <p className="text-lg font-black text-slate-900">{sensors.temperature.toFixed(1)}</p>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="col-span-2 grid grid-cols-3 gap-2">
                                    <div className="text-center bg-slate-50 p-2 rounded-lg"><span className="text-[10px] block text-slate-400">N</span><b>{sensors.n}</b></div>
                                    <div className="text-center bg-slate-50 p-2 rounded-lg"><span className="text-[10px] block text-slate-400">P</span><b>{sensors.p}</b></div>
                                    <div className="text-center bg-slate-50 p-2 rounded-lg"><span className="text-[10px] block text-slate-400">K</span><b>{sensors.k}</b></div>
                                  </div>
                                </>
                              )}
                           </div>
                        </div>
                      </section>

                      {/* CONTEXT SELECTION */}
                      <section className={`p-6 rounded-3xl text-white shadow-lg ${activeProject === 'sand' ? 'bg-slate-900' : 'bg-sky-900'}`}>
                         <h2 className="text-xs font-black opacity-60 uppercase tracking-widest mb-4">Target Structure</h2>
                         <div className="flex flex-col gap-2">
                            {activeProject === 'sand' 
                              ? Object.values(IntendedUse).map(use => (
                                  <button key={use} onClick={() => setSelectedUse(use)} className={`text-left px-4 py-3 rounded-xl text-sm font-bold border transition-all ${selectedUse === use ? 'bg-amber-500 text-slate-900 border-amber-500' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>{use}</button>
                                ))
                              : Object.values(BuildingType).map(b => (
                                  <button key={b} onClick={() => setSelectedBuilding(b)} className={`text-left px-4 py-3 rounded-xl text-sm font-bold border transition-all ${selectedBuilding === b ? 'bg-sky-500 text-white border-sky-400' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>{b}</button>
                                ))
                            }
                         </div>
                      </section>
                    </div>

                    {/* MAIN ACTION AREA */}
                    <div className="lg:col-span-8">
                       <div className="bg-white rounded-[2.5rem] border-2 border-dashed border-slate-200 h-[600px] flex flex-col items-center justify-center p-8 text-center hover:border-slate-300 transition-colors">
                          <div className={`w-20 h-20 rounded-full flex items-center justify-center text-3xl mb-6 ${activeProject === 'sand' ? 'bg-amber-50 text-amber-500' : 'bg-sky-50 text-sky-500'}`}>
                             <i className="fa-solid fa-camera-rotate"></i>
                          </div>
                          <h2 className="text-3xl font-black text-slate-900 mb-3">Start Visual Inspection</h2>
                          <p className="text-slate-500 max-w-sm mb-8">Align sample surface in good lighting. Ensure no shadows for accurate grain/texture analysis.</p>
                          <button onClick={startCamera} className={`px-10 py-4 rounded-2xl font-black text-lg shadow-xl transition-transform active:scale-95 flex items-center gap-3 ${activeProject === 'sand' ? 'bg-amber-500 text-slate-900 shadow-amber-200' : 'bg-sky-500 text-white shadow-sky-200'}`}>
                             <i className="fa-solid fa-camera"></i> ACTIVATE CAMERA
                          </button>
                       </div>
                    </div>
                  </div>
               )}

               {view === 'scanning' && (
                  <div className="max-w-4xl mx-auto h-full flex flex-col">
                     <div className="relative flex-1 rounded-[2.5rem] overflow-hidden bg-black shadow-2xl border-4 border-white mb-6">
                        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                        <div className="absolute inset-0 pointer-events-none p-6 flex flex-col justify-between">
                           <div className="text-center"><span className="bg-black/40 backdrop-blur text-white px-4 py-1 rounded-full text-[10px] font-bold border border-white/10">HOLD STEADY</span></div>
                           <div className="w-full border border-white/20 aspect-square rounded-2xl relative self-center max-w-sm">
                              <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full animate-ping ${activeProject === 'sand' ? 'bg-amber-500' : 'bg-sky-500'}`}></div>
                           </div>
                           <div className="flex gap-4 bg-black/60 backdrop-blur-md p-4 rounded-2xl border border-white/10 text-white justify-between">
                              <div className="text-center"><p className="text-[10px] font-bold opacity-70">pH</p><p className="font-mono">{sensors.ph.toFixed(1)}</p></div>
                              <div className="text-center"><p className="text-[10px] font-bold opacity-70">MOISTURE</p><p className="font-mono">{sensors.moisture.toFixed(1)}%</p></div>
                              {activeProject === 'soil' && (
                                <div className="text-center"><p className="text-[10px] font-bold opacity-70">EC</p><p className="font-mono">{sensors.ec.toFixed(1)}</p></div>
                              )}
                           </div>
                        </div>
                     </div>
                     <div className="flex gap-4 justify-center pb-8">
                        <button onClick={() => setView('input')} className="px-8 py-4 bg-white text-slate-700 rounded-2xl font-bold shadow-sm">CANCEL</button>
                        <button onClick={captureAndAnalyze} className={`px-16 py-4 rounded-2xl font-black text-xl shadow-xl ${activeProject === 'sand' ? 'bg-amber-500 text-slate-900' : 'bg-sky-500 text-white'}`}>CAPTURE</button>
                     </div>
                  </div>
               )}

               {view === 'results' && result && (
                  <div className="space-y-6 pb-20 md:pb-0 animate-fade-in">
                     <div className="flex flex-col md:flex-row items-end justify-between gap-4 mb-2">
                        <div>
                           <div className="flex items-center gap-2 mb-2">
                              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${getSuitabilityColor(activeProject === 'sand' ? 'Pass' : result.suitability)}`}>
                                 {activeProject === 'sand' ? 'Analysis Complete' : result.suitability}
                              </span>
                              <span className="text-slate-400 text-xs font-bold">{new Date().toLocaleDateString()}</span>
                           </div>
                           <h2 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight uppercase">
                              {activeProject === 'sand' ? 'Sand Quality Report' : 'Soil Screening Report'}
                           </h2>
                        </div>
                        <div className="flex gap-2 no-print w-full md:w-auto">
                           <button onClick={handleDownloadReport} className="flex-1 md:flex-none bg-white border border-slate-200 px-6 py-3 rounded-xl font-bold hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 text-sm shadow-sm">
                              <i className="fa-solid fa-file-pdf text-rose-500"></i> Export PDF
                           </button>
                           <button onClick={() => setView('input')} className="flex-1 md:flex-none bg-slate-900 text-white px-6 py-3 rounded-xl font-bold text-sm">New Scan</button>
                        </div>
                     </div>
                     
                     {/* 
                         NOTE: Result cards logic (Sand/Soil) is the same as previous, 
                         just ensuring it renders correctly within this new layout.
                     */}
                     {activeProject === 'sand' ? (
                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                         <div className="bg-white p-8 rounded-[2rem] border shadow-sm flex flex-col items-center">
                           <Gauge value={result.qualityScore} min={0} max={100} label="Quality Index" colorClass={result.qualityScore > 75 ? 'text-emerald-500' : 'text-amber-500'} />
                           <p className="text-xl font-black mt-4">{result.zone}</p>
                         </div>
                         <div className="bg-white p-8 rounded-[2rem] border shadow-sm flex flex-col items-center">
                           <Gauge value={sensors.ph} min={0} max={14} label="pH Value" colorClass={sensors.ph >= 6.5 && sensors.ph <= 8.5 ? 'text-emerald-500' : 'text-rose-500'} />
                           <p className="text-xl font-black mt-4">{result.phAnalysis.status}</p>
                         </div>
                         <div className="lg:col-span-2 bg-white p-8 rounded-[2rem] border shadow-sm">
                           <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6">Grain Distribution</h3>
                           <div className="h-40 w-full">
                             <ResponsiveContainer width="100%" height="100%">
                               <BarChart data={[{name:'Fine',v:result.grainMetrics.fine},{name:'Med',v:result.grainMetrics.medium},{name:'Coarse',v:result.grainMetrics.coarse}]}>
                                 <Bar dataKey="v" radius={[4,4,0,0]} barSize={40}><Cell fill="#f59e0b"/></Bar>
                               </BarChart>
                             </ResponsiveContainer>
                           </div>
                         </div>
                         <div className="lg:col-span-4 bg-slate-900 p-8 rounded-[2rem] text-white">
                           <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-6">Recommendations</h3>
                           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             {result.recommendations.map((rec:string,i:number)=>(<div key={i} className="flex gap-4 p-4 bg-white/5 rounded-xl border border-white/10"><span className="text-amber-500 font-black">{i+1}.</span><p className="text-sm font-bold text-slate-300">{rec}</p></div>))}
                           </div>
                         </div>
                       </div>
                     ) : (
                       <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm text-center">
                             <div className="w-16 h-16 bg-sky-500 text-white rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4"><i className="fa-solid fa-hill-rockslide"></i></div>
                             <h3 className="text-2xl font-black text-slate-900 mt-2">{result.soilType}</h3>
                             <p className="text-xs font-bold text-slate-500 mt-1 mb-4">{result.geotechnical.soil_consistency}</p>
                             <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest ${getSuitabilityColor(result.suitability)}`}>{result.suitability}</div>
                          </div>
                          <div className="lg:col-span-2 bg-slate-900 p-8 rounded-[2rem] text-white shadow-xl relative overflow-hidden">
                             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-sky-500 to-indigo-500"></div>
                             <div className="grid grid-cols-3 gap-4 h-full items-center">
                                <div className="text-center"><p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Safe Bearing Cap.</p><p className="text-2xl font-black text-sky-400">{result.geotechnical.sbc_estimate}</p><p className="text-[10px] text-slate-500">kPa</p></div>
                                <div className="text-center"><p className="text-[10px] text-slate-400 font-bold uppercase mb-1">SPT N-Value</p><p className="text-2xl font-black text-sky-400">{result.geotechnical.spt_n_estimate}</p><p className="text-[10px] text-slate-500">Estimated</p></div>
                                <div className="text-center"><p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Settlement Risk</p><p className={`text-xl font-black ${result.risks.settlement==='Critical'?'text-rose-500':'text-emerald-500'}`}>{result.risks.settlement}</p></div>
                             </div>
                          </div>
                          <div className="lg:col-span-3 bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm">
                             <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6">Field Sensor Readings</h3>
                             <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                <div className="text-center"><Gauge value={sensors.ec} min={0} max={4} label="Salinity (EC)" statusText={sensors.ec>2?'High':'Normal'} colorClass={sensors.ec>2?'text-rose-500':'text-emerald-500'} bgColorClass="bg-slate-50"/></div>
                                <div className="text-center"><Gauge value={sensors.ph} min={0} max={14} label="Acidity (pH)" statusText={sensors.ph<6?'Aggressive':'Neutral'} colorClass={sensors.ph<6?'text-amber-500':'text-blue-500'} bgColorClass="bg-slate-50"/></div>
                                <div className="text-center"><Gauge value={sensors.moisture} min={0} max={50} label="Moisture" statusText={sensors.moisture>25?'Sat':'Ok'} colorClass={sensors.moisture>25?'text-amber-500':'text-sky-500'} bgColorClass="bg-slate-50"/></div>
                                <div className="p-4 bg-sky-50 rounded-2xl flex flex-col justify-center text-center"><p className="text-[10px] font-black text-sky-400 uppercase mb-2">Drainage</p><p className="font-bold text-sky-900">{result.properties.drainage}</p></div>
                             </div>
                          </div>
                          <div className="lg:col-span-3 bg-sky-50 p-8 rounded-[2rem] border border-sky-100">
                             <div className="flex items-start gap-4">
                                <div className="w-12 h-12 bg-sky-500 text-white rounded-xl flex items-center justify-center text-xl shrink-0"><i className="fa-solid fa-trowel-bricks"></i></div>
                                <div><h4 className="text-xl font-black text-sky-900">{result.foundationSuggestion.type}</h4><p className="text-sm font-bold text-sky-700">Recommended Depth: {result.foundationSuggestion.depth_recommendation}</p></div>
                             </div>
                             <p className="mt-4 text-sm text-sky-800 font-medium bg-white p-4 rounded-xl border border-sky-100">{result.foundationSuggestion.reason}</p>
                          </div>
                       </div>
                     )}
                  </div>
               )}
             </>
           )}
        </main>

        {/* MOBILE BOTTOM NAVIGATION */}
        <nav className="md:hidden fixed bottom-0 w-full bg-white border-t border-slate-200 flex justify-around p-4 z-40 pb-6 shadow-[0_-5px_20px_-5px_rgba(0,0,0,0.1)]">
           <button 
             onClick={() => setActiveTab('scan')} 
             className={`flex flex-col items-center gap-1 ${activeTab === 'scan' ? themeText : 'text-slate-400'}`}
           >
             <i className="fa-solid fa-qrcode text-xl"></i>
             <span className="text-[10px] font-black uppercase tracking-wide">Scanner</span>
           </button>
           
           <div className="relative -top-8">
             <button onClick={() => { setView('input'); setActiveTab('scan'); }} className={`w-14 h-14 ${themeBg} text-white rounded-full flex items-center justify-center shadow-lg shadow-${themeColor}-200 border-4 border-slate-50`}>
                <i className="fa-solid fa-plus text-xl"></i>
             </button>
           </div>

           <button 
             onClick={() => setActiveTab('history')} 
             className={`flex flex-col items-center gap-1 ${activeTab === 'history' ? themeText : 'text-slate-400'}`}
           >
             <i className="fa-solid fa-clock-rotate-left text-xl"></i>
             <span className="text-[10px] font-black uppercase tracking-wide">History</span>
           </button>
        </nav>
      </div>
    </div>
  );
};

export default App;
