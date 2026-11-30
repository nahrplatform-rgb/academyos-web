export const prepaidMonths = [1, 3, 6, 12] as const;
export type PrepaidMonths = typeof prepaidMonths[number];
export const paymentProofBytes = 1024 * 1024;
