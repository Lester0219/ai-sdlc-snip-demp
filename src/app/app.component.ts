import { Component, OnInit, signal, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LinksService, Link } from './links.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit {
  private readonly svc = inject(LinksService);

  inputUrl = '';
  readonly links = signal<Link[]>([]);
  readonly newLink = signal<Link | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);

  ngOnInit(): void {
    this.loadLinks();
  }

  private loadLinks(): void {
    this.svc.list().subscribe({
      next: (data) => this.links.set(data),
      error: () => this.error.set('Could not load links.'),
    });
  }

  private isValidHttpUrl(str: string): boolean {
    try {
      const { protocol } = new URL(str);
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  }

  submit(): void {
    const url = this.inputUrl.trim();
    if (!this.isValidHttpUrl(url)) {
      this.error.set('Please enter a valid http(s) URL.');
      return;
    }
    this.error.set('');
    this.newLink.set(null);
    this.loading.set(true);

    this.svc.create(url).subscribe({
      next: (link) => {
        this.newLink.set(link);
        this.inputUrl = '';
        this.loading.set(false);
        this.loadLinks();
      },
      error: (err: unknown) => {
        const e = err as { error?: { error?: string } };
        this.error.set(e?.error?.error ?? 'Request failed.');
        this.loading.set(false);
      },
    });
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleString();
  }
}
