import React, { useEffect, useRef, useState } from 'react';
import { Play, Sliders, CheckCircle2, Clock, Zap, DollarSign, Cpu, Activity } from 'lucide-react';
import { runScheduler, getTasks, getEdgeServers, getCloudServers } from '../api/client';
import usePersistedState from '../hooks/usePersistedState';
import { useDataSync } from '../context/DataSyncContext';

export default function SchedulerView({ setActiveTab }) {
  const { tasksVersion, edgeServersVersion, cloudServersVersion, workloadMetadata, notifySchedulerResultsChanged } = useDataSync();
  const [envInfo, setEnvInfo] = useState({ taskCount: 0, edgeCount: 0, cloudCount: 0, totalEdgeCpu: 0 });
  const envSeqRef = useRef(0);

  useEffect(() => {
    const seq = ++envSeqRef.current;
    Promise.allSettled([getTasks(), getEdgeServers(), getCloudServers()]).then(([tRes, eRes, cRes]) => {
      if (seq !== envSeqRef.current) return;
      const tasks = tRes.status === 'fulfilled' ? tRes.value.data : [];
      const edges = eRes.status === 'fulfilled' ? eRes.value.data : [];
      const clouds = cRes.status === 'fulfilled' ? cRes.value.data : [];
      const totalEdgeCpu = edges.reduce((sum, s) => sum + (s.cpu || 0), 0);
      setEnvInfo({
        taskCount: workloadMetadata ? workloadMetadata.taskCount : tasks.length,
        edgeCount: workloadMetadata ? workloadMetadata.edgeCount : edges.length,
        cloudCount: workloadMetadata ? workloadMetadata.cloudCount : clouds.length,
        totalEdgeCpu: Number(totalEdgeCpu.toFixed(1)),
      });
    });
  }, [tasksVersion, edgeServersVersion, cloudServersVersion, workloadMetadata]);
  const [algorithm, setAlgorithm] = usePersistedState('sched_algorithm', 'NSGA_II');
  const [popSize, setPopSize] = usePersistedState('sched_popSize', 100);
  const [generations, setGenerations] = usePersistedState('sched_generations', 150);
  const [crossoverRate, setCrossoverRate] = usePersistedState('sched_crossoverRate', 0.85);
  const [mutationRate, setMutationRate] = usePersistedState('sched_mutationRate', 0.05);

  const [weightLatency, setWeightLatency] = usePersistedState('sched_weightLatency', 0.4);
  const [weightEnergy, setWeightEnergy] = usePersistedState('sched_weightEnergy', 0.3);
  const [weightCost, setWeightCost] = usePersistedState('sched_weightCost', 0.3);

  // CA-NSGA-II enhanced settings
  const [reuseFraction, setReuseFraction] = usePersistedState('sched_reuseFraction', 0.3);
  const [adaptiveMutationEnabled, setAdaptiveMutationEnabled] = usePersistedState('sched_adaptiveMutation', true);
  const [minMutationRate, setMinMutationRate] = usePersistedState('sched_minMutationRate', 0.01);
  const [maxMutationRate, setMaxMutationRate] = usePersistedState('sched_maxMutationRate', 0.2);
  // Dynamic scenario
  const [scenario, setScenario] = usePersistedState('sched_scenario', 'STATIC');
  const [workloadSurgeCount, setWorkloadSurgeCount] = usePersistedState('sched_workloadSurge', 20);
  const [capacityScaleFactor, setCapacityScaleFactor] = usePersistedState('sched_capacityScale', 0.5);
  const [failedServerIds, setFailedServerIds] = usePersistedState('sched_failedServerIds', '');

  const [loading, setLoading] = useState(false);
  const [scheduleResponse, setScheduleResponse] = usePersistedState('sched_response', null);
  const [errorMsg, setErrorMsg] = useState(null);

  const handleRun = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload = {
        algorithm, popSize, generations, crossoverRate, mutationRate,
        weightLatency, weightEnergy, weightCost, seed: 42,
        reuseFraction, adaptiveMutationEnabled, minMutationRate, maxMutationRate,
        scenario, workloadSurgeCount, capacityScaleFactor,
        failedServerIds: failedServerIds.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const res = await runScheduler(payload);
      setScheduleResponse(res.data);
      notifySchedulerResultsChanged({
        workloadVersion: res.data.workloadVersion,
        serverVersion: res.data.serverVersion,
        taskCount: res.data.taskCount,
      });
    } catch (err) {
      console.error("Scheduler run error:", err);
      setErrorMsg(err.response?.data?.message || err.message || "Scheduler execution failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Algorithm Selection & Controls */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <h3 className="text-lg font-bold text-[#3D2C1F] flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#8B5E3C]" /> Algorithm & Parameters
            </h3>

            <div>
              <label className="block text-xs font-semibold text-[#6B5C4F] uppercase tracking-wider mb-2">Scheduler Algorithm</label>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { id: 'NSGA_II', name: 'NSGA-II (Multi-Objective)', desc: 'True Pareto-Optimal Genetic Sorter' },
                  { id: 'ENHANCED_NSGA2', name: 'Enhanced NSGA-II (CA-NSGA-II)', desc: 'Change-Aware Warm-Start + Repair' },
                  { id: 'RANDOM', name: 'Random Allocation', desc: 'Uniform Random Server Selection' },
                  { id: 'ROUND_ROBIN', name: 'Round Robin', desc: 'Sequential Cyclical Assignment' },
                  { id: 'WEIGHTED_SUM', name: 'Weighted Sum (Single Obj)', desc: 'Classic Weighted Scalar Critique' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setAlgorithm(item.id)}
                    className={`p-3 rounded-xl text-left border transition-all ${
                      algorithm === item.id
                        ? 'bg-[#8B5E3C]/10 border-[#8B5E3C]/40 text-[#3D2C1F] shadow-sm'
                        : 'bg-[#FAF6F0] border-[#E8DFD4] text-[#8B7B6B] hover:border-[#C4956A]'
                    }`}
                  >
                    <div className="text-sm font-bold">{item.name}</div>
                    <div className="text-xs text-[#8B7B6B] mt-0.5">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {algorithm === 'NSGA_II' && (
              <div className="space-y-3 pt-3 border-t border-[#E8DFD4]">
                <div className="text-xs font-semibold text-[#8B5E3C] uppercase tracking-wider">NSGA-II Tuning</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Pop Size</label>
                    <input type="number" value={popSize} onChange={(e) => setPopSize(parseInt(e.target.value) || 100)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Generations</label>
                    <input type="number" value={generations} onChange={(e) => setGenerations(parseInt(e.target.value) || 150)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Crossover Rate</label>
                    <input type="number" step="0.05" value={crossoverRate} onChange={(e) => setCrossoverRate(parseFloat(e.target.value) || 0.85)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Mutation Rate</label>
                    <input type="number" step="0.01" value={mutationRate} onChange={(e) => setMutationRate(parseFloat(e.target.value) || 0.05)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                </div>
              </div>
            )}

            {algorithm === 'ENHANCED_NSGA2' && (
              <div className="space-y-3 pt-3 border-t border-[#E8DFD4]">
                <div className="text-xs font-semibold text-[#8B5E3C] uppercase tracking-wider">CA-NSGA-II Tuning</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Pop Size</label>
                    <input type="number" value={popSize} onChange={(e) => setPopSize(parseInt(e.target.value) || 100)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Generations</label>
                    <input type="number" value={generations} onChange={(e) => setGenerations(parseInt(e.target.value) || 150)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-[#6B5C4F] mb-1"><span>Warm-start reuse fraction</span> <span>{reuseFraction}</span></div>
                  <input type="range" min="0" max="1" step="0.05" value={reuseFraction} onChange={(e) => setReuseFraction(parseFloat(e.target.value))} className="w-full accent-[#8B5E3C]" />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#6B5C4F] font-medium">
                  <input type="checkbox" checked={adaptiveMutationEnabled} onChange={(e) => setAdaptiveMutationEnabled(e.target.checked)} className="accent-[#8B5E3C]" />
                  Diversity-aware adaptive mutation
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Min mutation</label>
                    <input type="number" step="0.01" value={minMutationRate} onChange={(e) => setMinMutationRate(parseFloat(e.target.value) || 0.01)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Max mutation</label>
                    <input type="number" step="0.01" value={maxMutationRate} onChange={(e) => setMaxMutationRate(parseFloat(e.target.value) || 0.2)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                </div>
                <div className="text-xs font-semibold text-[#8B5E3C] uppercase tracking-wider pt-2">Dynamic Scenario</div>
                <select value={scenario} onChange={(e) => setScenario(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]">
                  <option value="STATIC">Static (no change)</option>
                  <option value="WORKLOAD_SURGE">Workload surge</option>
                  <option value="EDGE_FAILURE">Edge-node failure</option>
                  <option value="CAPACITY_CHANGE">Resource-capacity change</option>
                </select>
                {scenario === 'WORKLOAD_SURGE' && (
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Extra tasks</label>
                    <input type="number" value={workloadSurgeCount} onChange={(e) => setWorkloadSurgeCount(parseInt(e.target.value) || 20)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                )}
                {scenario === 'EDGE_FAILURE' && (
                  <div>
                    <label className="block text-[11px] text-[#8B7B6B]">Failed server id/name, comma-separated (blank = first edge node)</label>
                    <input type="text" value={failedServerIds} onChange={(e) => setFailedServerIds(e.target.value)} placeholder="e.g. Edge-Node-Alpha"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
                  </div>
                )}
                {scenario === 'CAPACITY_CHANGE' && (
                  <div>
                    <div className="flex justify-between text-xs text-[#6B5C4F] mb-1"><span>Edge capacity scale</span> <span>x{capacityScaleFactor}</span></div>
                    <input type="range" min="0.1" max="2" step="0.1" value={capacityScaleFactor} onChange={(e) => setCapacityScaleFactor(parseFloat(e.target.value))} className="w-full accent-[#8B5E3C]" />
                  </div>
                )}
              </div>
            )}

            {algorithm === 'WEIGHTED_SUM' && (              <div className="space-y-3 pt-3 border-t border-[#E8DFD4]">
                <div className="text-xs font-semibold text-[#8B5E3C] uppercase tracking-wider">Scalar Weights</div>
                <div>
                  <div className="flex justify-between text-xs text-[#6B5C4F] mb-1"><span>Latency Weight (W_L)</span> <span>{weightLatency}</span></div>
                  <input type="range" min="0" max="1" step="0.1" value={weightLatency} onChange={(e) => setWeightLatency(parseFloat(e.target.value))} className="w-full accent-[#8B5E3C]" />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-[#6B5C4F] mb-1"><span>Energy Weight (W_E)</span> <span>{weightEnergy}</span></div>
                  <input type="range" min="0" max="1" step="0.1" value={weightEnergy} onChange={(e) => setWeightEnergy(parseFloat(e.target.value))} className="w-full accent-[#C4956A]" />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-[#6B5C4F] mb-1"><span>Cost Weight (W_C)</span> <span>{weightCost}</span></div>
                  <input type="range" min="0" max="1" step="0.1" value={weightCost} onChange={(e) => setWeightCost(parseFloat(e.target.value))} className="w-full accent-[#6B8E5A]" />
                </div>
              </div>
            )}

            <div className="p-3 rounded-xl bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#6B5C4F] flex flex-wrap items-center justify-between gap-2">
              <span><strong>Workload:</strong> {envInfo.taskCount} tasks</span>
              <span><strong>Edge:</strong> {envInfo.edgeCount} ({envInfo.totalEdgeCpu} GHz)</span>
              <span><strong>Cloud:</strong> {envInfo.cloudCount}</span>
            </div>
            {envInfo.taskCount === 0 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs">
                Workload is empty (0 tasks). Generate or upload tasks before executing.
              </div>
            )}

            <button onClick={handleRun} disabled={loading || envInfo.taskCount === 0}
              className={`w-full py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-lg ${
                loading ? 'bg-[#E8DFD4] text-[#8B7B6B] cursor-not-allowed' : 'bg-[#8B5E3C] hover:bg-[#A9754A] text-white shadow-[#8B5E3C]/20'
              }`}>
              {loading ? (<><Activity className="w-4 h-4 animate-spin text-[#8B5E3C]" /> Optimization Running...</>) : (<><Play className="w-4 h-4 fill-current" /> Execute {algorithm} Scheduler</>)}
            </button>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-500 text-xs">{errorMsg}</div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-2 space-y-6">
          {!scheduleResponse ? (
            <div className="glass-panel p-12 rounded-2xl text-center space-y-3">
              <Cpu className="w-12 h-12 text-[#D4C4B0] mx-auto animate-pulse" />
              <h4 className="text-lg font-bold text-[#3D2C1F]">Ready to Execute Scheduler</h4>
              <p className="text-[#8B7B6B] text-sm max-w-md mx-auto">
                Select your desired optimization algorithm on the left panel and click "Execute Scheduler" to run resource allocation.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="glass-panel p-5 rounded-2xl border border-[#8B5E3C]/20">
                <div className="flex items-center justify-between border-b border-[#E8DFD4] pb-3 mb-4 flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-[#6B8E5A] font-bold text-sm flex-wrap">
                    <CheckCircle2 className="w-5 h-5" /> Optimization Completed Successfully
                    {workloadMetadata && scheduleResponse.workloadVersion != null && (
                      scheduleResponse.workloadVersion !== workloadMetadata.workloadVersion ||
                      scheduleResponse.serverVersion !== workloadMetadata.serverVersion ||
                      (scheduleResponse.taskCount != null && scheduleResponse.taskCount !== workloadMetadata.taskCount)
                    ) && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                        Outdated – Workload Changed
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono bg-[#8B5E3C]/10 text-[#8B5E3C] px-3 py-1 rounded-full border border-[#8B5E3C]/30 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Wall-clock: {scheduleResponse.executionTimeMs} ms
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="glass-card p-3 rounded-xl text-center">
                    <div className="text-xs text-[#8B7B6B]">Total Latency</div>
                    <div className="text-lg font-bold text-[#8B5E3C]">{scheduleResponse.totalLatency.toFixed(2)} ms</div>
                  </div>
                  <div className="glass-card p-3 rounded-xl text-center">
                    <div className="text-xs text-[#8B7B6B]">Total Energy</div>
                    <div className="text-lg font-bold text-[#C4956A]">{scheduleResponse.totalEnergy.toFixed(2)} J</div>
                  </div>
                  <div className="glass-card p-3 rounded-xl text-center">
                    <div className="text-xs text-[#8B7B6B]">Total Cost</div>
                    <div className="text-lg font-bold text-[#6B8E5A]">${scheduleResponse.totalCost.toFixed(4)}</div>
                  </div>
                  <div className="glass-card p-3 rounded-xl text-center">
                    <div className="text-xs text-[#8B7B6B]">Avg Utilization</div>
                    <div className="text-lg font-bold text-[#7B6B5A]">{scheduleResponse.averageUtilization.toFixed(1)}%</div>
                  </div>
                </div>
                {scheduleResponse.changeSeverity && (
                  <div className="mt-4 p-4 rounded-xl bg-[#F5EFE6] border border-[#E8DFD4] space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#3D2C1F]">Change severity:</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        scheduleResponse.changeSeverity === 'SEVERE'
                          ? 'bg-red-50 text-red-600 border-red-200'
                          : scheduleResponse.changeSeverity === 'MODERATE'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-[#6B8E5A]/10 text-[#6B8E5A] border-[#6B8E5A]/30'
                      }`}>{scheduleResponse.changeSeverity}</span>
                      <span className="text-[11px] text-[#8B7B6B]">Reused {scheduleResponse.reusedCount} · Repaired {scheduleResponse.repairedCount} · Unrepaired {scheduleResponse.unrepairedCount} · Migrations {scheduleResponse.migrations}</span>
                    </div>
                    {scheduleResponse.changeDescription && (
                      <div className="text-[11px] text-[#8B7B6B]">{scheduleResponse.changeDescription}</div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                      <div className="bg-[#FAF6F0] rounded-lg p-2"><div className="text-[10px] text-[#8B7B6B]">Infeasible</div><div className="text-sm font-bold text-[#3D2C1F]">{scheduleResponse.infeasibleCount}</div></div>
                      <div className="bg-[#FAF6F0] rounded-lg p-2"><div className="text-[10px] text-[#8B7B6B]">Deadline violations</div><div className="text-sm font-bold text-[#3D2C1F]">{scheduleResponse.deadlineViolations}</div></div>
                      <div className="bg-[#FAF6F0] rounded-lg p-2"><div className="text-[10px] text-[#8B7B6B]">Load imbalance</div><div className="text-sm font-bold text-[#3D2C1F]">{scheduleResponse.loadImbalance?.toFixed(3)}</div></div>
                      <div className="bg-[#FAF6F0] rounded-lg p-2"><div className="text-[10px] text-[#8B7B6B]">Mutation used</div><div className="text-sm font-bold text-[#3D2C1F]">{scheduleResponse.mutationRateUsed?.toFixed(3)}</div></div>
                    </div>
                  </div>
                )}
              </div>

              <div className="glass-panel rounded-2xl overflow-hidden max-h-[420px] overflow-y-auto">
                <div className="p-4 bg-[#F5EFE6] font-bold text-sm text-[#3D2C1F] border-b border-[#E8DFD4] flex justify-between items-center">
                  <span>Task-to-Server Recommended Allocations ({scheduleResponse.results.length} Tasks)</span>
                  <button onClick={() => setActiveTab('analytics')} className="text-xs text-[#8B5E3C] hover:underline font-semibold">
                    View Pareto Front Scatter & Analytics →
                  </button>
                </div>
                <table className="w-full text-left text-xs text-[#6B5C4F]">
                  <thead className="bg-[#F5EFE6] text-[#8B7B6B] border-b border-[#E8DFD4] sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5">Task ID</th>
                      <th className="px-4 py-2.5">Allocated Server</th>
                      <th className="px-4 py-2.5">Server Type</th>
                      <th className="px-4 py-2.5">Latency</th>
                      <th className="px-4 py-2.5">Energy</th>
                      <th className="px-4 py-2.5">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DFD4]">
                    {scheduleResponse.results.slice(0, 100).map((r, idx) => (
                      <tr key={idx} className="hover:bg-[#F5EFE6] font-mono">
                        <td className="px-4 py-2 font-bold text-[#8B5E3C]">{r.taskId}</td>
                        <td className="px-4 py-2 text-[#3D2C1F]">{r.allocatedServerName}</td>
                        <td className="px-4 py-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            r.serverType === 'EDGE'
                              ? 'bg-[#6B8E5A]/15 text-[#6B8E5A] border border-[#6B8E5A]/30'
                              : 'bg-[#A9754A]/15 text-[#A9754A] border border-[#A9754A]/30'
                          }`}>{r.serverType}</span>
                        </td>
                        <td className="px-4 py-2">{r.latency?.toFixed(2)} ms</td>
                        <td className="px-4 py-2">{r.energy?.toFixed(2)} J</td>
                        <td className="px-4 py-2">${r.cost?.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
