import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService } from './auth/auth.service';
import { fakeAuth } from './testing';

describe('App', () => {
  async function render(loggedIn: boolean) {
    const auth = fakeAuth(loggedIn);
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }]
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, auth, fixture };
  }
  const links = (el: HTMLElement) => Array.from(el.querySelectorAll('.nav-link')).map((a) => a.textContent?.trim());

  it('logged out: only Trips and a Log in button', async () => {
    const { el } = await render(false);
    expect(el.querySelector('.navbar-brand')?.textContent).toContain('Travlr Getaways');
    expect(links(el)).toEqual(['Trips']);
    expect(el.querySelector('.login-link')).not.toBeNull();
    expect(el.querySelector('.logout-btn')).toBeNull();
  });

  it('logged in: Trips, Add trip and a Log out button', async () => {
    const { el, auth, fixture } = await render(true);
    expect(links(el)).toEqual(['Trips', 'Add trip']);
    expect(el.querySelector('.login-link')).toBeNull();
    (el.querySelector('.logout-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(auth.logout).toHaveBeenCalled();
  });
});
