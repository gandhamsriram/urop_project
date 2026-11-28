import React, { useState } from 'react';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import EdgeManagement from './pages/EdgeManagement';
import CloudManagement from './pages/CloudManagement';
import TaskGenerator from './pages/TaskGenerator';
import SchedulerView from './pages/SchedulerView';
import ComparisonView from './pages/ComparisonView';
import EnhancedLab from './pages/EnhancedLab';
import AnalyticsView from './pages/AnalyticsView';
import LiveSimulation from './pages/LiveSimulation';
import { DataSyncProvider } from './context/DataSyncContext';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <DataSyncProvider>
    <div className="min-h-screen bg-[#FAF6F0] text-[#3D2C1F] flex flex-col font-sans">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/*
          Render every page once and keep it mounted; hide inactive pages
          with display:none so React preserves all component state across
          tab switches.  Only the visible page paints and receives layout.
        */}
        <div style={{ display: activeTab === 'dashboard' ? 'block' : 'none' }}>
          <Dashboard setActiveTab={setActiveTab} />
        </div>
        <div style={{ display: activeTab === 'edge' ? 'block' : 'none' }}>
          <EdgeManagement />
        </div>
        <div style={{ display: activeTab === 'cloud' ? 'block' : 'none' }}>
          <CloudManagement />
        </div>
        <div style={{ display: activeTab === 'tasks' ? 'block' : 'none' }}>
          <TaskGenerator />
        </div>
        <div style={{ display: activeTab === 'scheduler' ? 'block' : 'none' }}>
          <SchedulerView setActiveTab={setActiveTab} />
        </div>
        <div style={{ display: activeTab === 'simulation' ? 'block' : 'none' }}>
          <LiveSimulation setActiveTab={setActiveTab} />
        </div>
        <div style={{ display: activeTab === 'comparison' ? 'block' : 'none' }}>
          <ComparisonView />
        </div>
        <div style={{ display: activeTab === 'enhanced' ? 'block' : 'none' }}>
          <EnhancedLab />
        </div>
        <div style={{ display: activeTab === 'analytics' ? 'block' : 'none' }}>
          <AnalyticsView />
        </div>
      </main>

      <footer className="glass-panel border-t border-[#E8DFD4] py-4 text-center text-xs text-[#8B7B6B]">
        EdgeCloud-NSGA2 Platform &copy; 2026 — Pure-Java Multi-Objective Optimization Research Application
      </footer>
    </div>
    </DataSyncProvider>
  );
}
