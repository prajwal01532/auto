import { BatteryLow, CircleDot, Cog, Fuel, Thermometer, Truck, Wrench, ShieldCheck, Zap, Home } from 'lucide-react';

export const SOS_ISSUES = [
  { key: 'flat_tire', Icon: CircleDot, sms: 'FT' },
  { key: 'dead_battery', Icon: BatteryLow, sms: 'DB' },
  { key: 'engine_trouble', Icon: Cog, sms: 'EN' },
  { key: 'overheating', Icon: Thermometer, sms: 'OH' },
  { key: 'towing', Icon: Truck, sms: 'TW' },
  { key: 'out_of_fuel', Icon: Fuel, sms: 'OF' },
];
export const VEHICLE_TYPES = ['bike', 'car', 'suv', 'ev', 'truck'];
export const SPECIALIZATIONS = ['two_wheeler', 'four_wheeler', 'ev', 'towing'];
export const DOORSTEP_SERVICES = [
  { key: 'periodic_servicing', Icon: Wrench },
  { key: 'minor_repair', Icon: Cog },
  { key: 'battery_tire', Icon: Zap },
  { key: 'pre_trip_audit', Icon: ShieldCheck },
];
export const SERVICE_ICON = Home;
export const REMINDER_TYPES = ['bluebook', 'pollution', 'servicing', 'insurance', 'custom'];
export const HIGHWAYS = ['Prithvi Highway', 'Araniko Highway', 'BP Highway', 'Siddhartha Highway', 'Mahendra (East-West) Highway', 'Tribhuvan Highway', 'Kathmandu Valley (urban)'];
export const DEFAULT_CENTER = { lat: 27.7172, lng: 85.324 }; // Kathmandu

/** Every job type a garage can publish an estimate for (SOS issues + doorstep services). */
export const JOB_TYPES = [...SOS_ISSUES.map((i) => i.key), 'other', ...DOORSTEP_SERVICES.map((s) => s.key)];
export const jobLabel = (t, key) => (DOORSTEP_SERVICES.some((s) => s.key === key) ? t(`service.${key}`) : t(`issue.${key}`));
export const RATE_VEHICLES = [['any', 'Any vehicle'], ['bike', 'Bike / scooter'], ['car', 'Car / jeep']];
