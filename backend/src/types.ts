export type ActionType = 'PULSE' | 'TIMER' | 'CLOUD_ONLY';
export type HardwareProtocol = 'MQTT' | 'WEBHOOK' | 'NONE';

export interface PricingTier {
  id: string;
  label: string;
  amount: number; // MXN
  durationSec: number; // 0 = sin duración (pulso único)
}

export interface DeviceConfig {
  vertical: string;
  title: string;
  subtitle: string;
  icon: string;
  actionType: ActionType;
  hardware: { protocol: HardwareProtocol; topic?: string; url?: string; pulseMs?: number };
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

export type OrderStatus = 'PENDING' | 'EXECUTED' | 'EXPIRED';

export interface Order {
  orderId: string;
  numericRef: string;
  deviceId: string;
  amount: number;
  status: OrderStatus;
  actionType: ActionType;
  durationSec: number;
  metadata: Record<string, string>;
  createdAt: string;
  executedAt?: string;
  peyTransactionId?: string;
  codiId?: string;
  codiQrId?: string;
}

export interface CommandPayload {
  orderId: string;
  numericRef: string;
  action: ActionType;
  durationSec: number;
  pulseMs: number;
  metadata: Record<string, string>;
}

export interface DispatchResult {
  deviceId: string;
  protocol: HardwareProtocol;
  topic?: string;
  delivered: boolean;
  mode: 'mqtt' | 'webhook' | 'cloud-only' | 'simulated';
  payload: CommandPayload;
  detail: string;
  at: string;
}
