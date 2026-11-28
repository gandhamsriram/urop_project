import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, Download, ScatterChart as ScatterIcon, PieChart as PieIcon, Cpu, RefreshCw } from 'lucide-react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { getLatestResults } from '../api/client';
import { useDataSync } from '../context/DataSyncContext';

export default function AnalyticsView() {
  const { schedulerResultsVersion, workloadMetadata, lastSchedulerRunMeta } = useDataSync();
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const fetchSeqRef = useRef(0);

  useEffect(() => { loadAnalyticsData(); }, []);

  // Reload when scheduler results change on another page
  useEffect(() => {
    if (schedulerResultsVersion > 0) {
      loadAnalyticsData();
    }
  }, [schedulerResultsVersion]);

  const loadAnalyticsData = async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const res = await getLatestResults();
      if (seq !== fetchSeqRef.current) return;
      setAllocations(res.data);
    }
    catch (err) { console.error("Failed to load analytics data", err); }
    finally {
      if (seq === fetchSeqRef.current) setLoading(false);
    }
  };

  const exportAsCsv = () => {
    if (allocations.length === 0) return;
    const headers = "taskId,allocatedServerId,allocatedServerName,serverType,latency,energy,cost,executionTime\n";
    const rows = allocations.map(r => `"${r.taskId}","${r.allocatedServerId}","${r.allocatedServerName}","${r.serverType}",${r.latency},${r.energy},${r.cost},${r.executionTime}`).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'nsga2_allocations_export.csv'; a.click();
  };

  const exportAsJson = () => {
    if (allocations.length === 0) return;
    const blob = new Blob([JSON.stringify(allocations, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'nsga2_allocations_export.json'; a.click();
  };

  const scatterData = allocations.map(a => ({
    taskId: a.taskId,
    latency: parseFloat((a.latency || 0).toFixed(2)),
    energy: parseFloat((a.energy || 0).toFixed(2)),
    cost: parseFloat((a.cost || 0).toFixed(4)),
    server: a.allocatedServerName,
    type: a.serverType,
  }));

  const edgeCount = allocations.filter(a => a.serverType === 'EDGE').length;
  const cloudCount = allocations.filter(a => a.serverType === 'CLOUD').length;
  const pieData = [
    { name: 'Edge Nodes', value: edgeCount, color: '#6B8E5A' },
    { name: 'Cloud Nodes', value: cloudCount, color: '#A9754A' },
  ];

  const tooltipStyle = { backgroundColor: '#FFFFFF', borderColor: '#E8DFD4', color: '#3D2C1F' };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel p-6 rounded-2xl">
        <div>
          <h2 className="text-2xl font-bold text-[#3D2C1F] flex items-center gap-2 flex-wrap">
            <BarChart3 className="w-6 h-6 text-[#8B5E3C]" /> Pareto Analytics & Visualizations
            {allocations.length > 0 && workloadMetadata && (
              (lastSchedulerRunMeta && (
                lastSchedulerRunMeta.workloadVersion !== workloadMetadata.workloadVersion ||
                lastSchedulerRunMeta.serverVersion !== workloadMetadata.serverVersion
              )) || workloadMetadata.taskCount === 0
            ) && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                Outdated – Workload Changed
              </span>
            )}
          </h2>
          <p className="text-[#8B7B6B] text-sm mt-1">2D Pareto Front projections, resource distribution metrics, and data export.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportAsCsv} disabled={allocations.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5EFE6] hover:bg-[#EDE6DB] text-[#6B5C4F] border border-[#E8DFD4] text-xs font-bold transition-all disabled:opacity-50">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={exportAsJson} disabled={allocations.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5EFE6] hover:bg-[#EDE6DB] text-[#6B5C4F] border border-[#E8DFD4] text-xs font-bold transition-all disabled:opacity-50">
            <Download className="w-4 h-4" /> Export JSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-5 rounded-2xl space-y-3">
          <h4 className="text-sm font-bold text-[#3D2C1F] flex items-center gap-2">
            <ScatterIcon className="w-4 h-4 text-[#8B5E3C]" /> Pareto Trade-off: Latency vs Energy
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8DFD4" />
                <XAxis type="number" dataKey="latency" name="Latency" unit="ms" stroke="#8B7B6B" />
                <YAxis type="number" dataKey="energy" name="Energy" unit="J" stroke="#8B7B6B" />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={tooltipStyle} />
                <Scatter name="Tasks" data={scatterData} fill="#8B5E3C" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel p-5 rounded-2xl space-y-3">
          <h4 className="text-sm font-bold text-[#3D2C1F] flex items-center gap-2">
            <ScatterIcon className="w-4 h-4 text-[#6B8E5A]" /> Pareto Trade-off: Latency vs Cost
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8DFD4" />
                <XAxis type="number" dataKey="latency" name="Latency" unit="ms" stroke="#8B7B6B" />
                <YAxis type="number" dataKey="cost" name="Cost" unit="$" stroke="#8B7B6B" />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={tooltipStyle} />
                <Scatter name="Tasks" data={scatterData} fill="#6B8E5A" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel p-5 rounded-2xl lg:col-span-1 space-y-3">
          <h4 className="text-sm font-bold text-[#3D2C1F] flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-[#A9754A]" /> Edge vs Cloud Task Allocation
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                  {pieData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel p-5 rounded-2xl lg:col-span-2 space-y-3">
          <h4 className="text-sm font-bold text-[#3D2C1F] flex items-center gap-2">
            <ScatterIcon className="w-4 h-4 text-[#C4956A]" /> Trade-off: Energy Consumption vs Cost
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8DFD4" />
                <XAxis type="number" dataKey="energy" name="Energy" unit="J" stroke="#8B7B6B" />
                <YAxis type="number" dataKey="cost" name="Cost" unit="$" stroke="#8B7B6B" />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={tooltipStyle} />
                <Scatter name="Tasks" data={scatterData} fill="#C4956A" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
