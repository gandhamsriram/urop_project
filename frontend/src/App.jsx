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

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  const renderActivePage = () => {
    switch (activeTab) {
      case 'edge':
        return <EdgeManagement />;
      case 'cloud':
        return <CloudManagement />;
      case 'tasks':
        return <TaskGenerator />;
      case 'scheduler':
        return <SchedulerView setActiveTab={setActiveTab} />;
      case 'simulation':
        return <LiveSimulation setActiveTab={setActiveTab} />;
      case 'comparison':
        return <ComparisonView />;
      case 'enhanced':
        return <EnhancedLab />;
      case 'analytics':
        return <AnalyticsView />;
      case 'dashboard':
      default:
        return <Dashboard setActiveTab={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#3D2C1F] flex flex-col font-sans">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {renderActivePage()}
      </main>

      <footer className="glass-panel border-t border-[#E8DFD4] py-4 text-center text-xs text-[#8B7B6B]">
        EdgeCloud-NSGA2 Platform &copy; 2026 — Pure-Java Multi-Objective Optimization Research Application
      </footer>
    </div>
  );
}
