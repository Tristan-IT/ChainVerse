


export interface AnalyticsEventPayload {
  [key: string]: any; 
}

export function track(event: string, payload?: AnalyticsEventPayload) {
  try {
    
    
    console.debug('[analytics]', event, payload || {});
  } catch {}
}
