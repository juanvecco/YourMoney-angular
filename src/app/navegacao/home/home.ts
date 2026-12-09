import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { FunnelTelemetryService, HomeVariant } from '../../services/funnel-telemetry.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './home.html',
  styleUrls: ['./home.css']
})
export class HomeComponent implements OnInit {

  anoAtual = new Date().getFullYear();
  variant: HomeVariant = 'control';

  constructor(
    private authService: AuthService,
    private router: Router,
    private funnel: FunnelTelemetryService
  ) { }

  ngOnInit(): void {
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.variant = this.funnel.variant;
    this.funnel.track('home_view');
  }

  onSignupClick(): void { this.funnel.track('signup_cta_click'); }

}
