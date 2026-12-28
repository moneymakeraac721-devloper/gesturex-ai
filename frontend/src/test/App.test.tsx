import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from '../pages/LandingPage';
import { Dashboard } from '../pages/Dashboard';
import { Analytics } from '../pages/Analytics';
import { SmartHome } from '../pages/SmartHome';
import { useGestureXStore } from '../store/useGestureXStore';

describe('GestureX AI Frontend', () => {
  beforeEach(() => {
    useGestureXStore.setState({
      engineReachable: false,
      paired: false,
      wsConnected: false,
      armed: false,
      activeModule: null,
      camera: null,
      hands: [],
      fps: 0,
      analytics: null,
      smartHome: null,
    });
    vi.restoreAllMocks();
  });

  it('renders LandingPage with brand identity and CTA', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('GESTUREX AI')).toBeInTheDocument();
    expect(screen.getAllByText(/Launch GestureX/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/10 Functional Vision Modules/i)).toBeInTheDocument();
  });

  it('shows honest disconnected state on Dashboard when engine is offline', () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('DISARMED')).toBeInTheDocument();
    expect(screen.getByText(/Local Python engine is not connected/i)).toBeInTheDocument();
  });

  it('shows honest empty state on Analytics when no session data exists', () => {
    render(
      <MemoryRouter>
        <Analytics />
      </MemoryRouter>,
    );
    expect(screen.getByText(/No Real Session Data Yet/i)).toBeInTheDocument();
  });

  it('shows DISCONNECTED status on Smart Home when ESP32 is unconfigured', () => {
    render(
      <MemoryRouter>
        <SmartHome />
      </MemoryRouter>,
    );
    expect(screen.getAllByText('DISCONNECTED').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Emergency OFF/i)).toBeInTheDocument();
  });
});
