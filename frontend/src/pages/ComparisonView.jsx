import React, { useEffect, useRef, useState } from 'react';
import { GitCompare, Play, Award, Clock, Activity, Zap } from 'lucide-react';
import { compareAlgorithms, runWorkloadBenchmark, getTasks, getEdgeServers, getCloudServers } from '../api/client';
import usePersistedState from '../hooks/usePersistedState';
import { useDataSync } from '../context/DataSyncContext';

export default function ComparisonView() {
  const { tasksVersion, edgeServersVersion, cloudServersVersion, workloadMetadata, notifyTasksChanged } = useDataSync();
  const [loadingComp, setLoadingComp] = useState(false);
  const [loadingWorkload, setLoadingWorkload] = useState(false);
  const [comparisonData, setComparisonData] = usePersistedState('comp_data', null);
  const [workloadData, setWorkloadData] = usePersistedState('comp_workload', null);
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

  const activeTaskCount = workloadMetadata ? workloadMetadata.taskCount : envInfo.taskCount;
  const activeServerCount = workloadMetadata ? workloadMetadata.serverCount : envInfo.serverCount;

  const isComparisonOutdated = Boolean(
    comparisonData && workloadMetadata && (
      (comparisonData.workloadVersion != null && comparisonData.workloadVersion !== workloadMetadata.workloadVersion) ||
      (comparisonData.serverVersion != null && comparisonData.serverVersion !== workloadMetadata.serverVersion) ||
      comparisonData.taskCount !== workloadMetadata.taskCount ||
      comparisonData.serverCount !== workloadMetadata.serverCount
    )
  );

  const handleRunComparison = async () => {
    setLoadingComp(true);
    try {
      const payload = { popSize: 100, generations: 150, crossoverRate: 0.85, mutationRate: 0.05, weightLatency: 0.4, weightEnergy: 0.3, weightCost: 0.3, seed: 42 };
      const res = await compareAlgorithms(payload);
      setComparisonData(res.data);
    } catch (err) { console.error("Comparison error:", err); }
    finally { setLoadingComp(false); }
  };

  const handleRunWorkloadBench = async () => {
    setLoadingWorkload(true);
    try {
      const res = await runWorkloadBenchmark();
      setWorkloadData(res.data);
      notifyTasksChanged();
    } catch (err) { console.error("Workload benchmark error:", err); }
    finally { setLoadingWorkload(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-2xl">
        <div>
          <h2 className="text-2xl font-bold text-[#3D2C1F] flex items-center gap-2">
            <GitCompare className="w-6 h-6 text-[#7B6B5A]" /> Multi-Algorithm Evaluation & Benchmarking
          </h2>
          <p className="text-[#8B7B6B] text-sm mt-1">
            Compare NSGA-II against Random, Round Robin, and Weighted Sum baselines using Hypervolume (HV) and Spacing (SP) metrics.
            <span className="ml-2 text-xs font-mono text-[#6B5C4F]">(Active Workload: {activeTaskCount} tasks, {activeServerCount} servers)</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={handleRunComparison} disabled={loadingComp}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5E3C] hover:bg-[#A9754A] text-white font-bold text-sm transition-all shadow-lg shadow-[#8B5E3C]/20">
            {loadingComp ? <Activity className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
            {loadingComp ? 'Evaluating...' : 'Run Side-by-Side Comparison'}
          </button>
          <button onClick={handleRunWorkloadBench} disabled={loadingWorkload}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5EFE6] hover:bg-[#EDE6DB] text-[#8B5E3C] border border-[#8B5E3C]/30 text-sm font-bold transition-all">
            {loadingWorkload ? <Activity className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            {loadingWorkload ? 'Benchmarking Workloads...' : 'Run Low/Med/High Workload Scaling'}
          </button>
        </div>
      </div>

      {comparisonData && (
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-[#E8DFD4] pb-3 flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-[#3D2C1F] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#C4956A]" /> Current Workload Metrics Comparison
              </h3>
              {isComparisonOutdated && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                  Outdated – Workload Changed
                </span>
              )}
            </div>
            <span className="text-xs font-mono text-[#8B7B6B]">
              Run on {comparisonData.taskCount} tasks, {comparisonData.serverCount} servers · Total Benchmark Runtime: {comparisonData.totalBenchmarkTimeMs} ms
            </span>
          </div>
          {isComparisonOutdated && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              These results were computed on <strong>{comparisonData.taskCount} tasks</strong> ({comparisonData.serverCount} servers). The active workload is now <strong>{activeTaskCount} tasks</strong> ({activeServerCount} servers). Click <strong>Run Side-by-Side Comparison</strong> to evaluate the latest workload.
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[#6B5C4F]">
              <thead className="bg-[#F5EFE6] text-xs uppercase font-semibold text-[#8B7B6B] border-b border-[#E8DFD4]">
                <tr>
                  <th className="px-6 py-4">Algorithm</th>
                  <th className="px-6 py-4">Hypervolume (HV) ↑</th>
                  <th className="px-6 py-4">Spacing (SP) ↓</th>
                  <th className="px-6 py-4">Avg Latency (ms) ↓</th>
                  <th className="px-6 py-4">Avg Energy (J) ↓</th>
                  <th className="px-6 py-4">Avg Cost ($) ↓</th>
                  <th className="px-6 py-4">Runtime (ms)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD4]">
                {comparisonData.metrics.map((m) => {
                  const isNsga = m.algorithmKey === 'NSGA_II';
                  return (
                    <tr key={m.algorithmKey} className={`hover:bg-[#F5EFE6] transition-colors ${isNsga ? 'bg-[#8B5E3C]/5 font-semibold text-[#3D2C1F]' : ''}`}>
                      <td className="px-6 py-4 flex items-center gap-2">
                        {isNsga && <span className="w-2 h-2 rounded-full bg-[#8B5E3C] animate-ping" />}
                        {m.algorithmName}
                      </td>
                      <td className="px-6 py-4 font-mono font-bold text-[#8B5E3C]">
                        {m.hypervolume !== null && m.hypervolume !== undefined ? m.hypervolume.toFixed(2) : 'N/A'}
                      </td>
                      <td className="px-6 py-4 font-mono text-[#7B6B5A]">{m.spacing ? m.spacing.toFixed(4) : '0.0000'}</td>
                      <td className="px-6 py-4 font-mono">{m.avgLatency ? m.avgLatency.toFixed(2) : '0.00'}</td>
                      <td className="px-6 py-4 font-mono">{m.avgEnergy ? m.avgEnergy.toFixed(2) : '0.00'}</td>
                      <td className="px-6 py-4 font-mono">${m.avgCost ? m.avgCost.toFixed(4) : '0.0000'}</td>
                      <td className="px-6 py-4 font-mono text-[#8B7B6B]">{m.executionTimeMs} ms</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {workloadData && (
        <div className="glass-panel p-6 rounded-2xl space-y-6">
          <h3 className="text-lg font-bold text-[#3D2C1F] flex items-center gap-2 border-b border-[#E8DFD4] pb-3">
            <Zap className="w-5 h-5 text-[#8B5E3C]" /> Dynamic Workload Scaling Experiments
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {workloadData.workloads.map((wl, idx) => (
              <div key={idx} className="glass-card p-5 rounded-xl space-y-3">
                <div className="text-sm font-bold text-[#8B5E3C] border-b border-[#E8DFD4] pb-2">Workload: {wl.workloadName}</div>
                <div className="space-y-2 text-xs">
                  {wl.algorithmMetrics.map((m) => (
                    <div key={m.algorithmKey} className="flex justify-between items-center bg-[#FAF6F0] p-2 rounded-lg">
                      <span className="text-[#6B5C4F] font-medium">{m.algorithmName.split(' ')[0]}</span>
                      <span className="font-mono text-[#8B7B6B]">
                        {m.executionTimeMs} ms | HV: {m.hypervolume !== null && m.hypervolume !== undefined ? m.hypervolume.toFixed(0) : '0'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
