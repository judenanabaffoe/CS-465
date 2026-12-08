import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let auth: { login: ReturnType<typeof vi.fn> };
  const el = () => fixture.nativeElement as HTMLElement;
  const fill = (email: string, password: string) => {
    const set = (id: string, v: string) => {
      const input = el().querySelector(id) as HTMLInputElement;
      input.value = v;
      input.dispatchEvent(new Event('input'));
    };
    set('#email', email);
    set('#password', password);
  };
  const submit = async () => {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    auth = { login: vi.fn(() => of({ token: 't' })) };
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }]
    }).compileComponents();
    fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
  });

  it('does not call the API with an empty or invalid form', async () => {
    await submit();
    fill('not-an-email', 'x');
    await submit();
    expect(auth.login).not.toHaveBeenCalled();
    expect(el().querySelectorAll('.is-invalid').length).toBeGreaterThan(0);
  });

  it('signs in and goes to the trip list', async () => {
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fill('admin@example.com', 'a long password');
    await submit();
    expect(auth.login).toHaveBeenCalledWith('admin@example.com', 'a long password');
    expect(nav).toHaveBeenCalledWith('/');
  });

  it('shows the server message on a wrong password and clears the password box', async () => {
    auth.login.mockReturnValue(throwError(() =>
      new HttpErrorResponse({ status: 401, error: { message: 'Incorrect email or password' } })));
    fill('admin@example.com', 'wrong password');
    await submit();
    expect(el().querySelector('.alert-danger')?.textContent).toContain('Incorrect email or password');
    expect((el().querySelector('#password') as HTMLInputElement).value).toBe('');
  });
});
