import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FunnelTelemetryService } from './funnel-telemetry.service';
import { environment } from '../../environments/environment';

describe('FunnelTelemetryService', () => {
  let service: FunnelTelemetryService;
  let http: HttpTestingController;
  const telemetryWasEnabled = environment.funnelTelemetryEnabled;
  const experimentWasEnabled = environment.homeMessageExperimentEnabled;

  beforeEach(() => {
    localStorage.removeItem('ym_funnel_visitor');
    localStorage.removeItem('ym_home_variant');
    sessionStorage.removeItem('ym_funnel_flow');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(FunnelTelemetryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.funnelTelemetryEnabled = telemetryWasEnabled;
    environment.homeMessageExperimentEnabled = experimentWasEnabled;
    http.verify();
  });

  it('uses stable pseudonyms and a stable home variant', () => {
    environment.homeMessageExperimentEnabled = true;
    const visitor = service.visitorId;
    const flow = service.flowId;
    const variant = service.variant;
    expect(visitor).toMatch(/^[0-9a-f-]{36}$/);
    expect(flow).toMatch(/^[0-9a-f-]{36}$/);
    expect(service.visitorId).toBe(visitor);
    expect(service.flowId).toBe(flow);
    expect(service.variant).toBe(variant);
    expect(['control', 'manual_message']).toContain(variant);
  });

  it('does not send events while collection is disabled', () => {
    environment.funnelTelemetryEnabled = false;
    service.track('home_view');
    expect(environment.funnelTelemetryEnabled).toBeFalse();
    http.expectNone(request => request.url.includes('/telemetria/eventos'));
  });

  it('sends only allowlisted fields and ignores a network failure', () => {
    environment.funnelTelemetryEnabled = true;
    service.track('signup_step_completed', { step: 'credentials', method: 'email' });
    const request = http.expectOne(request => request.url.endsWith('/telemetria/eventos'));
    expect(Object.keys(request.request.body).sort()).toEqual([
      'flowId', 'id', 'method', 'step', 'type', 'variant', 'visitorId'
    ]);
    expect(JSON.stringify(request.request.body)).not.toMatch(/maria|senha|valor|descrição|amount|email@/i);
    request.flush({ mensagem: 'unavailable' }, { status: 503, statusText: 'Unavailable' });
    expect(() => service.track('monthly_summary_viewed')).not.toThrow();
    http.expectOne(request => request.url.endsWith('/telemetria/eventos')).flush(null, { status: 204, statusText: 'No Content' });
  });
});
