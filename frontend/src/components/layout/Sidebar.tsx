import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FlaskConical,
  Gamepad2,
  Hand,
  Home,
  Info,
  Keyboard,
  LayoutDashboard,
  MousePointerClick,
  Palette,
  Presentation,
  Settings,
  Volume2,
  X,
} from 'lucide-react';
import { useGestureXStore } from '../../store/useGestureXStore';
import { cn } from '../../utils/format';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/live-studio', label: 'Live Studio', icon: Camera },
      { to: '/gesture-lab', label: 'Gesture Lab', icon: FlaskConical },
    ],
  },
  {
    label: '10 AI Modules',
    items: [
      { to: '/modules/virtual-mouse', label: 'AI Virtual Mouse', icon: MousePointerClick, mod: 'virtual_mouse' },
      { to: '/modules/volume-controller', label: 'Volume Controller', icon: Volume2, mod: 'volume_controller' },
      { to: '/modules/presentation', label: 'Presentation Control', icon: Presentation, mod: 'presentation' },
      { to: '/modules/air-drawing', label: 'Air Drawing', icon: Palette, mod: 'air_drawing' },
      { to: '/3d-playground', label: '3D Controller', icon: Box, mod: 'three_d_controller' },
      { to: '/smart-home', label: 'Smart Home', icon: Home, mod: 'smart_home' },
      { to: '/modules/sign-language', label: 'Sign Language', icon: Hand, mod: 'sign_language' },
      { to: '/modules/gaming', label: 'Gaming Arena', icon: Gamepad2, mod: 'gaming' },
      { to: '/modules/virtual-keyboard', label: 'Virtual Keyboard', icon: Keyboard, mod: 'virtual_keyboard' },
      { to: '/modules/desktop-assistant', label: 'Desktop Assistant', icon: Cpu, mod: 'desktop_assistant' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/analytics', label: 'Analytics', icon: Activity },
      { to: '/settings', label: 'Settings', icon: Settings },
      { to: '/about', label: 'About', icon: Info },
    ],
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { sidebarCollapsed, toggleSidebar, activeModule } = useGestureXStore();

  const content = (
    <aside
      className={cn(
        'h-full flex flex-col glass-panel border-r border-white/10 transition-all duration-200 select-none',
        sidebarCollapsed ? 'w-[74px]' : 'w-64',
      )}
    >
      <div className="h-16 flex items-center justify-between px-4 border-b border-white/10 shrink-0">
        <NavLink to="/" className="flex items-center gap-2.5 overflow-hidden">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-500 p-[1.5px] shrink-0">
            <div className="h-full w-full rounded-[10px] bg-space-950 flex items-center justify-center">
              <Hand className="h-5 w-5 text-cyan-300" />
            </div>
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <div className="font-display font-bold text-base tracking-tight text-white truncate">
                GestureX <span className="text-cyan-400">AI</span>
              </div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400">Vision OS</div>
            </div>
          )}
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden text-slate-400 hover:text-white p-1"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!sidebarCollapsed && (
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isRunning = 'mod' in item && item.mod === activeModule;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onCloseMobile}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all relative',
                        isActive
                          ? 'bg-gradient-to-r from-cyan-500/20 to-purple-500/15 text-white border border-cyan-400/25'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent',
                        sidebarCollapsed && 'justify-center px-0',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate flex-1">{item.label}</span>}
                    {isRunning && !sidebarCollapsed && (
                      <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="hidden lg:flex border-t border-white/10 p-2.5 shrink-0">
        <button
          type="button"
          onClick={toggleSidebar}
          className="w-full flex items-center justify-center gap-2 rounded-xl py-2 text-xs text-slate-400 hover:text-white hover:bg-white/5 transition"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!sidebarCollapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0 z-30">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
