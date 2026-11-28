import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Cpu, RefreshCw, Trash2, Search, FileSpreadsheet, Zap, Filter, Smartphone, Clock } from 'lucide-react';
import { getTasks, generateTasks, uploadTasksCsv, clearTasks } from '../api/client';
import { useDataSync } from '../context/DataSyncContext';

const POLL_INTERVAL_MS = 3000;
const HIGHLIGHT_DURATION_MS = 4000;

function getTaskKey(task) {
  return task.id || task.taskId;
}

function deduplicateTasks(list) {
  const seen = new Set();
  const result = [];
  for (const task of list || []) {
    const key = getTaskKey(task);
    if (key && !seen.has(key)) {
      seen.add(key);
      result.push(task);
    }
  }
  return result;
}

export default function TaskGenerator() {
  const { notifyTasksChanged, notifyDevicesChanged } = useDataSync();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [autoRefreshActive, setAutoRefreshActive] = useState(true);
  const [customCount, setCustomCount] = useState('50');
  const [customError, setCustomError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [dragOver, setDragOver] = useState(false);
  const [highlightedIds, setHighlightedIds] = useState(() => new Set());
  const [phoneNotification, setPhoneNotification] = useState(null);

  // Refs to prevent race conditions, duplicate requests, and duplicate notifications
  const knownIdsRef = useRef(new Set());
  const notifiedPhoneIdsRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);
  const pollInFlightRef = useRef(false);
  const mutationInFlightRef = useRef(false);
  const mutationEpochRef = useRef(0);
  const highlightTimersRef = useRef([]);
  const notificationTimerRef = useRef(null);

  const scheduleHighlightClear = useCallback((newKeys) => {
    const timer = setTimeout(() => {
      setHighlightedIds((prev) => {
        const next = new Set(prev);
        for (const k of newKeys) next.delete(k);
        return next;
      });
    }, HIGHLIGHT_DURATION_MS);
    highlightTimersRef.current.push(timer);
  }, []);

  const showPhoneNotification = useCallback((newPhoneTasks) => {
    if (!newPhoneTasks || newPhoneTasks.length === 0) return;
    const latestId = newPhoneTasks[newPhoneTasks.length - 1].taskId;
    const msg = newPhoneTasks.length === 1
      ? `New phone task received (${latestId})`
      : `${newPhoneTasks.length} new phone tasks received`;
    setPhoneNotification(msg);
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    notificationTimerRef.current = setTimeout(() => {
      setPhoneNotification(null);
    }, HIGHLIGHT_DURATION_MS);
  }, []);

  const applyFetchedTasks = useCallback((rawList, { detectNew = true } = {}) => {
    const uniqueTasks = deduplicateTasks(rawList);
    const nextIds = new Set(uniqueTasks.map(getTaskKey));
    const prevKnownCount = knownIdsRef.current.size;
    let externalChangeDetected = false;
    let hasNewPhoneTasks = false;

    if (detectNew && initialLoadDoneRef.current) {
      const newlyAdded = uniqueTasks.filter((t) => !knownIdsRef.current.has(getTaskKey(t)));
      const newPhoneTasks = newlyAdded.filter((t) => {
        const key = getTaskKey(t);
        const isPhone = (t.source || '').toLowerCase() === 'phone';
        if (isPhone && !notifiedPhoneIdsRef.current.has(key)) {
          notifiedPhoneIdsRef.current.add(key);
          return true;
        }
        return false;
      });

      if (newlyAdded.length > 0 || uniqueTasks.length !== prevKnownCount) {
        externalChangeDetected = true;
      }

      if (newlyAdded.length > 0) {
        const newKeys = newlyAdded.map(getTaskKey);
        setHighlightedIds((prev) => {
          const next = new Set(prev);
          for (const k of newKeys) next.add(k);
          return next;
        });
        scheduleHighlightClear(newKeys);
      }

      if (newPhoneTasks.length > 0) {
        hasNewPhoneTasks = true;
        showPhoneNotification(newPhoneTasks);
      }
    } else {
      // Initial load or explicit reset (generate / upload / clear): seed known IDs without notifying
      for (const t of uniqueTasks) {
        if ((t.source || '').toLowerCase() === 'phone') {
          notifiedPhoneIdsRef.current.add(getTaskKey(t));
        }
      }
    }

    knownIdsRef.current = nextIds;
    initialLoadDoneRef.current = true;
    setTasks(uniqueTasks);
    setLastUpdated(new Date());

    if (externalChangeDetected) {
      notifyTasksChanged();
    }
    if (hasNewPhoneTasks) {
      notifyDevicesChanged();
    }
  }, [scheduleHighlightClear, showPhoneNotification, notifyTasksChanged, notifyDevicesChanged]);

  const fetchTasks = useCallback(async ({ showSpinner = false, isPoll = false } = {}) => {
    if (isPoll && (pollInFlightRef.current || mutationInFlightRef.current)) {
      return;
    }
    if (showSpinner) setRefreshing(true);
    if (isPoll) pollInFlightRef.current = true;

    const epochAtStart = mutationEpochRef.current;

    try {
      const res = await getTasks();
      // Discard stale response if a mutation (generate/upload/clear) ran while polling
      if (epochAtStart !== mutationEpochRef.current) {
        return;
      }
      applyFetchedTasks(res.data, { detectNew: true });
    } catch (err) {
      // Preserve existing task list on API failure
      console.error("Failed to load tasks", err);
    } finally {
      if (isPoll) pollInFlightRef.current = false;
      if (showSpinner) setRefreshing(false);
      setLoading(false);
    }
  }, [applyFetchedTasks]);

  useEffect(() => {
    fetchTasks({ showSpinner: false, isPoll: false });

    const handleVisibilityChange = () => {
      const visible = document.visibilityState === 'visible';
      setAutoRefreshActive(visible);
      if (visible) {
        fetchTasks({ showSpinner: false, isPoll: true });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchTasks({ showSpinner: false, isPoll: true });
      }
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      for (const t of highlightTimersRef.current) clearTimeout(t);
      highlightTimersRef.current = [];
      if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
    };
  }, [fetchTasks]);

  const handleManualRefresh = () => {
    fetchTasks({ showSpinner: true, isPoll: false });
  };

  const handleGenerate = async (preset, countVal) => {
    mutationInFlightRef.current = true;
    mutationEpochRef.current += 1;
    setLoading(true);
    try {
      const res = await generateTasks({ preset, count: countVal || customCount });
      notifiedPhoneIdsRef.current.clear();
      setHighlightedIds(new Set());
      setPhoneNotification(null);
      applyFetchedTasks(res.data, { detectNew: false });
      notifyTasksChanged();
    } catch (err) {
      console.error("Failed to generate tasks", err);
    } finally {
      mutationInFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    mutationInFlightRef.current = true;
    mutationEpochRef.current += 1;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await uploadTasksCsv(formData);
      notifiedPhoneIdsRef.current.clear();
      setHighlightedIds(new Set());
      setPhoneNotification(null);
      applyFetchedTasks(res.data, { detectNew: false });
      notifyTasksChanged();
    } catch (err) {
      console.error("Failed to upload tasks CSV", err);
      alert("Failed to parse CSV file. Ensure CSV has proper headers.");
    } finally {
      mutationInFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (window.confirm("Clear all IoT tasks from the database?")) {
      mutationInFlightRef.current = true;
      mutationEpochRef.current += 1;
      setLoading(true);
      try {
        await clearTasks();
        notifiedPhoneIdsRef.current.clear();
        setHighlightedIds(new Set());
        setPhoneNotification(null);
        applyFetchedTasks([], { detectNew: false });
        notifyTasksChanged();
      } catch (err) {
        console.error("Failed to clear tasks", err);
      } finally {
        mutationInFlightRef.current = false;
        setLoading(false);
      }
    }
  };

  const phoneTaskCount = tasks.filter((t) => (t.source || '').toLowerCase() === 'phone').length;

  const filteredTasks = tasks.filter(t => {
    const matchesSearch = t.taskId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.priority.toString().includes(searchTerm);
    const matchesSource = sourceFilter === 'ALL' || (t.source || 'synthetic').toLowerCase() === sourceFilter.toLowerCase();
    return matchesSearch && matchesSource;
  });

  const getSourceBadge = (source) => {
    const s = (source || 'synthetic').toLowerCase();
    if (s === 'phone') return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#C4956A]/20 text-[#8B5E3C] border border-[#C4956A]/30">PHONE</span>;
    if (s === 'csv') return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#A9754A]/15 text-[#A9754A] border border-[#A9754A]/30">CSV</span>;
    return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#6B8E5A]/15 text-[#6B8E5A] border border-[#6B8E5A]/30">Synthetic</span>;
  };

  return (
    <div className="space-y-6">
      
      {/* Control Panel */}
      <div className="glass-panel p-6 rounded-2xl space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-[#3D2C1F] flex items-center gap-2">
            <Cpu className="w-6 h-6 text-[#8B5E3C]" /> IoT Task Workload Generator
          </h2>
          <p className="text-[#8B7B6B] text-sm mt-1">
            Generate synthetic workload distributions, upload custom CSV datasets, or capture live phone data to evaluate scheduler scalability.
          </p>
        </div>

        {/* Preset Buttons & Custom Generator */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E8DFD4]">
          
          {/* Quick Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#6B5C4F] uppercase tracking-wider">Quick Workload Presets</label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleGenerate('LOW', 50)}
                className="px-3.5 py-2 rounded-xl bg-[#F5EFE6] hover:bg-[#8B5E3C]/10 text-[#8B5E3C] border border-[#E8DFD4] hover:border-[#8B5E3C]/40 text-xs font-bold transition-all flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" /> Low (50 Tasks)
              </button>
              <button
                onClick={() => handleGenerate('MEDIUM', 500)}
                className="px-3.5 py-2 rounded-xl bg-[#F5EFE6] hover:bg-[#A9754A]/10 text-[#A9754A] border border-[#E8DFD4] hover:border-[#A9754A]/40 text-xs font-bold transition-all flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" /> Medium (500 Tasks)
              </button>
              <button
                onClick={() => handleGenerate('HIGH', 5000)}
                className="px-3.5 py-2 rounded-xl bg-[#F5EFE6] hover:bg-[#7B6B5A]/10 text-[#7B6B5A] border border-[#E8DFD4] hover:border-[#7B6B5A]/40 text-xs font-bold transition-all flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" /> High (5000 Tasks)
              </button>
            </div>
          </div>

          {/* Custom Count & Clear */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#6B5C4F] uppercase tracking-wider">Custom Task Generator</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                max="10000"
                value={customCount}
                onChange={(e) => {
                  setCustomCount(e.target.value);
                  if (customError) setCustomError(null);
                }}
                className="px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#E8DFD4] text-[#3D2C1F] w-28 text-sm focus:outline-none focus:border-[#8B5E3C]"
              />
              <button
                onClick={() => {
                  const trimmed = String(customCount).trim();
                  const parsed = Number(trimmed);
                  if (!trimmed || !Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
                    setCustomError('Enter a whole number between 1 and 10,000.');
                    return;
                  }
                  setCustomError(null);
                  handleGenerate('CUSTOM', parsed);
                }}
                className="px-4 py-2 rounded-xl bg-[#8B5E3C] hover:bg-[#A9754A] text-white font-bold text-xs transition-all flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Generate
              </button>
              <button
                onClick={handleClear}
                className="ml-auto px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 border border-red-200 text-xs font-bold transition-all flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear All
              </button>
            </div>
            {customError && (
              <p className="text-xs text-red-500 font-medium">{customError}</p>
            )}
          </div>

        </div>

        {/* CSV Drag and Drop Upload Area */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
              handleFileUpload(e.dataTransfer.files[0]);
            }
          }}
          className={`border-2 border-dashed rounded-xl p-5 text-center transition-all ${
            dragOver ? 'border-[#8B5E3C] bg-[#8B5E3C]/5' : 'border-[#E8DFD4] bg-[#FAF6F0] hover:border-[#C4956A]'
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-2">
            <FileSpreadsheet className="w-8 h-8 text-[#8B5E3C]" />
            <div className="text-sm font-semibold text-[#3D2C1F]">
              Drag & Drop CSV File here or <label className="text-[#8B5E3C] cursor-pointer underline hover:text-[#A9754A]"><input type="file" accept=".csv" className="hidden" onChange={(e) => handleFileUpload(e.target.files[0])} />browse computer</label>
            </div>
            <p className="text-xs text-[#8B7B6B]">
              Expected CSV Headers: taskId, cpuRequirement, ramRequirement, storageRequirement, taskSize, deadline, priority, executionTime
            </p>
          </div>
        </div>

      </div>

      {/* New Phone Task Notification */}
      {phoneNotification && (
        <div className="glass-panel px-4 py-2.5 rounded-xl border border-[#6B8E5A]/40 bg-[#6B8E5A]/10 flex items-center justify-between text-xs font-semibold text-[#4D6E3E]">
          <span className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#6B8E5A]" />
            {phoneNotification}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-[#6B8E5A]">Live</span>
        </div>
      )}

      {/* Task List Table Header & Search & Filter */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="text-sm font-semibold text-[#6B5C4F]">
            Total Tasks Loaded: <span className="text-[#8B5E3C] font-bold">{tasks.length}</span>
            {sourceFilter !== 'ALL' && <span className="ml-2 text-xs text-[#8B7B6B]">(showing {filteredTasks.length} {sourceFilter})</span>}
          </div>
          {phoneTaskCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#C4956A]/15 text-[#8B5E3C] border border-[#C4956A]/30">
              <Smartphone className="w-3 h-3" /> Phone: {phoneTaskCount}
            </span>
          )}
          <button
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5EFE6] hover:bg-[#EDE6DB] text-[#8B5E3C] border border-[#E8DFD4] text-xs font-semibold transition-all disabled:opacity-60"
            title="Refresh tasks now"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <div className="flex items-center gap-2 text-[11px] text-[#8B7B6B]">
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${autoRefreshActive ? 'bg-[#6B8E5A] animate-pulse' : 'bg-[#B0A090]'}`} />
              {autoRefreshActive ? 'Auto-refresh (3s)' : 'Paused'}
            </span>
            {lastUpdated && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Source Filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-[#8B7B6B]" />
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-2 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F] focus:outline-none focus:border-[#8B5E3C]"
            >
              <option value="ALL">All Sources</option>
              <option value="synthetic">Synthetic</option>
              <option value="csv">CSV</option>
              <option value="phone">Phone</option>
            </select>
          </div>
          <div className="relative w-64">
            <Search className="w-4 h-4 text-[#8B7B6B] absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Task ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#FAF6F0] border border-[#E8DFD4] text-xs text-[#3D2C1F] focus:outline-none focus:border-[#8B5E3C]"
            />
          </div>
        </div>
      </div>

      {/* Tasks Table */}
      <div className="glass-panel rounded-2xl overflow-hidden max-h-[500px] overflow-y-auto">
        {loading ? (
          <div className="p-8 text-center text-[#8B7B6B]">Loading IoT Tasks...</div>
        ) : filteredTasks.length === 0 ? (
          <div className="p-8 text-center text-[#8B7B6B]">No matching IoT tasks found.</div>
        ) : (
          <table className="w-full text-left text-sm text-[#6B5C4F]">
            <thead className="bg-[#F5EFE6] text-xs uppercase font-semibold text-[#8B7B6B] border-b border-[#E8DFD4] sticky top-0">
              <tr>
                <th className="px-5 py-3">Task ID</th>
                <th className="px-5 py-3">Source</th>
                <th className="px-5 py-3">CPU (GHz)</th>
                <th className="px-5 py-3">RAM (GB)</th>
                <th className="px-5 py-3">Storage (GB)</th>
                <th className="px-5 py-3">Payload Size</th>
                <th className="px-5 py-3">Deadline</th>
                <th className="px-5 py-3">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD4]">
              {filteredTasks.slice(0, 200).map((task) => {
                const isHighlighted = highlightedIds.has(getTaskKey(task));
                return (
                <tr
                  key={getTaskKey(task)}
                  className={`hover:bg-[#F5EFE6] font-mono text-xs transition-colors duration-500 ${
                    isHighlighted ? 'bg-[#6B8E5A]/15' : ''
                  }`}
                >
                  <td className="px-5 py-2.5 font-bold text-[#8B5E3C]">{task.taskId}</td>
                  <td className="px-5 py-2.5">{getSourceBadge(task.source)}</td>
                  <td className="px-5 py-2.5">{task.cpuRequirement}</td>
                  <td className="px-5 py-2.5">{task.ramRequirement}</td>
                  <td className="px-5 py-2.5">{task.storageRequirement}</td>
                  <td className="px-5 py-2.5">{task.taskSize} MB</td>
                  <td className="px-5 py-2.5 text-[#C4956A]">{task.deadline} ms</td>
                  <td className="px-5 py-2.5">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      task.priority >= 4 ? 'bg-red-50 text-red-500 border border-red-200' : 'bg-[#F5EFE6] text-[#6B5C4F]'
                    }`}>
                      P{task.priority}
                    </span>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

    </div>
  );
}
