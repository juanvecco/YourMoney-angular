import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { CobrancaCancelamento, CobrancaCheckout, CobrancaResumo } from '../models/cobranca.model';

@Injectable({ providedIn: 'root' })
export class CobrancaService {
  private readonly apiUrl = `${environment.apiUrl}/cobranca`;

  constructor(private readonly http: HttpClient) {}

  obterResumo(): Observable<CobrancaResumo> {
    return this.http.get<CobrancaResumo>(this.apiUrl);
  }

  iniciarCheckout(): Observable<CobrancaCheckout> {
    return this.http.post<CobrancaCheckout>(`${this.apiUrl}/checkout`, {});
  }

  cancelar(): Observable<CobrancaCancelamento> {
    return this.http.post<CobrancaCancelamento>(`${this.apiUrl}/cancelar`, {});
  }
}
