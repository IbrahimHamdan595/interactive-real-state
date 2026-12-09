"use client";

import { useEffect } from "react";
import { utmFromSearch } from "@/lib/enquiry";

// Keeps the landing page's UTM for this tab, so a lead sent pages later still names its campaign.
export function UtmCapture() {
  useEffect(() => {
    const utm = utmFromSearch(location.search);
    try {
      if (Object.keys(utm).length) sessionStorage.setItem("utm", JSON.stringify(utm));
    } catch {
      // Blocked storage throws; the lead just goes without its campaign.
    }
  }, []);
  return null;
}
