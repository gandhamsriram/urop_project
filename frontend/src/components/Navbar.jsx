import React, { useState } from 'react';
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
  FlaskConical,
  Menu,
  X
} from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const handleSelectTab = (id) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-[#E8DFD4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Top Row: Branding + Status + Mobile Menu Toggle */}
        <div className="flex items-center justify-between gap-4 h-16">
          {/* Branding Section */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <div className="p-2 bg-[#8B5E3C]/10 rounded-xl border border-[#8B5E3C]/30 text-[#8B5E3C] shrink-0">
              <Activity className="w-6 h-6" />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2.5 min-w-0">
              <span className="font-bold text-base sm:text-lg tracking-wide gradient-text whitespace-nowrap leading-tight">
                EdgeCloud-NSGA2
              </span>
              <span className="inline-flex items-center w-fit text-[11px] sm:text-xs font-mono px-2 py-0.5 rounded-full bg-[#F5EFE6] text-[#8B7B6B] border border-[#E8DFD4] whitespace-nowrap shrink-0">
                v1.0.0 (Research)
              </span>
            </div>
          </div>

          {/* Right Controls: Status Badge & Collapsible Menu Button */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#6B8E5A]/10 border border-[#6B8E5A]/20 text-[#6B8E5A] text-xs font-mono whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#6B8E5A] animate-ping shrink-0" />
              <span className="hidden xs:inline sm:inline">Backend Ready</span>
              <span className="sm:hidden">Ready</span>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-lg text-[#6B5C4F] bg-[#F5EFE6] hover:bg-[#EDE6DB] border border-[#E8DFD4] transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Desktop Navigation Row: All items aligned horizontally with no clipping */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center flex-wrap gap-1.5 py-2.5 border-t border-[#E8DFD4]/80"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs xl:text-sm font-medium whitespace-nowrap shrink-0 transition-all border ${
                  isActive
                    ? 'bg-[#8B5E3C]/10 text-[#8B5E3C] border-[#8B5E3C]/30 shadow-sm'
                    : 'text-[#8B7B6B] border-transparent hover:text-[#3D2C1F] hover:bg-[#F5EFE6]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#8B5E3C]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Collapsible Tablet / Mobile Navigation Menu */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-[#E8DFD4] bg-[#FDFBF7] px-4 py-3"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-3 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all border ${
                    isActive
                      ? 'bg-[#8B5E3C]/10 text-[#8B5E3C] border-[#8B5E3C]/30 shadow-sm'
                      : 'text-[#6B5C4F] bg-[#F5EFE6] border-[#E8DFD4] hover:text-[#3D2C1F]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#8B5E3C]' : ''}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
