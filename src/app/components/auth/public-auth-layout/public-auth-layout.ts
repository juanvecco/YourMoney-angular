import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-public-auth-layout',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './public-auth-layout.html',
  styleUrls: ['./public-auth-layout.css'],
})
export class PublicAuthLayoutComponent {
  @Input() brandEyebrow = 'SUAS FINANÇAS, COM MAIS CLAREZA';
  @Input() brandTitle = 'Mais clareza para cuidar do seu dinheiro.';
  @Input() brandDescription = 'Organize sua vida financeira com tranquilidade, do seu jeito.';
  @Input() wide = false;

  readonly privacyUrl = environment.privacyUrl;
  readonly termsUrl = environment.termsUrl;
  readonly currentYear = new Date().getFullYear();
}
