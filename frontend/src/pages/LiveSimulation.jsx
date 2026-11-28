import React, { useState, useEffect, useRef } from 'react';
import { Radio, Play, Pause, RotateCcw, Server, Cloud, Cpu, Clock, Zap, DollarSign, ArrowRight, CheckCircle2 } from 'lucide-react';
import { runScheduler, getEdgeServers, getCloudServers, getTasks } from '../api/client';
import { useDataSync } from '../context/DataSyncContext';

const SPEED_OPTIONS = [
  { label: 'Slow', ms: 500 },
  { label: 'Normal', ms: 200 },
  { label: 'Fast', ms: 50 },
];

export default function LiveSimulation({ setActiveTab }) {
  const { tasksVersion, edgeServersVersion, cloudServersVersion, workloadMetadata, notifySchedulerResultsChanged } = useDataSync();
  const [algorithm, setAlgorithm] = useState('NSGA_II');
  const [speed, setSpeed] = useState(1); // index into SPEED_OPTIONS
  const [simState, setSimState] = useState('idle'); // idle | running | paused | done
  const [edgeServers, setEdgeServers] = useState([]);
  const [cloudServers, setCloudServers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [allResults, setAllResults] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [allocatedResults, setAllocatedResults] = useState([]);
  const [serverLoads, setServerLoads] = useState({});
  const [log, setLog] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [error, setError] = useState(null);

  const intervalRef = useRef(null);
  const logEndRef = useRef(null);
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    loadInfrastructure();
  }, [tasksVersion, edgeServersVersion, cloudServersVersion]);

  useEffect(() => {
    if (logEndRef.current) logEndRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [log]);

  const loadInfrastructure = async () => {
    const seq = ++fetchSeqRef.current;
    try {
      const [eRes, cRes, tRes] = await Promise.all([getEdgeServers(), getCloudServers(), getTasks()]);
      if (seq !== fetchSeqRef.current) return;
      setEdgeServers(eRes.data);
      setCloudServers(cRes.data);
      setTasks(tRes.data);
    } catch (err) { console.error(err); }
  };

  const startSimulation = async () => {
    setError(null);
    setSimState('running');
    setAllocatedResults([]);
    setServerLoads({});
    setLog([]);
    setCurrentIdx(0);
    setSummaryData(null);

    try {
      const payload = { algorithm, popSize: 100, generations: 150, crossoverRate: 0.85, mutationRate: 0.05, weightLatency: 0.4, weightEnergy: 0.3, weightCost: 0.3, seed: 42 };
      const res = await runScheduler(payload);
      notifySchedulerResultsChanged({
        workloadVersion: res.data.workloadVersion,
        serverVersion: res.data.serverVersion,
        taskCount: res.data.taskCount,
      });
      const results = res.data.results || [];
      setAllResults(results);
      setSummaryData({
        totalLatency: res.data.totalLatency,
        totalEnergy: res.data.totalEnergy,
        totalCost: res.data.totalCost,
        avgUtil: res.data.averageUtilization,
        execMs: res.data.executionTimeMs,
        workloadVersion: res.data.workloadVersion,
        serverVersion: res.data.serverVersion,
      });
      // Start ticking
      beginTicking(results, 0);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Scheduler failed');
      setSimState('idle');
    }
  };

  const beginTicking = (results, startFrom) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    let idx = startFrom;
    const tick = () => {
      if (idx >= results.length) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        setSimState('done');
        return;
      }
      const r = results[idx];
      setCurrentIdx(idx + 1);
      setAllocatedResults(prev => [...prev, r]);
      setLog(prev => [...prev, `${r.taskId} → ${r.allocatedServerName} (${r.serverType}) — latency: ${r.latency?.toFixed(1)}ms, energy: ${r.energy?.toFixed(2)}J, cost: $${r.cost?.toFixed(4)}`]);
      setServerLoads(prev => {
        const key = r.allocatedServerId || r.allocatedServerName;
        const existing = prev[key] || { count: 0, name: r.allocatedServerName, type: r.serverType };
        return { ...prev, [key]: { ...existing, count: existing.count + 1 } };
      });
      idx++;
    };
    intervalRef.current = setInterval(tick, SPEED_OPTIONS[speed].ms);
  };

  const pauseSimulation = () => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    setSimState('paused');
  };

  const resumeSimulation = () => {
    setSimState('running');
    beginTicking(allResults, currentIdx);
  };

  const resetSimulation = () => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    setSimState('idle');
    setAllResults([]);
    setAllocatedResults([]);
    setServerLoads({});
    setLog([]);
    setCurrentIdx(0);
    setSummaryData(null);
    setError(null);
  };

  // Change speed mid-simulation
  useEffect(() => {
    if (simState === 'running' && allResults.length > 0) {
      beginTicking(allResults, currentIdx);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speed]);

  const totalTasks = allResults.length || tasks.length;
  const progress = totalTasks > 0 ? ((currentIdx / totalTasks) * 100).toFixed(0) : 0;

  const getServerLoad = (serverId, serverName) => {
    const byId = serverId ? (serverLoads[serverId]?.count || 0) : 0;
    const byName = serverName ? (serverLoads[serverName]?.count || 0) : 0;
    return Math.max(byId, byName);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-6 rounded-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#3D2C1F] flex items-center gap-2">
              <Radio className="w-6 h-6 text-[#8B5E3C]" /> Live Simulation
            </h2>
            <p className="text-[#8B7B6B] text-sm mt-1">Watch tasks being allocated to servers in real time.</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {/* Algorithm mini-select */}
            <select value={algorithm} onChange={(e) => setAlgorithm(e.target.value)} disabled={simState !== 'idle'}
              className="px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#E8DFD4] text-sm text-[#3D2C1F] focus:outline-none focus:border-[#8B5E3C] disabled:opacity-50">
              <option value="NSGA_II">NSGA-II</option>
              <option value="ENHANCED_NSGA2">Enhanced NSGA-II</option>
              <option value="RANDOM">Random</option>
              <option value="ROUND_ROBIN">Round Robin</option>
              <option value="WEIGHTED_SUM">Weighted Sum</option>
            </select>
            {/* Speed control */}
            <div className="flex items-center gap-1 bg-[#F5EFE6] rounded-xl p-1 border border-[#E8DFD4]">
              {SPEED_OPTIONS.map((opt, i) => (
                <button key={opt.label} onClick={() => setSpeed(i)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${speed === i ? 'bg-[#8B5E3C] text-white shadow-sm' : 'text-[#8B7B6B] hover:text-[#3D2C1F]'}`}>
                  {opt.label}
                </button>
              ))}
            </div>
            {/* Control buttons */}
            {simState === 'idle' && (
              <button onClick={startSimulation}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5E3C] hover:bg-[#A9754A] text-white font-bold text-sm shadow-lg shadow-[#8B5E3C]/20 transition-all">
                <Play className="w-4 h-4 fill-current" /> Start Simulation
              </button>
            )}
            {simState === 'running' && (
              <button onClick={pauseSimulation}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C4956A] hover:bg-[#A9754A] text-white font-bold text-sm transition-all">
                <Pause className="w-4 h-4" /> Pause
              </button>
            )}
            {simState === 'paused' && (
              <button onClick={resumeSimulation}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5E3C] hover:bg-[#A9754A] text-white font-bold text-sm transition-all">
                <Play className="w-4 h-4 fill-current" /> Resume
              </button>
            )}
            {(simState === 'paused' || simState === 'done') && (
              <button onClick={resetSimulation}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F5EFE6] hover:bg-[#EDE6DB] text-[#6B5C4F] border border-[#E8DFD4] text-sm font-bold transition-all">
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
            )}
          </div>
        </div>

        {/* Progress bar */}
        {(simState !== 'idle') && (
          <div className="mt-4">
            <div className="flex justify-between text-xs text-[#6B5C4F] mb-1">
              <span>{simState === 'done' ? 'Allocation Complete!' : `Allocating... ${currentIdx} / ${totalTasks} tasks`}</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-3 bg-[#F5EFE6] rounded-full overflow-hidden border border-[#E8DFD4]">
              <div className="h-full rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progress}%`, background: simState === 'done' ? '#6B8E5A' : 'linear-gradient(90deg, #8B5E3C, #C4956A)' }} />
            </div>
          </div>
        )}
      </div>

      {error && <div className="glass-panel p-4 rounded-xl bg-red-50 border border-red-200 text-red-500 text-sm">{error}</div>}

      {/* Three-column layout: Task Queue | Edge Servers | Cloud Servers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Task Queue */}
        <div className="glass-panel p-4 rounded-2xl">
          <h3 className="text-sm font-bold text-[#3D2C1F] mb-3 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#8B5E3C]" /> Task Queue
            <span className="ml-auto text-xs font-mono text-[#8B7B6B]">
              {simState === 'idle' ? tasks.length : Math.max(0, totalTasks - currentIdx)} pending
            </span>
          </h3>
          <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
            {(simState === 'idle' ? tasks.slice(0, 30) : allResults.slice(currentIdx, currentIdx + 20)).map((t, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs">
                <div className="w-2 h-2 rounded-full bg-[#C4956A] animate-pulse" />
                <span className="font-mono font-bold text-[#8B5E3C]">{t.taskId}</span>
              </div>
            ))}
            {(simState === 'idle' ? tasks.length : totalTasks - currentIdx) > 20 && (
              <div className="text-center text-xs text-[#8B7B6B] py-2">
                +{(simState === 'idle' ? tasks.length : totalTasks - currentIdx) - 20} more tasks...
              </div>
            )}
          </div>
        </div>

        {/* Edge Servers */}
        <div className="glass-panel p-4 rounded-2xl">
          <h3 className="text-sm font-bold text-[#3D2C1F] mb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-[#6B8E5A]" /> Edge Servers
          </h3>
          <div className="space-y-3">
            {edgeServers.length === 0 ? (
              <div className="text-xs text-[#8B7B6B] text-center py-4">No edge servers configured</div>
            ) : edgeServers.map((s) => {
              const load = getServerLoad(s.id, s.name);
              const loadPct = totalTasks > 0 ? Math.min((load / totalTasks) * 100 * edgeServers.length * 2, 100) : 0;
              return (
                <div key={s.id} className="glass-card p-3 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#3D2C1F]">{s.name}</span>
                    <span className="text-[10px] font-mono text-[#8B7B6B]">{load} tasks</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[10px] text-[#8B7B6B]">
                      <span className="w-8">CPU</span>
                      <div className="flex-1 h-2 bg-[#F5EFE6] rounded-full overflow-hidden">
                        <div className="h-full bg-[#6B8E5A] rounded-full transition-all duration-500" style={{ width: `${loadPct}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-[#8B7B6B]">
                      <span className="w-8">RAM</span>
                      <div className="flex-1 h-2 bg-[#F5EFE6] rounded-full overflow-hidden">
                        <div className="h-full bg-[#8B5E3C] rounded-full transition-all duration-500" style={{ width: `${loadPct * 0.8}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cloud Servers */}
        <div className="glass-panel p-4 rounded-2xl">
          <h3 className="text-sm font-bold text-[#3D2C1F] mb-3 flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#A9754A]" /> Cloud Servers
          </h3>
          <div className="space-y-3">
            {cloudServers.length === 0 ? (
              <div className="text-xs text-[#8B7B6B] text-center py-4">No cloud servers configured</div>
            ) : cloudServers.map((s) => {
              const load = getServerLoad(s.id, s.name);
              const loadPct = totalTasks > 0 ? Math.min((load / totalTasks) * 100 * cloudServers.length * 2, 100) : 0;
              return (
                <div key={s.id} className="glass-card p-3 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#3D2C1F]">{s.name}</span>
                    <span className="text-[10px] font-mono text-[#8B7B6B]">{load} tasks</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[10px] text-[#8B7B6B]">
                      <span className="w-8">CPU</span>
                      <div className="flex-1 h-2 bg-[#F5EFE6] rounded-full overflow-hidden">
                        <div className="h-full bg-[#A9754A] rounded-full transition-all duration-500" style={{ width: `${loadPct}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-[#8B7B6B]">
                      <span className="w-8">RAM</span>
                      <div className="flex-1 h-2 bg-[#F5EFE6] rounded-full overflow-hidden">
                        <div className="h-full bg-[#C4956A] rounded-full transition-all duration-500" style={{ width: `${loadPct * 0.8}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Log */}
      <div className="glass-panel p-4 rounded-2xl">
        <h3 className="text-sm font-bold text-[#3D2C1F] mb-3 flex items-center gap-2">
          <ArrowRight className="w-4 h-4 text-[#8B5E3C]" /> Allocation Log
        </h3>
        <div className="bg-[#FAF6F0] border border-[#E8DFD4] rounded-xl p-3 max-h-[200px] overflow-y-auto font-mono text-[11px] text-[#6B5C4F] space-y-0.5">
          {log.length === 0 ? (
            <div className="text-[#8B7B6B] text-center py-4">Waiting for simulation to start...</div>
          ) : log.map((entry, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-[#C4956A] font-bold shrink-0">[{String(i + 1).padStart(4, '0')}]</span>
              <span>{entry}</span>
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      </div>

      {/* Final Summary (shown when done) */}
      {simState === 'done' && summaryData && (
        <div className="glass-panel p-6 rounded-2xl border border-[#6B8E5A]/30">
          <div className="flex items-center gap-2 text-[#6B8E5A] font-bold text-sm mb-4 flex-wrap">
            <CheckCircle2 className="w-5 h-5" /> Simulation Complete — {allocatedResults.length} Tasks Allocated
            {workloadMetadata && summaryData.workloadVersion != null && (
              summaryData.workloadVersion !== workloadMetadata.workloadVersion ||
              summaryData.serverVersion !== workloadMetadata.serverVersion
            ) && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                Outdated – Workload Changed
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
            <div className="glass-card p-3 rounded-xl text-center">
              <div className="text-xs text-[#8B7B6B]">Total Latency</div>
              <div className="text-lg font-bold text-[#8B5E3C]">{summaryData.totalLatency.toFixed(2)} ms</div>
            </div>
            <div className="glass-card p-3 rounded-xl text-center">
              <div className="text-xs text-[#8B7B6B]">Total Energy</div>
              <div className="text-lg font-bold text-[#C4956A]">{summaryData.totalEnergy.toFixed(2)} J</div>
            </div>
            <div className="glass-card p-3 rounded-xl text-center">
              <div className="text-xs text-[#8B7B6B]">Total Cost</div>
              <div className="text-lg font-bold text-[#6B8E5A]">${summaryData.totalCost.toFixed(4)}</div>
            </div>
            <div className="glass-card p-3 rounded-xl text-center">
              <div className="text-xs text-[#8B7B6B]">Avg Utilization</div>
              <div className="text-lg font-bold text-[#7B6B5A]">{summaryData.avgUtil.toFixed(1)}%</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setActiveTab('scheduler')}
              className="px-4 py-2 rounded-xl bg-[#F5EFE6] hover:bg-[#EDE6DB] text-[#6B5C4F] border border-[#E8DFD4] text-sm font-bold">
              View Full Results →
            </button>
            <button onClick={() => setActiveTab('analytics')}
              className="px-4 py-2 rounded-xl bg-[#8B5E3C] hover:bg-[#A9754A] text-white text-sm font-bold">
              View Analytics →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
