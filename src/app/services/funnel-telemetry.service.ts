import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

export type FunnelEventType = 'home_view' | 'signup_cta_click' | 'signup_started' |
  'signup_step_view' | 'signup_step_completed' | 'signup_validation_error' | 'signup_abandoned' |
  'income_saved' | 'expense_saved' | 'monthly_summary_viewed' | 'return_visit';
export type HomeVariant = 'control' | 'manual_message';

@Injectable({ providedIn: 'root' })
export class FunnelTelemetryService {
  private readonly visitorKey = 'ym_funnel_visitor';
  private readonly flowKey = 'ym_funnel_flow';
  private readonly variantKey = 'ym_home_variant';
  private fallbackVisitorId = crypto.randomUUID();
  private fallbackFlowId = crypto.randomUUID();
  private fallbackVariant: HomeVariant | null = null;

  constructor(private readonly http: HttpClient) {}

  get enabled(): boolean { return environment.funnelTelemetryEnabled; }

  get visitorId(): string {
    try {
      let value = localStorage.getItem(this.visitorKey);
      if (!value) { value = this.fallbackVisitorId; localStorage.setItem(this.visitorKey, value); }
      return value;
    } catch { return this.fallbackVisitorId; }
  }

  get flowId(): string {
    try {
      let value = sessionStorage.getItem(this.flowKey);
      if (!value) { value = this.fallbackFlowId; sessionStorage.setItem(this.flowKey, value); }
      return value;
    } catch { return this.fallbackFlowId; }
  }

  beginSignup(): void {
    if (!environment.funnelTelemetryEnabled) return;
    const value = crypto.randomUUID();
    this.fallbackFlowId = value;
    try { sessionStorage.setItem(this.flowKey, value); } catch { /* O identificador permanece em memória durante esta jornada. */ }
  }

  get variant(): HomeVariant {
    if (!environment.homeMessageExperimentEnabled || !environment.funnelTelemetryEnabled) return 'control';
    try {
      const stored = localStorage.getItem(this.variantKey);
      if (stored === 'control' || stored === 'manual_message') return stored;
      const value = this.fallbackVariant ?? (crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 0 ? 'control' : 'manual_message');
      this.fallbackVariant = value;
      localStorage.setItem(this.variantKey, value);
      return value;
    } catch {
      this.fallbackVariant ??= crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 0 ? 'control' : 'manual_message';
      return this.fallbackVariant;
    }
  }

  track(type: FunnelEventType, data: { step?: string; method?: 'email' | 'google' | 'apple' } = {}): void {
    if (!environment.funnelTelemetryEnabled) return;
    try {
      const payload = {
        id: crypto.randomUUID(), visitorId: this.visitorId,
        flowId: type.startsWith('signup_') ? this.flowId : undefined,
        type, step: data.step, method: data.method, variant: this.variant
      };
      this.http.post<void>(`${environment.apiUrl}/telemetria/eventos`, payload).subscribe({ error: () => {} });
    } catch { /* Medição nunca bloqueia a jornada. */ }
  }

  abandon(step: string): void {
    if (!environment.funnelTelemetryEnabled) return;
    try {
      const payload = {
        id: crypto.randomUUID(), visitorId: this.visitorId, flowId: this.flowId,
        type: 'signup_abandoned', step, variant: this.variant
      };
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      if (!navigator.sendBeacon(`${environment.apiUrl}/telemetria/eventos`, blob)) {
        this.track('signup_abandoned', { step });
      }
    } catch { /* A medição de abandono nunca interfere com a navegação. */ }
  }
}
