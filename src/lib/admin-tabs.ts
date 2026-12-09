export const adminSectionOrder = ["lessons", "questions", "activities", "users"] as const;
export type AdminSectionKey = (typeof adminSectionOrder)[number];

/** Arrow keys follow RTL reading order; Home and End select the outer tabs. */
export function nextAdminSection(active: AdminSectionKey, key: string): AdminSectionKey | null {
  const current = adminSectionOrder.indexOf(active);
  switch (key) {
    case "ArrowLeft": return adminSectionOrder[(current + 1) % adminSectionOrder.length] ?? active;
    case "ArrowRight": return adminSectionOrder[(current - 1 + adminSectionOrder.length) % adminSectionOrder.length] ?? active;
    case "Home": return adminSectionOrder[0];
    case "End": return "users";
    default: return null;
  }
}
