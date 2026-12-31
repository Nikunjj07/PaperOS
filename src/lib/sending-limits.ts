export type SendingLimits = {
  dailyLimit: number | null;
  weeklyLimit: number | null;
  totalLimit: number | null;
};

export const defaultLimits: SendingLimits = {
  dailyLimit: 3,
  weeklyLimit: null,
  totalLimit: null,
};

export function describeLimits({
  dailyLimit,
  weeklyLimit,
  totalLimit,
}: SendingLimits) {
  return (
    [
      dailyLimit && `${dailyLimit} per day`,
      weeklyLimit && `${weeklyLimit} per week`,
      totalLimit && `${totalLimit} total`,
    ]
      .filter(Boolean)
      .join(" · ") || "No individual limits"
  );
}
