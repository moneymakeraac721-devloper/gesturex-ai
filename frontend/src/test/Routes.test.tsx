import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LiveStudio } from '../pages/LiveStudio';
import { GestureLab } from '../pages/GestureLab';
import { Settings } from '../pages/Settings';
import { About } from '../pages/About';
import { VirtualMousePage } from '../modules/VirtualMouse/VirtualMousePage';
import { VolumeControllerPage } from '../modules/VolumeController/VolumeControllerPage';
import { PresentationPage } from '../modules/Presentation/PresentationPage';
import { AirDrawingPage } from '../modules/AirDrawing/AirDrawingPage';
import { SignLanguagePage } from '../modules/SignLanguage/SignLanguagePage';
import { GamingArenaPage } from '../modules/Gaming/GamingArenaPage';
import { VirtualKeyboardPage } from '../modules/VirtualKeyboard/VirtualKeyboardPage';
import { DesktopAssistantPage } from '../modules/DesktopAssistant/DesktopAssistantPage';

describe('All pages and module workspaces render without errors', () => {
  const cases = [
    ['LiveStudio', <LiveStudio />, /Live Studio/i],
    ['GestureLab', <GestureLab />, /Gesture Lab/i],
    ['Settings', <Settings />, /Settings/i],
    ['About', <About />, /Your Hands\. Your Commands/i],
    ['VirtualMousePage', <VirtualMousePage />, /AI Virtual Mouse/i],
    ['VolumeControllerPage', <VolumeControllerPage />, /AI Volume Controller/i],
    ['PresentationPage', <PresentationPage />, /Presentation Controller/i],
    ['AirDrawingPage', <AirDrawingPage />, /Air Drawing Studio/i],
    ['SignLanguagePage', <SignLanguagePage />, /AI Sign Language/i],
    ['GamingArenaPage', <GamingArenaPage />, /Gesture Gaming Arena/i],
    ['VirtualKeyboardPage', <VirtualKeyboardPage />, /AI Virtual Keyboard/i],
    ['DesktopAssistantPage', <DesktopAssistantPage />, /AI Desktop Assistant/i],
  ] as const;

  for (const [name, el, matcher] of cases) {
    it(`renders ${name}`, () => {
      render(<MemoryRouter>{el}</MemoryRouter>);
      expect(screen.getAllByText(matcher).length).toBeGreaterThanOrEqual(1);
    });
  }
});
