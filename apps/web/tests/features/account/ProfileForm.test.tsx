import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/features/account/api/me', () => ({ useSaveProfile: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock('@detaileed/ui', async (original) => ({
  ...(await original<typeof import('@detaileed/ui')>()),
  useToast: () => ({ addToast: vi.fn() }),
}));

const { ProfileForm } = await import('@/features/account/components/ProfileForm');

describe('ProfileForm', () => {
  it('fills the name given at sign-up before the first save', () => {
    render(<ProfileForm profile={null} suggestedName="Anna Nowak" />);
    expect(screen.getByLabelText('Imię i nazwisko')).toHaveValue('Anna Nowak');
    expect(screen.getByLabelText('Telefon')).toHaveValue('');
  });

  it('keeps the saved name over the sign-up one', () => {
    render(<ProfileForm profile={{ name: 'Anna Kowalska', phone: '500600700' }} suggestedName="Anna Nowak" />);
    expect(screen.getByLabelText('Imię i nazwisko')).toHaveValue('Anna Kowalska');
  });
});
