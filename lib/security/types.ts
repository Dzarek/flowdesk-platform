export type SecurityDeviceStatus = "ONLINE" | "OFFLINE" | "WARNING";

export type SecuritySensorType =
  | "GAS"
  | "WATER"
  | "SMOKE"
  | "CO"
  | "MOTION"
  | "DOOR";

export type SecurityMeasurementType =
  | "SMOKE_DETECTED"
  | "GAS_DETECTED"
  | "CO_DETECTED"
  | "WATER_DETECTED"
  | "MOTION_DETECTED"
  | "DOOR_OPEN"
  | "BATTERY_LEVEL"
  | "BATTERY_STATUS"
  | "CONNECTION_STATUS"
  | "OTHER";

export type SecurityBattery = {
  value: number | string | null;
  unit: string | null;
};

export type SecurityMeasurement = {
  id: string;
  type: SecurityMeasurementType;
  value: string;
  recordedAt: string;
};

export type SecuritySensor = {
  id: string;
  name: string;
  type: SecuritySensorType;
  location: string;
  status: SecurityDeviceStatus;
  triggered: boolean;
  batteryLevel: number | null;
  batteryStatus: string | null;
  lastSeen: string | null;
};

export type SecurityDevice = {
  id: string;
  name: string;
  type: SecuritySensorType | "CAMERA" | "OTHER";
  location: string;
  manufacturer: string | null;
  model: string | null;
  source: "MANUAL" | "HOME_ASSISTANT";
  isActive: boolean;
  mappingsCount: number;
  measurementsCount: number;
  measurements: SecurityMeasurement[];
  createdAt: string;
  updatedAt: string;
};

export type SecurityCamera = {
  id: string;
  name: string;
  location: string;
  status: SecurityDeviceStatus;
  streamUrl: string | null;
  lastSeen: string;
};

export type SecurityEvent = {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  deviceName: string;
  acknowledged: boolean;
};

export type SecurityAlarm = {
  name: string;
  status: "ARMED" | "DISARMED" | "ALARM" | "OFFLINE";
  lastUpdated: string;
};
