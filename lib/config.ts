export const OVERTIME_PREMIUM = 1.25; // to verify
export const PAY_CHANGE_ALERT = 0.10; // 10%
export const MIN_GROUP_SIZE = 5; // also enforced in SQL
export const MISSED_CHECKIN_DAYS = 28;
export const VISA_WARN_DAYS = [90, 60, 30] as const;
export const MINUTES_SAVED_PER_RECORD = 45; // assumption
export const DEMO = {
  employer: "00000000-0000-0000-0000-0000000000e1",
  careHome: "00000000-0000-0000-0000-0000000000e2",
  linh: "00000000-0000-0000-0001-000000000001",
} as const;
