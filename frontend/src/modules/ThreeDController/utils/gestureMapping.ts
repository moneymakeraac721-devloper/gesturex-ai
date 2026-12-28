import type { Gesture3DMappings } from '../types';

export const DEFAULT_3D_MAPPINGS: Gesture3DMappings = {
  open_palm: 'rotate',
  pinch_index: 'grab_move',
  two_hands: 'scale',
  fist: 'freeze',
  two_fingers: 'toggle_wireframe',
  thumbs_up: 'reset_model',
};

export const SCALE_MIN = 0.2;
export const SCALE_MAX = 4.0;
export const ROTATE_SENSITIVITY_DEFAULT = 6.5;
export const TRANSLATE_SENSITIVITY_DEFAULT = 4.8;
export const DISCRETE_COOLDOWN_MS = 900;
