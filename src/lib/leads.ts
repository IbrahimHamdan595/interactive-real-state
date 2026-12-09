export type Channel = "email" | "whatsapp";
export type AlertState = { sentAt: Date | null; attempts: number; lastTryAt: Date; lastError: string | null };
export type LeadDoc = {
  project: string; building: string | null; unit: string | null;
  name: string; phone: string; preferredDate: string; visitType: "onsite" | "video";
  locale: "en" | "ar"; device: "mobile" | "tablet" | "desktop";
  utm: Partial<Record<"source" | "medium" | "campaign" | "term" | "content", string>>;
  ipHash: string;
  alerts: { email: AlertState; whatsapp: AlertState | null }; // null: the channel was off at insert, never retried
  alertFailed: boolean;
  createdAt: Date;
};
export type LeadRow = Omit<LeadDoc, "ipHash">;
export type Recipients = { emails: string[]; whatsappNumbers: string[] };
