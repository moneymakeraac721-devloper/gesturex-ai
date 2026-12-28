import type { ModuleId } from '../types/protocol';

export interface ModuleCatalogItem {
  id: ModuleId;
  number: string;
  name: string;
  shortName: string;
  route: string;
  description: string;
  requiresArm: boolean;
  accent: string;
  gestures: Array<{ gesture: string; action: string }>;
}

export const MODULE_CATALOG: ModuleCatalogItem[] = [
  {
    id: 'virtual_mouse',
    number: '01',
    name: 'AI Virtual Mouse',
    shortName: 'Virtual Mouse',
    route: '/modules/virtual-mouse',
    description: 'Smooth cursor navigation, pinch clicks, drag-and-drop, and two-finger scroll.',
    requiresArm: true,
    accent: 'from-cyan-400 to-blue-500',
    gestures: [
      { gesture: 'Index Finger', action: 'Move Cursor' },
      { gesture: 'Thumb + Index Pinch', action: 'Left Click / Drag' },
      { gesture: 'Thumb + Middle Pinch', action: 'Right Click' },
      { gesture: 'Two Fingers', action: 'Vertical Scroll' },
      { gesture: 'Closed Fist', action: 'Pause Tracking' },
    ],
  },
  {
    id: 'volume_controller',
    number: '02',
    name: 'AI Volume Controller',
    shortName: 'Volume Control',
    route: '/modules/volume-controller',
    description: 'Precision Windows audio scaling via thumb-index distance with mute/unmute gestures.',
    requiresArm: true,
    accent: 'from-blue-400 to-indigo-500',
    gestures: [
      { gesture: 'Thumb–Index Spread', action: 'Set Volume %' },
      { gesture: 'Closed Fist', action: 'Mute Audio' },
      { gesture: 'Open Palm', action: 'Unmute Audio' },
    ],
  },
  {
    id: 'presentation',
    number: '03',
    name: 'Presentation Controller',
    shortName: 'Presentation',
    route: '/modules/presentation',
    description: 'Swipe slides with deduplication, pause/resume slideshow, and live laser pointer.',
    requiresArm: true,
    accent: 'from-violet-400 to-purple-500',
    gestures: [
      { gesture: 'Swipe Right', action: 'Next Slide' },
      { gesture: 'Swipe Left', action: 'Previous Slide' },
      { gesture: 'Open Palm', action: 'Start / Resume' },
      { gesture: 'Closed Fist', action: 'Pause / Blank' },
      { gesture: 'Two-Finger Hold', action: 'Laser Pointer' },
    ],
  },
  {
    id: 'air_drawing',
    number: '04',
    name: 'Air Drawing Studio',
    shortName: 'Air Drawing',
    route: '/modules/air-drawing',
    description: 'Browser-side canvas drawing with smoothing, colors, eraser, undo/redo, and PNG export.',
    requiresArm: false,
    accent: 'from-cyan-300 to-teal-500',
    gestures: [
      { gesture: 'One Finger', action: 'Draw' },
      { gesture: 'Two Fingers', action: 'Eraser' },
      { gesture: 'Three Fingers', action: 'Toggle Tool' },
      { gesture: 'Open Palm', action: 'Lift Brush' },
    ],
  },
  {
    id: 'three_d_controller',
    number: '05',
    name: '3D Gesture Controller',
    shortName: '3D Controller',
    route: '/3d-playground',
    description: 'Manipulate interactive Three.js geometries directly with real hand coordinates.',
    requiresArm: false,
    accent: 'from-fuchsia-400 to-purple-600',
    gestures: [
      { gesture: 'Hand Move', action: 'Rotate Object' },
      { gesture: 'Pinch', action: 'Zoom Camera' },
      { gesture: 'Two Hands', action: 'Scale Object' },
      { gesture: 'Closed Fist', action: 'Freeze Scene' },
    ],
  },
  {
    id: 'smart_home',
    number: '06',
    name: 'Smart Home Control',
    shortName: 'Smart Home',
    route: '/smart-home',
    description: 'Authenticated ESP32 device control with gas interlocks and acknowledgement checks.',
    requiresArm: true,
    accent: 'from-emerald-400 to-cyan-500',
    gestures: [
      { gesture: 'One Finger', action: 'Toggle Light' },
      { gesture: 'Two Fingers', action: 'Toggle Fan' },
      { gesture: 'Three Fingers', action: 'Toggle Motor (Confirmed)' },
      { gesture: 'Four Fingers', action: 'Toggle Exhaust Fan' },
      { gesture: 'Open Palm', action: 'Emergency OFF' },
    ],
  },
  {
    id: 'sign_language',
    number: '07',
    name: 'AI Sign Language',
    shortName: 'Sign Language',
    route: '/modules/sign-language',
    description: 'Static hand-sign vocabulary, custom landmark dataset capture, training, and TTS.',
    requiresArm: false,
    accent: 'from-sky-400 to-violet-500',
    gestures: [
      { gesture: 'Documented Static Signs', action: 'Convert to Text' },
      { gesture: 'Capture Sample', action: 'Train k-NN Model' },
    ],
  },
  {
    id: 'gaming',
    number: '08',
    name: 'Gesture Gaming Arena',
    shortName: 'Gaming Arena',
    route: '/modules/gaming',
    description: 'Rock-Paper-Scissors, Reaction Speed, and Target Aiming — strictly browser-isolated.',
    requiresArm: false,
    accent: 'from-pink-400 to-purple-500',
    gestures: [
      { gesture: 'Fist / Palm / Two', action: 'Rock / Paper / Scissors' },
      { gesture: 'Index + Pinch', action: 'Aim & Select Target' },
    ],
  },
  {
    id: 'virtual_keyboard',
    number: '09',
    name: 'AI Virtual Keyboard',
    shortName: 'Virtual Keyboard',
    route: '/modules/virtual-keyboard',
    description: 'On-screen QWERTY typing with dwell/pinch select and explicit external typing opt-in.',
    requiresArm: false,
    accent: 'from-blue-400 to-cyan-400',
    gestures: [
      { gesture: 'Index Finger', action: 'Highlight Key' },
      { gesture: 'Pinch / Dwell', action: 'Press Key' },
      { gesture: 'Open Palm', action: 'Space' },
      { gesture: 'Two Fingers', action: 'Backspace' },
    ],
  },
  {
    id: 'desktop_assistant',
    number: '10',
    name: 'AI Desktop Assistant',
    shortName: 'Desktop Assistant',
    route: '/modules/desktop-assistant',
    description: 'Allowlisted app launch, media keys, browser navigation, and display brightness.',
    requiresArm: true,
    accent: 'from-indigo-400 to-purple-500',
    gestures: [
      { gesture: 'One Finger', action: 'Play / Pause Media' },
      { gesture: 'Swipe Left / Right', action: 'Prev / Next Track' },
      { gesture: 'Three Fingers', action: 'Open Browser' },
      { gesture: 'Four Fingers', action: 'Brightness +10%' },
    ],
  },
];

export const MODULE_BY_ID = Object.fromEntries(
  MODULE_CATALOG.map((m) => [m.id, m]),
) as Record<ModuleId, ModuleCatalogItem>;
