import React, { useEffect, useState, useCallback, useRef } from 'react';
import { 
  Server, 
  Cloud, 
  Cpu, 
  Clock, 
  Zap, 
  DollarSign, 
  PieChart, 
  Play, 
  ArrowRight,
  Sparkles,
  Smartphone,
  RefreshCw,
  Wifi,
  WifiOff,
  Activity
} from 'lucide-react';
import { getEdgeServers, getCloudServers, getTasks, getLatestResults, getDevices } from '../api/client';
import { useDataSync } from '../context/DataSyncContext';

/** Format epoch-ms as a friendly relative time string */
function timeAgo(ts) {
  if (!ts) return 'never';
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 5)  return 'just now';
  if (diff < 60) return diff + 's ago';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  return Math.floor(diff / 3600) + 'h ago';
}

function StatusDot({ status }) {
  const color = status === 'connected' ? 'bg-[#6B8E5A]' : status === 'idle' ? 'bg-[#C4956A]' : 'bg-[#B0A090]';
  const pulse = status === 'connected' ? 'animate-ping' : '';
  return (
    <span className="relative inline-flex h-2.5 w-2.5">
      <span className={`${pulse} absolute inline-flex h-full w-full rounded-full ${color} opacity-75`} />
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${color}`} />
    </span>
  );
}

export default function Dashboard({ setActiveTab }) {
  const { tasksVersion, edgeServersVersion, cloudServersVersion, schedulerResultsVersion, devicesVersion } = useDataSync();
  const [stats, setStats] = useState({
    edgeCount: 0,
    cloudCount: 0,
    taskCount: 0,
    allocations: [],
    avgLatency: 0,
    avgEnergy: 0,
    avgCost: 0,
    execTime: 0,
  });

  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deviceRefreshing, setDeviceRefreshing] = useState(false);
  const [lastDeviceRefresh, setLastDeviceRefresh] = useState(null);
  const deviceMonitorRef = useRef(null);
  const fetchSeqRef = useRef(0);

  const fetchDashboardData = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const [edgeRes, cloudRes, taskRes, resultRes, deviceRes] = await Promise.allSettled([
        getEdgeServers(),
        getCloudServers(),
        getTasks(),
        getLatestResults(),
        getDevices()
      ]);

      if (seq !== fetchSeqRef.current) return;

      const edgeList = edgeRes.status === 'fulfilled' ? edgeRes.value.data : [];
      const cloudList = cloudRes.status === 'fulfilled' ? cloudRes.value.data : [];
      const taskList = taskRes.status === 'fulfilled' ? taskRes.value.data : [];
      const results = resultRes.status === 'fulfilled' ? resultRes.value.data : [];
      const deviceList = deviceRes.status === 'fulfilled' ? deviceRes.value.data : [];

      let avgLat = 0, avgEng = 0, avgCost = 0, execMs = 0;
      if (results.length > 0) {
        const totalLat = results.reduce((acc, r) => acc + (r.latency || 0), 0);
        const totalEng = results.reduce((acc, r) => acc + (r.energy || 0), 0);
        const totalCst = results.reduce((acc, r) => acc + (r.cost || 0), 0);
        avgLat = (totalLat / results.length).toFixed(2);
        avgEng = (totalEng / results.length).toFixed(2);
        avgCost = (totalCst / results.length).toFixed(4);
        execMs = results[0]?.executionTime || 0;
      }

      setStats({
        edgeCount: edgeList.length,
        cloudCount: cloudList.length,
        taskCount: taskList.length,
        allocations: results,
        avgLatency: avgLat,
        avgEnergy: avgEng,
        avgCost: avgCost,
        execTime: execMs,
      });
      setDevices(deviceList);
      setLastDeviceRefresh(Date.now());
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Lightweight device-only refresh (called every 15 s) */
  const refreshDevices = useCallback(async () => {
    setDeviceRefreshing(true);
    try {
      const res = await getDevices();
      setDevices(res.data || []);
      setLastDeviceRefresh(Date.now());
    } catch (err) {
      console.error("Device refresh error:", err);
    } finally {
      setDeviceRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
    // Auto-refresh devices every 15 seconds
    const interval = setInterval(refreshDevices, 15000);
    return () => clearInterval(interval);
  }, [fetchDashboardData, refreshDevices]);

  // Re-fetch when other pages mutate data
  useEffect(() => {
    if (tasksVersion > 0 || edgeServersVersion > 0 || cloudServersVersion > 0 || schedulerResultsVersion > 0 || devicesVersion > 0) {
      fetchDashboardData();
    }
  }, [tasksVersion, edgeServersVersion, cloudServersVersion, schedulerResultsVersion, devicesVersion, fetchDashboardData]);

  const edgeAssigned = stats.allocations.filter(r => r.serverType === 'EDGE').length;
  const cloudAssigned = stats.allocations.filter(r => r.serverType === 'CLOUD').length;
  const connectedDevices = devices.filter(d => d.status === 'connected');

  const handleCardKeyDown = (e, action) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  const scrollToDeviceMonitor = () => {
    deviceMonitorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl glass-panel p-6 sm:p-8 border border-[#C4956A]/20 bg-gradient-to-r from-[#F5EFE6] via-white to-[#F5EFE6]">
        <div className="relative z-10 space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#8B5E3C]/10 border border-[#8B5E3C]/30 text-[#8B5E3C] text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Research Multi-Objective Scheduler Platform
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#3D2C1F] tracking-tight">
            NSGA-II Edge–Cloud Resource Allocation
          </h1>
          <p className="text-[#6B5C4F] text-sm sm:text-base leading-relaxed">
            Pareto-optimal scheduling platform optimizing Latency, Energy Consumption, Execution Cost, and Resource Utilization simultaneously.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={() => setActiveTab('scheduler')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5E3C] hover:bg-[#A9754A] text-white font-bold text-sm transition-all shadow-lg shadow-[#8B5E3C]/20"
            >
              <Play className="w-4 h-4 fill-current" /> Execute Scheduler
            </button>
            <button
              onClick={() => setActiveTab('comparison')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5EFE6] hover:bg-[#EDE6DB] text-[#6B5C4F] border border-[#E8DFD4] font-semibold text-sm transition-all"
            >
              View Benchmark Metrics <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        
        <div
          role="button"
          tabIndex={0}
          onClick={() => setActiveTab('tasks')}
          onKeyDown={(e) => handleCardKeyDown(e, () => setActiveTab('tasks'))}
          className="glass-card p-5 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E3C]/40"
        >
          <div className="flex items-center justify-between text-[#8B7B6B] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">IoT Tasks</span>
            <Cpu className="w-5 h-5 text-[#8B5E3C]" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#3D2C1F]">{stats.taskCount}</div>
          <div className="text-xs text-[#8B7B6B] mt-1">Generated / Uploaded</div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => setActiveTab('edge')}
          onKeyDown={(e) => handleCardKeyDown(e, () => setActiveTab('edge'))}
          className="glass-card p-5 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E3C]/40"
        >
          <div className="flex items-center justify-between text-[#8B7B6B] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Edge Servers</span>
            <Server className="w-5 h-5 text-[#6B8E5A]" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#3D2C1F]">{stats.edgeCount}</div>
          <div className="text-xs text-[#8B7B6B] mt-1">Low-latency Nodes</div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => setActiveTab('cloud')}
          onKeyDown={(e) => handleCardKeyDown(e, () => setActiveTab('cloud'))}
          className="glass-card p-5 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E3C]/40"
        >
          <div className="flex items-center justify-between text-[#8B7B6B] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Cloud Servers</span>
            <Cloud className="w-5 h-5 text-[#A9754A]" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#3D2C1F]">{stats.cloudCount}</div>
          <div className="text-xs text-[#8B7B6B] mt-1">High-capacity Compute</div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => setActiveTab('scheduler')}
          onKeyDown={(e) => handleCardKeyDown(e, () => setActiveTab('scheduler'))}
          className="glass-card p-5 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E3C]/40"
        >
          <div className="flex items-center justify-between text-[#8B7B6B] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Scheduler Runtime</span>
            <Clock className="w-5 h-5 text-[#7B6B5A]" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#3D2C1F]">{stats.execTime} ms</div>
          <div className="text-xs text-[#8B7B6B] mt-1">Wall-clock execution</div>
        </div>

        {/* Connected Devices Card — upgraded */}
        <div
          role="button"
          tabIndex={0}
          onClick={scrollToDeviceMonitor}
          onKeyDown={(e) => handleCardKeyDown(e, scrollToDeviceMonitor)}
          className="glass-card p-5 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E3C]/40"
        >
          <div className="flex items-center justify-between text-[#8B7B6B] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Connected Devices</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  refreshDevices();
                }}
                title="Refresh devices"
                className="p-1 rounded-lg hover:bg-[#F5EFE6] transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#C4956A] ${deviceRefreshing ? 'animate-spin' : ''}`} />
              </button>
              <Smartphone className="w-5 h-5 text-[#C4956A]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#3D2C1F]">{connectedDevices.length}</div>
          <div className="text-xs text-[#8B7B6B] mt-1">
            {connectedDevices.length > 0
              ? `${devices.length} known, ${connectedDevices.length} live`
              : 'No phones connected'}
          </div>
        </div>

      </div>

      {/* Secondary Optimization Objectives Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        <div className="glass-card p-5 rounded-xl border-l-4 border-[#8B5E3C]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#8B5E3C]/10 text-[#8B5E3C]">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#8B7B6B] uppercase">Avg Task Latency</div>
              <div className="text-xl font-bold text-[#3D2C1F]">{stats.avgLatency} ms</div>
            </div>
          </div>
        </div>

        <div className="glass-card p-5 rounded-xl border-l-4 border-[#C4956A]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#C4956A]/10 text-[#C4956A]">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#8B7B6B] uppercase">Avg Energy Consumed</div>
              <div className="text-xl font-bold text-[#3D2C1F]">{stats.avgEnergy} Joules</div>
            </div>
          </div>
        </div>

        <div className="glass-card p-5 rounded-xl border-l-4 border-[#6B8E5A]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#6B8E5A]/10 text-[#6B8E5A]">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#8B7B6B] uppercase">Avg Execution Cost</div>
              <div className="text-xl font-bold text-[#3D2C1F]">${stats.avgCost}</div>
            </div>
          </div>
        </div>

      </div>

      {/* Connected Devices Detail Panel */}
      <div ref={deviceMonitorRef} className="glass-panel p-6 rounded-2xl scroll-mt-24">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-[#3D2C1F] flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#8B5E3C]" /> Mobile Device Monitor
          </h3>
          <div className="flex items-center gap-3">
            {lastDeviceRefresh && (
              <span className="text-xs text-[#8B7B6B]">
                Updated {timeAgo(lastDeviceRefresh)}
              </span>
            )}
            <button
              onClick={refreshDevices}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5EFE6] hover:bg-[#EDE6DB] text-[#8B5E3C] border border-[#E8DFD4] text-xs font-semibold transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${deviceRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {devices.length === 0 ? (
          <div className="text-center py-8 space-y-3">
            <WifiOff className="w-10 h-10 text-[#D4C4B0] mx-auto" />
            <div className="text-[#8B7B6B] text-sm">No mobile devices registered yet.</div>
            <div className="text-[#B0A090] text-xs max-w-sm mx-auto">
              Open <span className="font-mono font-bold text-[#8B5E3C]">http://&lt;YOUR-LAN-IP&gt;:8080/mobile</span> on your smartphone to connect.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {devices.map((d) => (
              <div
                key={d.deviceId}
                className="flex items-center justify-between p-4 rounded-xl bg-[#FDFBF7] border border-[#E8DFD4] hover:border-[#C4956A] transition-all"
              >
                <div className="flex items-center gap-3">
                  <StatusDot status={d.status} />
                  <div>
                    <div className="text-sm font-bold text-[#3D2C1F]">{d.deviceName || d.deviceId}</div>
                    <div className="text-xs text-[#8B7B6B] font-mono">{d.deviceId}</div>
                    {d.deviceModel && (
                      <div className="text-xs text-[#B0A090]">{d.deviceModel}</div>
                    )}
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    d.status === 'connected'
                      ? 'bg-[#6B8E5A]/10 text-[#6B8E5A] border-[#6B8E5A]/30'
                      : d.status === 'idle'
                      ? 'bg-[#C4956A]/10 text-[#C4956A] border-[#C4956A]/30'
                      : 'bg-[#E8DFD4] text-[#8B7B6B] border-[#D4C4B0]'
                  }`}>
                    {d.status === 'connected' ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
                    {d.status}
                  </div>
                  <div className="text-xs text-[#8B7B6B]">{d.taskCount || 0} tasks sent</div>
                  <div className="text-[10px] text-[#B0A090]">Last seen {timeAgo(d.lastSeenTimestamp)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Allocation Distribution Overview */}
      <div className="glass-panel p-6 rounded-2xl">
        <h3 className="text-lg font-bold text-[#3D2C1F] mb-4 flex items-center gap-2">
          <PieChart className="w-5 h-5 text-[#8B5E3C]" /> Current Workload Task Distribution
        </h3>
        
        {stats.allocations.length === 0 ? (
          <div className="text-center py-8 text-[#8B7B6B] text-sm">
            No scheduling results recorded yet. Click <span className="text-[#8B5E3C] font-semibold cursor-pointer" onClick={() => setActiveTab('scheduler')}>Execute Scheduler</span> to generate allocations.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            <div className="glass-card p-4 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-[#6B8E5A]" />
                <span className="text-sm font-medium text-[#3D2C1F]">Allocated to Edge Nodes</span>
              </div>
              <div className="text-lg font-bold text-[#6B8E5A]">
                {edgeAssigned} tasks ({((edgeAssigned / stats.allocations.length) * 100).toFixed(1)}%)
              </div>
            </div>

            <div className="glass-card p-4 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-[#A9754A]" />
                <span className="text-sm font-medium text-[#3D2C1F]">Allocated to Cloud Nodes</span>
              </div>
              <div className="text-lg font-bold text-[#A9754A]">
                {cloudAssigned} tasks ({((cloudAssigned / stats.allocations.length) * 100).toFixed(1)}%)
              </div>
            </div>

          </div>
        )}
      </div>

    </div>
  );
}
