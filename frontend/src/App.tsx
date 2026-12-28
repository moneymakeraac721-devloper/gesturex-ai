import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useEmergencyShortcut } from './hooks/useEmergencyShortcut';
import { useEngineSocket } from './hooks/useEngineSocket';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { LandingPage } from './pages/LandingPage';
import { Dashboard } from './pages/Dashboard';
import { LiveStudio } from './pages/LiveStudio';
import { GestureLab } from './pages/GestureLab';
import { ThreeDPlayground } from './pages/ThreeDPlayground';
import { SmartHome } from './pages/SmartHome';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import { About } from './pages/About';
import { VirtualMousePage } from './modules/VirtualMouse/VirtualMousePage';
import { VolumeControllerPage } from './modules/VolumeController/VolumeControllerPage';
import { PresentationPage } from './modules/Presentation/PresentationPage';
import { AirDrawingPage } from './modules/AirDrawing/AirDrawingPage';
import { SignLanguagePage } from './modules/SignLanguage/SignLanguagePage';
import { GamingArenaPage } from './modules/Gaming/GamingArenaPage';
import { VirtualKeyboardPage } from './modules/VirtualKeyboard/VirtualKeyboardPage';
import { DesktopAssistantPage } from './modules/DesktopAssistant/DesktopAssistantPage';

const AppRuntime: React.FC = () => {
  useEngineSocket();
  useEmergencyShortcut();

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<AppShell />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/live-studio" element={<LiveStudio />} />
        <Route path="/gesture-lab" element={<GestureLab />} />
        <Route path="/modules/virtual-mouse" element={<VirtualMousePage />} />
        <Route path="/modules/volume-controller" element={<VolumeControllerPage />} />
        <Route path="/modules/presentation" element={<PresentationPage />} />
        <Route path="/modules/air-drawing" element={<AirDrawingPage />} />
        <Route path="/3d-playground" element={<ThreeDPlayground />} />
        <Route path="/smart-home" element={<SmartHome />} />
        <Route path="/modules/sign-language" element={<SignLanguagePage />} />
        <Route path="/modules/gaming" element={<GamingArenaPage />} />
        <Route path="/modules/virtual-keyboard" element={<VirtualKeyboardPage />} />
        <Route path="/modules/desktop-assistant" element={<DesktopAssistantPage />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/about" element={<About />} />
      </Route>
      <Route path="*" element={<LandingPage />} />
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AppRuntime />
        <ToastContainer />
      </BrowserRouter>
    </MotionConfig>
  );
};

export default App;
