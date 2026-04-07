export type AnchorSide = 'left' | 'right' | 'top' | 'bottom';

export interface ConnectOptions {
  from?: AnchorSide;
  to?: AnchorSide;
  smart?: boolean;
}

export interface ConnectionBinding {
  update: () => void;
}
