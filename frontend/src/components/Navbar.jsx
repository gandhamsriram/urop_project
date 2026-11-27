import React from 'react';
import {
  LayoutDashboard,
  Server,
  Cloud,
  Cpu,
  Play,
  GitCompare,
  BarChart3,
  Activity,
  Radio,
  FlaskConical
} from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab }) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'edge', label: 'Edge Servers', icon: Server },
    { id: 'cloud', label: 'Cloud Servers', icon: Cloud },
    { id: 'tasks', label: 'IoT Tasks', icon: Cpu },
    { id: 'scheduler', label: 'Scheduler', icon: Play },
    { id: 'simulation', label: 'Live Simulation', icon: Radio },
    { id: 'comparison', label: 'Comparison', icon: GitCompare },
    { id: 'enhanced', label: 'Enhanced Lab', icon: FlaskConical },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-[#E8DFD4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#8B5E3C]/10 rounded-xl border border-[#8B5E3C]/30 text-[#8B5E3C]">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-wide gradient-text">
                EdgeCloud-NSGA2
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-mono px-2 py-0.5 rounded-full bg-[#F5EFE6] text-[#8B7B6B] border border-[#E8DFD4]">
                v1.0.0 (Research)
              </span>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#8B5E3C]/10 text-[#8B5E3C] border border-[#8B5E3C]/30 shadow-sm'
                      : 'text-[#8B7B6B] hover:text-[#3D2C1F] hover:bg-[#F5EFE6]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#8B5E3C]' : ''}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Status Badge */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#6B8E5A]/10 border border-[#6B8E5A]/20 text-[#6B8E5A] text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-[#6B8E5A] animate-ping" />
              <span>Backend Ready</span>
            </div>
          </div>

        </div>
      </div>

      {/* Mobile Navigation Row */}
      <div className="lg:hidden flex overflow-x-auto px-4 py-2 border-t border-[#E8DFD4] gap-1 scrollbar-none">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                isActive
                  ? 'bg-[#8B5E3C]/10 text-[#8B5E3C] border border-[#8B5E3C]/30'
                  : 'text-[#8B7B6B] bg-[#F5EFE6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
