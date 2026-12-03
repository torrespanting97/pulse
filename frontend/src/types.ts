export type ActionType = 'PULSE' | 'TIMER' | 'CLOUD_ONLY';
export interface PricingTier { id: string; label: string; amount: number; durationSec: number }
export interface DeviceConfig {
  vertical: string; title: string; subtitle: string; icon: string; actionType: ActionType;
  hardware: { protocol: string; topic?: string; pulseMs?: number };
  inputField: { key: string; label: string; placeholder: string } | null;
  pricing: PricingTier[];
  ui?: UiConfig;
}

export interface UiConfig {
  variant: 'barrier' | 'locker' | 'meter' | 'charger' | 'generic';
  cta?: string;
  successTitle?: string;
  successBody?: string;
  idleLabel?: string;
  activeLabel?: string;
  theme?: { primary: string; accent: string; soft?: string };
  features?: string[];
  visual?: { unit?: string; hint?: string };
}

export type DevicesConfig = Record<string, DeviceConfig>;
export interface OrderResponse { orderId: string; numericRef: string; amount: number; simulated: boolean; qrFallback: string | null; transactionId?: string | null; codiId?: string | null }
