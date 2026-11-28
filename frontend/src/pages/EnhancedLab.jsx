import React, { useEffect, useRef, useState } from 'react';
import { FlaskConical, Play, Activity, Award, GitCompare } from 'lucide-react';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { compareStandardVsEnhanced, getTasks, getEdgeServers, getCloudServers } from '../api/client';
import usePersistedState from '../hooks/usePersistedState';
import { useDataSync } from '../context/DataSyncContext';

export default function EnhancedLab() {
  const { tasksVersion, edgeServersVersion, cloudServersVersion, workloadMetadata } = useDataSync();
  const [envInfo, setEnvInfo] = useState({ taskCount: 0, serverCount: 0 });
  const envSeqRef = useRef(0);

  useEffect(() => {
    if (workloadMetadata) {
      setEnvInfo({ taskCount: workloadMetadata.taskCount, serverCount: workloadMetadata.serverCount });
      return;
    }
    const seq = ++envSeqRef.current;
    Promise.allSettled([getTasks(), getEdgeServers(), getCloudServers()]).then(([tRes, eRes, cRes]) => {
      if (seq !== envSeqRef.current) return;
      const tasks = tRes.status === 'fulfilled' ? tRes.value.data : [];
      const edges = eRes.status === 'fulfilled' ? eRes.value.data : [];
      const clouds = cRes.status === 'fulfilled' ? cRes.value.data : [];
      setEnvInfo({ taskCount: tasks.length, serverCount: edges.length + clouds.length });
    });
  }, [tasksVersion, edgeServersVersion, cloudServersVersion, workloadMetadata]);
  const [popSize, setPopSize] = usePersistedState('elab_popSize', 100);
  const [generations, setGenerations] = usePersistedState('elab_generations', 150);
  const [reuseFraction, setReuseFraction] = usePersistedState('elab_reuseFraction', 0.3);
  const [adaptiveMutationEnabled, setAdaptiveMutationEnabled] = usePersistedState('elab_adaptiveMutation', true);
  const [scenario, setScenario] = usePersistedState('elab_scenario', 'EDGE_FAILURE');
  const [workloadSurgeCount, setWorkloadSurgeCount] = usePersistedState('elab_workloadSurge', 20);
  const [capacityScaleFactor, setCapacityScaleFactor] = usePersistedState('elab_capacityScale', 0.5);
  const [failedServerIds, setFailedServerIds] = usePersistedState('elab_failedServerIds', '');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = usePersistedState('elab_result', null);
  const [errorMsg, setErrorMsg] = useState(null);

  const handleRun = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload = {
        algorithm: 'NSGA_II', popSize, generations, crossoverRate: 0.85, mutationRate: 0.05,
        weightLatency: 0.4, weightEnergy: 0.3, weightCost: 0.3, seed: 42,
        reuseFraction, adaptiveMutationEnabled, minMutationRate: 0.01, maxMutationRate: 0.2,
        mildThreshold: 0.1, severeThreshold: 0.35,
        scenario, workloadSurgeCount, capacityScaleFactor,
        failedServerIds: failedServerIds.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const res = await compareStandardVsEnhanced(payload);
      setResult(res.data);
    } catch (err) {
      console.error('Standard vs Enhanced error:', err);
      setErrorMsg(err.response?.data?.message || err.message || 'Comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  const stdPoints = (result?.standardFront || []).map((p) => ({ x: p.latency, y: p.energy, cost: p.cost }));
  const enhPoints = (result?.enhancedFront || []).map((p) => ({ x: p.latency, y: p.energy, cost: p.cost }));

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 rounded-2xl">
        <h2 className="text-2xl font-bold text-[#3D2C1F] flex items-center gap-2">
          <FlaskConical className="w-6 h-6 text-[#8B5E3C]" /> Enhanced Lab — Standard vs CA-NSGA-II
        </h2>
        <p className="text-[#8B7B6B] text-sm mt-1">
          Both algorithms run on the same workload, resources, constraints and evaluation budget.
          Standard NSGA-II re-optimises from a cold start; CA-NSGA-II warm-starts from the pre-change solution with feasibility repair and adaptive mutation.
          <span className="ml-2 text-xs font-mono text-[#6B5C4F]">({envInfo.taskCount} tasks, {envInfo.serverCount} servers)</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <h3 className="text-sm font-bold text-[#3D2C1F]">Experiment Configuration</h3>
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
            <div className="flex justify-between text-xs text-[#6B5C4F] mb-1"><span>Reuse fraction</span> <span>{reuseFraction}</span></div>
            <input type="range" min="0" max="1" step="0.05" value={reuseFraction} onChange={(e) => setReuseFraction(parseFloat(e.target.value))} className="w-full accent-[#8B5E3C]" />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#6B5C4F] font-medium">
            <input type="checkbox" checked={adaptiveMutationEnabled} onChange={(e) => setAdaptiveMutationEnabled(e.target.checked)} className="accent-[#8B5E3C]" />
            Adaptive mutation
          </label>
          <div>
            <label className="block text-[11px] text-[#8B7B6B] mb-1">Dynamic scenario</label>
            <select value={scenario} onChange={(e) => setScenario(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]">
              <option value="STATIC">Static (no change)</option>
              <option value="WORKLOAD_SURGE">Workload surge</option>
              <option value="EDGE_FAILURE">Edge-node failure</option>
              <option value="CAPACITY_CHANGE">Resource-capacity change</option>
            </select>
          </div>
          {scenario === 'WORKLOAD_SURGE' && (
            <div>
              <label className="block text-[11px] text-[#8B7B6B]">Extra tasks</label>
              <input type="number" value={workloadSurgeCount} onChange={(e) => setWorkloadSurgeCount(parseInt(e.target.value) || 20)}
                className="w-full px-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F]" />
            </div>
          )}
          {scenario === 'EDGE_FAILURE' && (
            <div>
              <label className="block text-[11px] text-[#8B7B6B]">Failed server id/name (blank = first edge node)</label>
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
          <button onClick={handleRun} disabled={loading}
            className={`w-full py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-lg ${
              loading ? 'bg-[#E8DFD4] text-[#8B7B6B] cursor-not-allowed' : 'bg-[#8B5E3C] hover:bg-[#A9754A] text-white shadow-[#8B5E3C]/20'
            }`}>
            {loading ? (<><Activity className="w-4 h-4 animate-spin" /> Running both algorithms...</>) : (<><Play className="w-4 h-4 fill-current" /> Run Standard vs Enhanced</>)}
          </button>
          {errorMsg && (<div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-500 text-xs">{errorMsg}</div>)}
        </div>

        <div className="lg:col-span-2 space-y-6">
          {!result ? (
            <div className="glass-panel p-12 rounded-2xl text-center space-y-3">
              <GitCompare className="w-12 h-12 text-[#D4C4B0] mx-auto" />
              <h4 className="text-lg font-bold text-[#3D2C1F]">No experiment yet</h4>
              <p className="text-[#8B7B6B] text-sm max-w-md mx-auto">Configure the experiment on the left and run a head-to-head comparison under a dynamic scenario.</p>
            </div>
          ) : (
            <>
              <div className="glass-panel p-5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-[#E8DFD4] pb-3 flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-bold text-[#3D2C1F] flex items-center gap-2">
                      <Award className="w-5 h-5 text-[#C4956A]" /> Head-to-Head Results
                    </h3>
                    {workloadMetadata && result.workloadVersion != null && (
                      result.workloadVersion !== workloadMetadata.workloadVersion ||
                      result.serverVersion !== workloadMetadata.serverVersion ||
                      result.taskCount !== workloadMetadata.taskCount ||
                      result.serverCount !== workloadMetadata.serverCount
                    ) && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                        Outdated – Workload Changed
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono text-[#8B7B6B]">Total: {result.totalBenchmarkTimeMs} ms · {result.taskCount} tasks · {result.serverCount} servers</span>
                </div>
                <div className="text-xs text-[#6B5C4F] bg-[#F5EFE6] rounded-lg px-3 py-2 border border-[#E8DFD4]">{result.scenario}</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-[#6B5C4F]">
                    <thead className="bg-[#F5EFE6] text-xs uppercase font-semibold text-[#8B7B6B] border-b border-[#E8DFD4]">
                      <tr>
                        <th className="px-4 py-3">Algorithm</th>
                        <th className="px-4 py-3">HV ↑</th>
                        <th className="px-4 py-3">IGD ↓</th>
                        <th className="px-4 py-3">Spacing ↓</th>
                        <th className="px-4 py-3">Avg Latency</th>
                        <th className="px-4 py-3">Avg Energy</th>
                        <th className="px-4 py-3">Avg Cost</th>
                        <th className="px-4 py-3">Runtime</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFD4]">
                      {[result.standard, result.enhanced].map((m, idx) => (
                        <tr key={m.algorithmKey} className={idx === 1 ? 'bg-[#8B5E3C]/5 font-semibold text-[#3D2C1F]' : ''}>
                          <td className="px-4 py-3">{m.algorithmName}</td>
                          <td className="px-4 py-3 font-mono font-bold text-[#8B5E3C]">{(idx === 0 ? result.standardHypervolume : result.enhancedHypervolume)?.toFixed(2)}</td>
                          <td className="px-4 py-3 font-mono">{(idx === 0 ? result.standardIGD : result.enhancedIGD) >= 0 ? (idx === 0 ? result.standardIGD : result.enhancedIGD).toFixed(4) : 'N/A'}</td>
                          <td className="px-4 py-3 font-mono">{m.spacing?.toFixed(4)}</td>
                          <td className="px-4 py-3 font-mono">{m.avgLatency?.toFixed(2)}</td>
                          <td className="px-4 py-3 font-mono">{m.avgEnergy?.toFixed(2)}</td>
                          <td className="px-4 py-3 font-mono">${m.avgCost?.toFixed(4)}</td>
                          <td className="px-4 py-3 font-mono text-[#8B7B6B]">{m.executionTimeMs} ms</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {result.diagnostics && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-1">
                    {[
                      ['Severity', result.diagnostics.changeSeverity],
                      ['Reused', result.diagnostics.reusedCount],
                      ['Repaired', result.diagnostics.repairedCount],
                      ['Unrepaired', result.diagnostics.unrepairedCount],
                      ['Migrations', result.diagnostics.migrations],
                      ['Infeasible', result.diagnostics.infeasibleCount],
                      ['Deadline violations', result.diagnostics.deadlineViolations],
                      ['Mutation used', result.diagnostics.mutationRateUsed?.toFixed(3)],
                    ].map(([label, value]) => (
                      <div key={label} className="bg-[#FAF6F0] rounded-lg p-2 border border-[#E8DFD4]">
                        <div className="text-[10px] text-[#8B7B6B]">{label}</div>
                        <div className="text-sm font-bold text-[#3D2C1F]">{String(value)}</div>
                      </div>
                    ))}
                  </div>
                )}
                {result.diagnostics?.detectedChanges?.length > 0 && (
                  <ul className="text-[11px] text-[#8B7B6B] list-disc pl-5 space-y-1">
                    {result.diagnostics.detectedChanges.map((d, i) => (<li key={i}>{d}</li>))}
                  </ul>
                )}
              </div>

              <div className="glass-panel p-5 rounded-2xl space-y-4">
                <h3 className="text-sm font-bold text-[#3D2C1F]">Pareto-front comparison (latency vs energy)</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8DFD4" />
                    <XAxis type="number" dataKey="x" name="Latency" unit=" ms" tick={{ fontSize: 11 }} stroke="#8B7B6B" />
                    <YAxis type="number" dataKey="y" name="Energy" unit=" J" tick={{ fontSize: 11 }} stroke="#8B7B6B" />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Legend />
                    <Scatter name="Standard NSGA-II" data={stdPoints} fill="#A9754A" />
                    <Scatter name="Enhanced CA-NSGA-II" data={enhPoints} fill="#6B8E5A" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
